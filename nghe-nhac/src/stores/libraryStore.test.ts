import type { SQLiteDatabase } from 'expo-sqlite';

import { onChange } from '@/cloud/changes';
import { makeSong } from '@/db/__fixtures__/makeSong';
import { createMemoryDatabase } from '@/db/__fixtures__/memoryDatabase';
import { getLyrics, saveLyrics, type LyricsSource } from '@/db/lyricsRepo';
import { migrate } from '@/db/migrate';
import { getSong, insertSong } from '@/db/songsRepo';
import { importFiles, pickMusicFiles, type ImportSource } from '@/library/importer';
import { findNewMusic, tidyInbox } from '@/library/inbox';

import { findSong, useLibraryStore } from './libraryStore';

let mockDatabase: SQLiteDatabase;
jest.mock('@/db/database', () => ({ getDatabase: async () => mockDatabase }));
jest.mock('@/library/importer', () => ({ importFiles: jest.fn(), pickMusicFiles: jest.fn() }));
jest.mock('@/library/inbox', () => ({ findNewMusic: jest.fn(), tidyInbox: jest.fn() }));

const lyricsFrom = (source: LyricsSource) => ({
  songId: 'a',
  plainText: 'lời',
  lrc: null,
  source,
  updatedAt: 5,
});

beforeEach(async () => {
  mockDatabase = createMemoryDatabase();
  await migrate(mockDatabase);
  await insertSong(mockDatabase, makeSong('a', { title: 'y2mate - lac troi', artist: null }));
  await insertSong(mockDatabase, makeSong('b'));
  await useLibraryStore.getState().load();
});

it('makes every change newer than the last one, even one from a phone whose clock runs ahead', async () => {
  const ahead = Date.now() + 60_000;
  await insertSong(mockDatabase, makeSong('c', { updatedAt: ahead }));
  const { load, renameSong, toggleFavorite } = useLibraryStore.getState();
  await load();

  await renameSong('c', { title: 'Tên mới', artist: null });
  expect(findSong('c')?.updatedAt).toBe(ahead + 1);
  await toggleFavorite('c');
  expect(findSong('c')?.updatedAt).toBe(ahead + 2);
  expect(await getSong(mockDatabase, 'c')).toEqual(findSong('c'));
});

describe('adding music', () => {
  const picked = [{ uri: 'cache/a.mp3', name: 'a.mp3' }];
  const copied = [{ uri: 'docs/b.mp3', name: 'b.mp3', isOriginal: true }];
  const nothing = { duplicates: 0, failed: [], albums: [] };
  const progress = () => useLibraryStore.getState().importProgress;
  /** Ends the imports under way, in the order they began. */
  const imports: { sources: ImportSource[]; end: (imported: number) => void }[] = [];

  beforeEach(() => {
    imports.length = 0;
    jest.mocked(importFiles).mockImplementation(
      (_, sources) =>
        new Promise((resolve) => {
          imports.push({ sources, end: (imported) => resolve({ ...nothing, imported }) });
        }),
    );
  });

  it('brings in music from the picker and from the shared folder one after the other', async () => {
    jest.mocked(pickMusicFiles).mockResolvedValue(picked);
    jest.mocked(findNewMusic).mockResolvedValue(copied);
    const { importFromPicker, importFromInbox } = useLibraryStore.getState();
    const first = importFromPicker();
    const second = importFromInbox();
    await new Promise(setImmediate);
    expect(imports.map(({ sources }) => sources)).toEqual([picked]);
    expect(progress()).toEqual({ done: 0, total: 1 });

    await insertSong(mockDatabase, makeSong('new'));
    imports[0].end(1);
    expect(await first).toMatchObject({ imported: 1 });
    expect(findSong('new')).toBeDefined();
    await new Promise(setImmediate);
    expect(imports.map(({ sources }) => sources)).toEqual([picked, copied]);
    expect(tidyInbox).not.toHaveBeenCalled();
    imports[1].end(0);
    expect(await second).toMatchObject({ imported: 0 });
    expect(tidyInbox).toHaveBeenCalledWith(copied);
    expect(progress()).toBeNull();
  });

  it('is ready for the next import after one that went wrong', async () => {
    jest.mocked(pickMusicFiles).mockResolvedValue(picked);
    jest.mocked(importFiles).mockRejectedValueOnce(new Error('Hết dung lượng'));
    const { importFromPicker } = useLibraryStore.getState();
    await expect(importFromPicker()).rejects.toThrow('Hết dung lượng');
    expect(progress()).toBeNull();
    const next = importFromPicker();
    await new Promise(setImmediate);
    imports[0].end(1);
    expect(await next).toMatchObject({ imported: 1 });
  });

  it('does nothing when there is no music to add', async () => {
    jest.mocked(pickMusicFiles).mockResolvedValue(null);
    jest.mocked(findNewMusic).mockResolvedValue([]);
    const { importFromPicker, importFromInbox } = useLibraryStore.getState();
    expect(await importFromPicker()).toBeNull();
    expect(await importFromInbox()).toBeNull();
    expect(imports).toEqual([]);
  });
});

describe('renameSong', () => {
  const rename = () =>
    useLibraryStore.getState().renameSong('a', { title: 'Lạc Trôi', artist: 'Sơn Tùng M-TP' });

  it('changes the list and the database, and lets the other phones know', async () => {
    const changed = jest.fn();
    onChange(changed);
    const before = Date.now();
    await rename();

    const names = { title: 'Lạc Trôi', artist: 'Sơn Tùng M-TP' };
    expect(findSong('a')).toMatchObject(names);
    expect(await getSong(mockDatabase, 'a')).toEqual(findSong('a'));
    expect(findSong('a')?.updatedAt).toBeGreaterThanOrEqual(before);
    expect(findSong('b')).toEqual(makeSong('b'));
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('forgets that no lyrics were found under the old name', async () => {
    await saveLyrics(mockDatabase, lyricsFrom('none'));
    await rename();
    expect(await getLyrics(mockDatabase, 'a')).toBeNull();
  });

  it.each(['lrclib', 'manual'] as const)('keeps lyrics that are there (%s)', async (source) => {
    await saveLyrics(mockDatabase, lyricsFrom(source));
    await rename();
    expect(await getLyrics(mockDatabase, 'a')).toEqual(lyricsFrom(source));
  });
});
