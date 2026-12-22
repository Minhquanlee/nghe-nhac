import { startAccount } from '@/cloud/account';
import { prepareStreamUrls } from '@/cloud/currentCloud';
import { deleteLeftoverFiles } from '@/cloud/downloads';
import { startSyncTriggers } from '@/cloud/syncRunner';
import { startColorFill } from '@/color/songColor';
import { getDatabase } from '@/db/database';
import { startInboxWatch } from '@/library/importMusic';
import { loadLibrary } from '@/library/loadLibrary';
import { ensureLibraryDirs } from '@/library/paths';
import { initPlayer } from '@/player/engine';
import { prepareNoCover } from '@/player/noCover';
import { startSilenceGuard } from '@/player/silenceGuard';
import { startSleepTimerRunner } from '@/sleep/sleepRunner';
import { useLibraryStore } from '@/stores/libraryStore';
import { startLyricsPrefetch } from '@/stores/lyricsStore';
import { startNetworkWatch } from '@/stores/networkStore';
import { restoreWifiOnly } from '@/stores/syncStore';

let started: Promise<void> | null = null;

/**
 * Everything the app needs before the first screen, once: on Android the app can be closed and
 * opened again while it plays on in the background.
 */
export function initializeApp(): Promise<void> {
  started ??= start().catch((error: unknown) => {
    started = null; // the next try starts over
    throw error;
  });
  return started;
}

/** Folders, database, library, account and player, then all that watches them. */
async function start(): Promise<void> {
  ensureLibraryDirs();
  await getDatabase();
  await loadLibrary();
  await restoreWifiOnly();
  await startAccount();
  await initPlayer();
  void prepareNoCover();
  startNetworkWatch();
  startSilenceGuard();
  startLyricsPrefetch();
  startColorFill();
  startSleepTimerRunner();
  deleteLeftoverFiles();
  prepareStreamUrls(useLibraryStore.getState().songs);
  startSyncTriggers();
  startInboxWatch();
}
