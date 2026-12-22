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
import { startSilenceGuard } from '@/player/silenceGuard';
import { startSleepTimerRunner } from '@/sleep/sleepRunner';
import { useLibraryStore } from '@/stores/libraryStore';
import { startLyricsPrefetch } from '@/stores/lyricsStore';
import { startNetworkWatch } from '@/stores/networkStore';
import { restoreWifiOnly } from '@/stores/syncStore';

let backgroundTasksStarted = false;

/** Everything the app needs before the first screen: folders, database, library, account, player. */
export async function initializeApp(): Promise<void> {
  ensureLibraryDirs();
  await getDatabase();
  await loadLibrary();
  await restoreWifiOnly();
  await startAccount();
  await initPlayer();
  if (!backgroundTasksStarted) {
    backgroundTasksStarted = true;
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
}
