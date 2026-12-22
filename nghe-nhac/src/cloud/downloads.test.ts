import type { SQLiteDatabase } from 'expo-sqlite';

import { createMemoryDatabase } from '@/db/__fixtures__/memoryDatabase';
import { makeSong } from '@/db/__fixtures__/makeSong';
import { migrate } from '@/db/migrate';
import { insertSong } from '@/db/songsRepo';
import { useDownloadStore } from '@/stores/downloadStore';
import { useLibraryStore } from '@/stores/libraryStore';
import { EMPTY_QUEUE, usePlayerStore } from '@/stores/playerStore';

import {
  cancelAllDownloads,
  cancelDownload,
  deleteLeftoverFiles,
  downloadSongs,
  removeDownload,
} from './downloads';

let mockDatabase: SQLiteDatabase;
/** Files on this phone, with their sizes. */
const mockFiles = new Map<string, number>();

/** A download under way: the test decides how it ends. */
interface Transfer {
  path: string;
  progress: (fraction: number) => void;
  finish: (size?: number) => Promise<void>;
  fail: () => Promise<void>;
}
let mockTransfers: Transfer[] = [];

jest.mock('@/db/database', () => ({ getDatabase: async () => mockDatabase }));
jest.mock('@/library/importer', () => ({}));
jest.mock('@/library/files', () => ({
  deleteLibraryFile: (path: string) => mockFiles.delete(path),
  libraryFileSize: (path: string) => mockFiles.get(path) ?? 0,
}));
jest.mock('./currentCloud', () => ({
  openCloud: (signal: AbortSignal) => ({
    downloadFile: (path: string, progress: (fraction: number) => void) =>
      new Promise<void>((resolve, reject) => {
        signal.addEventListener('abort', () => reject(new Error('Aborted')));
        mockTransfers.push({
          path,
          progress,
          finish: async (size = 5_000_000) => {
            mockFiles.set(path, size);
            resolve();
            await mockSettle();
          },
          fail: async () => {
            reject(new Error('Network request failed'));
            await mockSettle();
          },
        });
      }),
  }),
}));

const mockSettle = () => new Promise((resolve) => setTimeout(resolve, 5));
const online = (id: string) => makeSong(id, { inCloud: true, isDownloaded: false });
const songs = () => useLibraryStore.getState().songs;
const song = (id: string) => songs().find((item) => item.id === id)!;
const downloads = () => useDownloadStore.getState();

beforeEach(async () => {
  cancelAllDownloads();
  await mockSettle();
  mockTransfers = [];
  mockFiles.clear();
  useDownloadStore.setState({ queue: [], fraction: 0, failed: {} });
  usePlayerStore.setState({ queue: EMPTY_QUEUE });
  mockDatabase = createMemoryDatabase();
  await migrate(mockDatabase);
  for (const item of [online('a'), online('b'), online('c'), makeSong('only-here')]) {
    await insertSong(mockDatabase, item);
  }
  await useLibraryStore.getState().load();
});

it('downloads one song after the other', async () => {
  downloadSongs([song('a'), song('only-here'), song('b')]);
  downloadSongs([song('b')]); // asked twice
  await mockSettle();
  expect(mockTransfers.map((transfer) => transfer.path)).toEqual(['music/a.mp3']);
  mockTransfers[0].progress(0.4);
  expect(downloads()).toMatchObject({ queue: ['a', 'b'], fraction: 0.4 });

  await mockTransfers[0].finish();
  expect(song('a').isDownloaded).toBe(true);
  expect(downloads()).toMatchObject({ queue: ['b'], fraction: 0 });
  await mockTransfers[1].finish();
  expect(downloads().queue).toEqual([]);
  await useLibraryStore.getState().load();
  expect(song('b').isDownloaded).toBe(true); // also after a restart
});

it('tells why a song could not be downloaded and goes on with the next one', async () => {
  downloadSongs([song('a'), song('b'), song('c')]);
  await mockSettle();
  await mockTransfers[0].fail();
  await mockTransfers[1].finish(1000); // cut short
  expect(downloads().queue).toEqual(['c']);
  expect(downloads().failed.a).toContain('mạng');
  expect(downloads().failed.b).toContain('thiếu');
  expect(song('b').isDownloaded).toBe(false);
  expect(mockFiles.has('music/b.mp3')).toBe(false);

  downloadSongs([song('a')]); // another try
  expect(downloads().failed.a).toBeUndefined();
});

it('cancels one song or all of them', async () => {
  downloadSongs([song('a'), song('b'), song('c')]);
  await mockSettle();
  cancelDownload('b');
  cancelDownload('a');
  await mockSettle();
  expect(downloads()).toMatchObject({ queue: ['c'], failed: {} });
  cancelAllDownloads();
  await mockSettle();
  expect(downloads().queue).toEqual([]);
  expect(songs().some((item) => item.id !== 'only-here' && item.isDownloaded)).toBe(false);
});

it('removes a download but never the only copy of a song', async () => {
  downloadSongs([song('a')]);
  await mockSettle();
  await mockTransfers[0].finish();
  await removeDownload(song('a'));
  expect(song('a').isDownloaded).toBe(false);
  expect(mockFiles.has('music/a.mp3')).toBe(false);

  mockFiles.set('music/only-here.mp3', 5_000_000);
  await expect(removeDownload(song('only-here'))).rejects.toThrow('chưa có trên kho online');
  expect(mockFiles.has('music/only-here.mp3')).toBe(true);
});

it('keeps the file of a removed download until the player is done with it', async () => {
  downloadSongs([song('a')]);
  await mockSettle();
  await mockTransfers[0].finish();
  usePlayerStore.setState({ queue: { original: ['a'], order: ['a'], index: 0, shuffle: false } });
  await removeDownload(song('a'));
  expect(mockFiles.has('music/a.mp3')).toBe(true);
  deleteLeftoverFiles(); // at the next start
  expect(mockFiles.has('music/a.mp3')).toBe(false);
});

it('takes the file that the player kept instead of fetching it again', async () => {
  mockFiles.set('music/a.mp3', 5_000_000);
  mockFiles.set('music/b.mp3', 1000); // cut off
  downloadSongs([song('a'), song('b')]);
  await mockSettle();
  expect(song('a').isDownloaded).toBe(true);
  expect(mockTransfers.map((transfer) => transfer.path)).toEqual(['music/b.mp3']);
  expect(downloads().queue).toEqual(['b']);
});
