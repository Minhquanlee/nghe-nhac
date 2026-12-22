import { startAccount } from '@/cloud/account';
import { startSyncTriggers } from '@/cloud/syncRunner';
import { initializeApp } from '@/initialize';
import { initPlayer } from '@/player/engine';

jest.mock('@/cloud/account', () => ({ startAccount: jest.fn(async () => undefined) }));
jest.mock('@/cloud/currentCloud', () => ({ prepareStreamUrls: jest.fn() }));
jest.mock('@/cloud/downloads', () => ({ deleteLeftoverFiles: jest.fn() }));
jest.mock('@/cloud/syncRunner', () => ({ startSyncTriggers: jest.fn() }));
jest.mock('@/color/songColor', () => ({ startColorFill: jest.fn() }));
jest.mock('@/db/database', () => ({ getDatabase: jest.fn(async () => ({})) }));
jest.mock('@/library/importMusic', () => ({ startInboxWatch: jest.fn() }));
jest.mock('@/library/loadLibrary', () => ({ loadLibrary: jest.fn(async () => undefined) }));
jest.mock('@/library/paths', () => ({ ensureLibraryDirs: jest.fn() }));
jest.mock('@/player/engine', () => ({ initPlayer: jest.fn(async () => undefined) }));
jest.mock('@/player/noCover', () => ({ prepareNoCover: jest.fn() }));
jest.mock('@/player/silenceGuard', () => ({ startSilenceGuard: jest.fn() }));
jest.mock('@/sleep/sleepRunner', () => ({ startSleepTimerRunner: jest.fn() }));
jest.mock('@/stores/libraryStore', () => ({
  useLibraryStore: { getState: () => ({ songs: [] }) },
}));
jest.mock('@/stores/lyricsStore', () => ({ startLyricsPrefetch: jest.fn() }));
jest.mock('@/stores/networkStore', () => ({ startNetworkWatch: jest.fn() }));
jest.mock('@/stores/syncStore', () => ({ restoreWifiOnly: jest.fn(async () => undefined) }));

it('starts over after a failure, but starts nothing twice when the app is opened again', async () => {
  jest.mocked(startAccount).mockRejectedValueOnce(new Error('database is locked'));
  await expect(initializeApp()).rejects.toThrow('database is locked');
  expect(initPlayer).not.toHaveBeenCalled();

  await initializeApp();
  await initializeApp();
  expect(startAccount).toHaveBeenCalledTimes(2);
  expect(initPlayer).toHaveBeenCalledTimes(1);
  expect(startSyncTriggers).toHaveBeenCalledTimes(1);
});
