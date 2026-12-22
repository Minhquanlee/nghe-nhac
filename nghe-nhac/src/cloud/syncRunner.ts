// Decides when to sync, runs one sync at a time and reports it in the sync store.
import { AppState } from 'react-native';

import { getDatabase } from '@/db/database';
import { releaseSongs } from '@/library/deleteSong';
import { copyLibraryFile, deleteLibraryFile, libraryFileExists } from '@/library/files';
import { loadLibrary } from '@/library/loadLibrary';
import { setAccount, useAccountStore } from '@/stores/accountStore';
import { useLibraryStore } from '@/stores/libraryStore';
import { reloadLyrics } from '@/stores/lyricsStore';
import { useNetworkStore } from '@/stores/networkStore';
import { isInQueue } from '@/stores/playerStore';
import { resetSyncState, useSyncStore } from '@/stores/syncStore';

import { onChange } from './changes';
import { isSessionGone } from './client';
import { openCloud, prepareStreamUrls } from './currentCloud';
import { cloudError } from './messages';
import { refreshProfile } from './myProfile';
import { syncLibrary } from './sync';

/** Wait a little after a change, so several changes in a row are sent together. */
const AFTER_CHANGE_MS = 3000;
/** Let a new connection settle first. */
const AFTER_CONNECTING_MS = 1000;
/** Coming back to the app checks for news from other phones at most this often. */
const RECHECK_MS = 5 * 60_000;

let timer: ReturnType<typeof setTimeout> | null = null;
let controller: AbortController | null = null;
let running: Promise<void> | null = null;
/** Something changed during a sync, so another round follows. */
let runAgain = false;
/** Those who wait in checkForNews() for the next round. */
let waiting: (() => void)[] = [];

/** Syncs soon, when somebody is signed in. */
export function requestSync(delayMs = 0): void {
  if (!useAccountStore.getState().account) {
    return;
  }
  cancelTimer();
  timer = setTimeout(() => {
    timer = null;
    if (running) {
      runAgain = true;
    } else {
      running = run().finally(() => (running = null));
    }
  }, delayMs);
}

/** Syncs now. Resolves when changes from other phones are here; songs may still be sent then. */
export async function checkForNews(): Promise<void> {
  if (useAccountStore.getState().account) {
    requestSync();
    await new Promise<void>((resolve) => waiting.push(resolve));
  }
}

/** Stops syncing and waits until nothing touches the library any more. */
export async function stopSync(): Promise<void> {
  cancelTimer();
  runAgain = false;
  controller?.abort();
  await running;
  takeWaiting().forEach((resolve) => resolve());
  resetSyncState();
}

/** Syncs at the right moments from now on. Call once at startup. */
export function startSyncTriggers(): void {
  onChange(() => requestSync(AFTER_CHANGE_MS));

  AppState.addEventListener('change', (state) => {
    const { error, finishedAt } = useSyncStore.getState();
    const isOld = Date.now() - (finishedAt ?? 0) > RECHECK_MS;
    if (state === 'active' && (isOld || error)) {
      requestSync();
    }
  });

  useNetworkStore.subscribe((state, previous) => {
    if (state.isOnline && !previous.isOnline) {
      requestSync(AFTER_CONNECTING_MS);
    }
    checkUploads();
  });
  useSyncStore.subscribe((state, previous) => {
    if (state.wifiOnly !== previous.wifiOnly) {
      checkUploads();
    }
  });

  requestSync();
}

/** Stops sending when only mobile data is left, and goes on when Wi-Fi is back. */
function checkUploads(): void {
  const { isRunning, progress, result } = useSyncStore.getState();
  if (progress && !uploadsAllowed()) {
    controller?.abort();
  } else if (!isRunning && uploadsAllowed() && (result?.waiting ?? 0) > 0) {
    requestSync(AFTER_CONNECTING_MS);
  }
}

function uploadsAllowed(): boolean {
  const { isOnline, isWifi } = useNetworkStore.getState();
  return isOnline && (isWifi || !useSyncStore.getState().wifiOnly);
}

function takeWaiting(): (() => void)[] {
  const taken = waiting;
  waiting = [];
  return taken;
}

function cancelTimer(): void {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
}

async function run(): Promise<void> {
  useSyncStore.setState({ isRunning: true });
  // By the side: nothing waits for it, and the next sync tries again.
  refreshProfile().catch(() => undefined);
  do {
    runAgain = false;
    controller = new AbortController();
    await syncOnce(controller.signal);
  } while (runAgain && useAccountStore.getState().account);
  useSyncStore.setState({ isRunning: false });
}

async function syncOnce(signal: AbortSignal): Promise<void> {
  const waitingForThis = takeWaiting();
  const newsIsHere = () => waitingForThis.forEach((resolve) => resolve());
  try {
    const result = await syncLibrary({
      database: await getDatabase(),
      cloud: openCloud(signal),
      files: { copy: copyLibraryFile, remove: deleteLibraryFile, exists: libraryFileExists },
      isInUse: isInQueue,
      releaseSongs,
      mayUpload: () => {
        newsIsHere(); // sending songs comes last
        // A new change goes before the songs still to send: they wait for the next round.
        return !signal.aborted && !runAgain && uploadsAllowed();
      },
      onLibraryChanged: loadLibrary,
      onLyricsChanged: (songIds) => void reloadLyrics(songIds),
      onProgress: (progress) => useSyncStore.setState({ progress }),
    });
    if (!runAgain) {
      useSyncStore.setState({ result, error: null, finishedAt: Date.now() });
    }
    prepareStreamUrls(useLibraryStore.getState().songs);
  } catch (error) {
    if (!signal.aborted) {
      const { kind, message } = cloudError(error);
      useSyncStore.setState({ error: message });
      if (kind === 'signedOut' && (await isSessionGone())) {
        await setAccount(null, message);
      }
    }
  } finally {
    newsIsHere();
    useSyncStore.setState({ progress: null });
  }
}
