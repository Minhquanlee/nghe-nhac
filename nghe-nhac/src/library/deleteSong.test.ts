import type { SQLiteDatabase } from 'expo-sqlite';

import { cancelDownload } from '@/cloud/downloads';
import { makeAlbum } from '@/db/__fixtures__/makeAlbum';
import { makeSong } from '@/db/__fixtures__/makeSong';
import { createMemoryDatabase } from '@/db/__fixtures__/memoryDatabase';
import { saveAlbum } from '@/db/albumsRepo';
import { getDeletions } from '@/db/deletionsRepo';
import { getLyrics, saveLyrics } from '@/db/lyricsRepo';
import { migrate } from '@/db/migrate';
import { insertSong } from '@/db/songsRepo';
import { dropSongs } from '@/player/engine';
import { makeAccount } from '@/stores/__fixtures__/makeAccount';
import { useAccountStore } from '@/stores/accountStore';
import { findAlbum } from '@/stores/albumStore';
import { useLibraryStore } from '@/stores/libraryStore';

import { deleteSong, deletionWarning } from './deleteSong';
import { deleteLibraryFile } from './files';
import { loadLibrary } from './loadLibrary';

let mockDatabase: SQLiteDatabase;
jest.mock('expo-crypto', () => ({}));
jest.mock('@/db/database', () => ({ getDatabase: async () => mockDatabase }));
jest.mock('@/cloud/downloads', () => ({ cancelDownload: jest.fn() }));
jest.mock('@/player/engine', () => ({ dropSongs: jest.fn() }));
jest.mock('@/library/importer', () => ({}));
jest.mock('./files', () => ({ deleteLibraryFile: jest.fn() }));

const song = makeSong('a', { coverPath: 'covers/a.jpg' });

beforeEach(async () => {
  jest.clearAllMocks();
  mockDatabase = createMemoryDatabase();
  await migrate(mockDatabase);
  await insertSong(mockDatabase, song);
  await insertSong(mockDatabase, makeSong('b'));
  await saveLyrics(mockDatabase, { songId: 'a', plainText: 'lời', lrc: null, source: 'manual', updatedAt: 1 });
  await saveAlbum(mockDatabase, makeAlbum('x', { songIds: ['a', 'b'] }));
  await loadLibrary();
  useAccountStore.setState({ account: makeAccount() });
});

it('takes the song out of everything on this phone', async () => {
  await deleteSong(song);
  expect(useLibraryStore.getState().songs.map(({ id }) => id)).toEqual(['b']);
  expect(findAlbum('x')?.songIds).toEqual(['b']);
  expect(await getLyrics(mockDatabase, 'a')).toBeNull();
  expect(jest.mocked(deleteLibraryFile).mock.calls).toEqual([['music/a.mp3'], ['covers/a.jpg']]);
  expect(dropSongs).toHaveBeenCalledWith(new Set(['a']));
  expect(jest.mocked(cancelDownload).mock.calls[0][0]).toBe('a');
});

it('warns about the online library and the other phones when they are concerned', () => {
  const online = makeSong('a', { inCloud: true });
  expect(deletionWarning(online, true)).toMatch('các máy khác');
  expect(deletionWarning(online, false)).toMatch('sẽ hiện lại khi bạn đăng nhập');
  expect(deletionWarning(makeSong('a'), true)).not.toMatch('kho online');
});

it('notes the deletion for the online library only when somebody is signed in', async () => {
  await deleteSong(song);
  expect(await getDeletions(mockDatabase)).toMatchObject([{ id: 'a' }]);
  useAccountStore.setState({ account: null });
  await deleteSong(makeSong('b'));
  expect(await getDeletions(mockDatabase)).toMatchObject([{ id: 'a' }]);
});
