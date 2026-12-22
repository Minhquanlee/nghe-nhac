// Looks after songs that stay silent. An online song is loaded again when the connection comes
// and goes, and without a connection the next downloaded song takes its place. A song on this
// phone whose file cannot be played makes way for the next one.
import { Alert } from 'react-native';

import { useNetworkStore } from '@/stores/networkStore';
import { selectCurrentSongId, usePlayerStore } from '@/stores/playerStore';

import { isStreaming, pausePlayback, recoverStream, skipBrokenSong } from './engine';

/** Files on this phone start at once, unless they are broken or gone. */
const FILE_WAIT_MS = 5000;
/** Timers stand still while an Android phone sleeps. Long after, no music should start by itself. */
const TOO_LATE_MS = 60_000;

/** Without a connection there is no point in waiting long. */
const OFFLINE_WAIT_MS = 3000;
/** On a slow connection, loading again too soon would only start over. Doubles every time. */
const FIRST_WAIT_MS = 15_000;
const LONGEST_WAIT_MS = 120_000;

let timer: ReturnType<typeof setTimeout> | null = null;
let onlineWait = FIRST_WAIT_MS;
let watchedId: string | undefined;
let isTelling = false;

/** Watches the player from now on. Call once at startup. */
export function startSilenceGuard(): void {
  usePlayerStore.subscribe(watch);
  useNetworkStore.subscribe((state, previous) => {
    if (state.isOnline === previous.isOnline) {
      return;
    }
    stopWaiting();
    if (state.isOnline && isSilent() && isStreaming()) {
      void recoverStream();
    } else {
      watch();
    }
  });
}

/** The user wants to hear a song, but it is still loading. */
function isSilent(): boolean {
  return usePlayerStore.getState().isBuffering;
}

function watch(): void {
  const songId = selectCurrentSongId(usePlayerStore.getState());
  const silent = isSilent();
  if (!silent || songId !== watchedId) {
    stopWaiting();
    onlineWait = FIRST_WAIT_MS;
    watchedId = songId;
  }
  if (silent && !timer) {
    timer = isStreaming()
      ? setTimeout(recover, useNetworkStore.getState().isOnline ? onlineWait : OFFLINE_WAIT_MS)
      : setTimeout(skipFile, FILE_WAIT_MS, Date.now());
  }
}

function recover(): void {
  timer = null;
  onlineWait = Math.min(onlineWait * 2, LONGEST_WAIT_MS);
  void recoverStream();
}

function skipFile(silentSince: number): void {
  timer = null;
  if (Date.now() - silentSince > TOO_LATE_MS) {
    pausePlayback();
    return;
  }
  const song = skipBrokenSong();
  if (song && !isTelling) {
    isTelling = true;
    Alert.alert(
      `Không phát được “${song.title}”`,
      'File nhạc của bài này bị hỏng, hoặc là loại file mà máy không đọc được. Hãy xóa bài rồi thêm lại bằng một file MP3 khác.',
      [{ text: 'OK', onPress: () => (isTelling = false) }],
    );
  }
}

function stopWaiting(): void {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
}
