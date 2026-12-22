import type { SQLiteDatabase } from 'expo-sqlite';

import { makeAlbum } from '@/db/__fixtures__/makeAlbum';
import { createMemoryDatabase } from '@/db/__fixtures__/memoryDatabase';
import { makeSong } from '@/db/__fixtures__/makeSong';
import { deleteAlbum, getAlbum, getAllAlbums, saveAlbum, type Album } from '@/db/albumsRepo';
import { addDeletion, getDeletions } from '@/db/deletionsRepo';
import { getLyrics, saveLyrics } from '@/db/lyricsRepo';
import { migrate } from '@/db/migrate';
import {
  changeSongCover,
  deleteSongsForGood,
  getAllSongs,
  insertSong,
  releaseSongDownload,
  setSongFavorite,
  setSongNames,
  type Song,
} from '@/db/songsRepo';

import type { CloudApi, CloudLyrics, CloudSong } from './cloudApi';
import { syncLibrary, type SyncOptions, type SyncProgress } from './sync';

/** The online library of one account, kept in memory. */
function createFakeCloud() {
  const songs = new Map<string, CloudSong>();
  const albums = new Map<string, Album>();
  const deletions = new Set<string>();
  const lyrics = new Map<string, CloudLyrics>();
  const files = new Set<string>();
  const broken = new Set<string>();
  const attempts: string[] = [];
  const checkFiles = (...paths: (string | null)[]) => {
    if (paths.some((path) => path && !files.has(path))) throw new Error('row saved before its file');
  };
  const api: CloudApi = {
    listSongs: async () => [...songs.values()],
    saveSong: async (song) => {
      checkFiles(song.filePath, song.coverPath);
      songs.set(song.id, { ...song });
    },
    deleteSong: async (id) => {
      songs.delete(id);
      lyrics.delete(id);
    },
    listAlbums: async () => [...albums.values()],
    saveAlbum: async (album) => {
      checkFiles(album.coverPath);
      albums.set(album.id, { ...album });
    },
    deleteAlbum: async (id) => void albums.delete(id),
    listDeletions: async () => [...deletions],
    saveDeletions: async (items) => items.forEach(({ id }) => deletions.add(id)),
    removeFiles: async (paths) => paths.forEach((path) => files.delete(path)),
    listLyricsVersions: async () =>
      [...lyrics.values()].map(({ songId, source, updatedAt }) => ({ songId, source, updatedAt })),
    getLyrics: async (ids) => ids.flatMap((id) => lyrics.get(id) ?? []),
    saveLyrics: async (item) => {
      if (!songs.has(item.songId)) throw new Error('lyrics saved before their song');
      lyrics.set(item.songId, { ...item });
    },
    uploadFile: async (path, onProgress) => {
      attempts.push(path);
      if (broken.has(path)) throw new Error('mất mạng');
      onProgress?.(0.5);
      files.add(path);
    },
    downloadFile: async (path) => {
      if (!files.has(path)) throw new Error(`no such file ${path}`);
    },
  };
  return { api, songs, albums, deletions, lyrics, files, broken, attempts };
}

/** The library folder of every phone. */
const folders = new WeakMap<SQLiteDatabase, Set<string>>();
const filesOn = (database: SQLiteDatabase) => folders.get(database) ?? new Set<string>();

async function createPhone(): Promise<SQLiteDatabase> {
  const database = createMemoryDatabase();
  await migrate(database);
  folders.set(database, new Set());
  return database;
}

async function addSong(database: SQLiteDatabase, song: Song) {
  await insertSong(database, song);
  filesOn(database).add(song.filePath);
  if (song.coverPath) {
    filesOn(database).add(song.coverPath);
  }
}

/** What the app does when the user deletes a song. */
async function deleteSong(database: SQLiteDatabase, id: string) {
  await deleteSongsForGood(database, new Set([id]));
  await addDeletion(database, id);
}

function sync(database: SQLiteDatabase, cloud: CloudApi, options: Partial<SyncOptions> = {}) {
  const files = filesOn(database);
  return syncLibrary({
    database,
    cloud: {
      ...cloud,
      uploadFile: async (path, onProgress) => {
        if (!files.has(path)) throw new Error(`${path} is not on this phone`);
        await cloud.uploadFile(path, onProgress);
      },
      downloadFile: async (path) => {
        await cloud.downloadFile(path);
        files.add(path);
      },
    },
    files: {
      copy: async (from, to) => {
        if (!files.has(from)) throw new Error(`${from} is not on this phone`);
        files.add(to);
      },
      remove: (path) => void files.delete(path),
      exists: (path) => files.has(path),
    },
    isInUse: () => false,
    releaseSongs: () => undefined,
    mayUpload: () => true,
    onLibraryChanged: async () => undefined,
    onLyricsChanged: () => undefined,
    onProgress: () => undefined,
    ...options,
  });
}

const byId = async (database: SQLiteDatabase) =>
  Object.fromEntries((await getAllSongs(database)).map((song) => [song.id, song]));

describe('syncLibrary', () => {
  it('brings songs, covers, favorites and lyrics to a second phone', async () => {
    const cloud = createFakeCloud();
    const first = await createPhone();
    await addSong(first, makeSong('a', { isFavorite: true, coverPath: 'covers/a.jpg' }));
    await addSong(first, makeSong('b'));
    await saveLyrics(first, { songId: 'a', plainText: 'lời', lrc: '[00:01.00]lời', source: 'manual', updatedAt: 5 });

    const result = await sync(first, cloud.api);
    expect(result).toEqual({ waiting: 0, rejected: [] });
    expect([...cloud.files].sort()).toEqual(['covers/a.jpg', 'music/a.mp3', 'music/b.mp3']);
    expect((await byId(first)).a.inCloud).toBe(true);

    const second = await createPhone();
    const lyricsChanged: string[][] = [];
    await sync(second, cloud.api, { onLyricsChanged: (ids) => lyricsChanged.push(ids) });
    const songs = await byId(second);
    expect(Object.keys(songs).sort()).toEqual(['a', 'b']);
    expect(songs.a).toMatchObject({
      title: 'Bài a',
      artist: 'Ca sĩ',
      isFavorite: true,
      coverPath: 'covers/a.jpg',
      color: '#204fa3',
      isDownloaded: false,
      inCloud: true,
    });
    expect(await getLyrics(second, 'a')).toMatchObject({ lrc: '[00:01.00]lời', source: 'manual' });
    expect(lyricsChanged).toEqual([['a']]);
  });

  it('carries a later change back to the first phone', async () => {
    const cloud = createFakeCloud();
    const first = await createPhone();
    await addSong(first, makeSong('a'));
    await sync(first, cloud.api);
    const second = await createPhone();
    await sync(second, cloud.api);

    await setSongFavorite(second, 'a', true, 200);
    await sync(second, cloud.api);
    await sync(first, cloud.api);
    expect((await byId(first)).a).toMatchObject({ isFavorite: true, updatedAt: 200, isDownloaded: true });
  });

  it('gives a song its new name on the other phone too', async () => {
    const cloud = createFakeCloud();
    const first = await createPhone();
    await addSong(first, makeSong('a'));
    await sync(first, cloud.api);
    const second = await createPhone();
    await sync(second, cloud.api);

    await setSongNames(first, 'a', { title: 'Lạc Trôi', artist: null }, 200);
    await sync(first, cloud.api);
    await sync(second, cloud.api);
    expect((await byId(second)).a).toMatchObject({ title: 'Lạc Trôi', artist: null, updatedAt: 200 });
  });

  it('does nothing the second time', async () => {
    const cloud = createFakeCloud();
    const phone = await createPhone();
    await addSong(phone, makeSong('a', { coverPath: 'covers/a.jpg' }));
    await saveAlbum(phone, makeAlbum('x', { songIds: ['a'] }));
    await sync(phone, cloud.api);
    const changed = jest.fn(async () => undefined);
    const progress = jest.fn();
    const save = jest.fn();
    await sync(
      phone,
      { ...cloud.api, saveSong: save, saveAlbum: save, saveLyrics: save, saveDeletions: save },
      { onLibraryChanged: changed, onProgress: progress },
    );
    expect(changed).not.toHaveBeenCalled();
    expect(progress).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });

  it('waits for Wi-Fi but still syncs everything else', async () => {
    const cloud = createFakeCloud();
    const phone = await createPhone();
    await addSong(phone, makeSong('a'));
    const result = await sync(phone, cloud.api, { mayUpload: () => false });
    expect(result.waiting).toBe(1);
    expect(cloud.files.size).toBe(0);
    expect((await byId(phone)).a.inCloud).toBe(false);
  });

  it('goes on with the other songs when one upload fails, and retries it next time', async () => {
    const cloud = createFakeCloud();
    const phone = await createPhone();
    await addSong(phone, makeSong('a'));
    await addSong(phone, makeSong('b'));
    cloud.broken.add('music/a.mp3');
    const result = await sync(phone, cloud.api);
    expect(result.rejected).toEqual([{ title: 'Bài a', reason: 'failed', message: 'mất mạng' }]);
    expect((await byId(phone)).b.inCloud).toBe(true);
    expect((await byId(phone)).a.inCloud).toBe(false);

    cloud.broken.clear();
    expect((await sync(phone, cloud.api)).rejected).toEqual([]);
    expect((await byId(phone)).a.inCloud).toBe(true);
  });

  it('keeps songs on the phone when they are too big or the online library is full', async () => {
    const cloud = createFakeCloud();
    const phone = await createPhone();
    await addSong(phone, makeSong('big', { fileSize: 60 * 1024 * 1024 }));
    for (let i = 0; i < 22; i++) {
      await addSong(phone, makeSong(`s${i}`, { fileSize: 48 * 1024 * 1024 }));
    }
    const { rejected } = await sync(phone, cloud.api);
    expect(rejected.filter((song) => song.reason === 'too-big')).toHaveLength(1);
    expect(rejected.filter((song) => song.reason === 'full')).toHaveLength(1);
    expect(cloud.files.size).toBe(21);
  });

  it('reports the song being sent and how many are left', async () => {
    const cloud = createFakeCloud();
    const phone = await createPhone();
    await addSong(phone, makeSong('a', { addedAt: 1 }));
    await addSong(phone, makeSong('b', { addedAt: 2 }));
    const seen: SyncProgress[] = [];
    await sync(phone, cloud.api, { onProgress: (progress) => seen.push(progress) });
    expect(seen).toEqual([
      { title: 'Bài b', remaining: 2, fraction: 0 },
      { title: 'Bài b', remaining: 2, fraction: 0.5 },
      { title: 'Bài a', remaining: 1, fraction: 0 },
      { title: 'Bài a', remaining: 1, fraction: 0.5 },
    ]);
  });

  it('stops after several failures in a row and leaves the rest for later', async () => {
    const cloud = createFakeCloud();
    const phone = await createPhone();
    for (const id of ['a', 'b', 'c', 'd', 'e']) {
      await addSong(phone, makeSong(id));
      cloud.broken.add(`music/${id}.mp3`);
    }
    const result = await sync(phone, cloud.api);
    expect(result.rejected).toHaveLength(3);
    expect(result.waiting).toBe(2);
    expect(cloud.attempts).toHaveLength(3);
  });

  it('counts a song as waiting, not failed, when uploading was stopped halfway', async () => {
    const cloud = createFakeCloud();
    const phone = await createPhone();
    await addSong(phone, makeSong('a'));
    await addSong(phone, makeSong('b'));
    let allowed = true;
    cloud.api.uploadFile = async () => {
      allowed = false; // Wi-Fi is gone, or the user signs out
      throw new Error('aborted');
    };
    expect(await sync(phone, cloud.api, { mayUpload: () => allowed })).toEqual({
      waiting: 2,
      rejected: [],
    });
  });

  it('joins a file that was added on both phones instead of listing it twice', async () => {
    const cloud = createFakeCloud();
    const file = { originalName: 'bai.mp3', fileSize: 777 };
    const first = await createPhone();
    await addSong(first, makeSong('one', { ...file, isFavorite: true, updatedAt: 50 }));
    await sync(first, cloud.api);

    const second = await createPhone();
    await addSong(second, makeSong('two', { ...file, updatedAt: 900 }));
    await saveLyrics(second, { songId: 'two', plainText: 'lời', lrc: null, source: 'manual', updatedAt: 9 });
    await saveAlbum(second, makeAlbum('x', { songIds: ['two'] }));
    await sync(second, cloud.api);

    const songs = await byId(second);
    expect(Object.keys(songs)).toEqual(['one']);
    expect(songs.one).toMatchObject({
      filePath: 'music/one.mp3',
      isFavorite: true,
      isDownloaded: true,
      inCloud: true,
    });
    expect([...filesOn(second)]).toEqual(['music/one.mp3']);
    expect(cloud.albums.get('x')?.songIds).toEqual(['one']);
    expect(await getLyrics(second, 'one')).toMatchObject({ plainText: 'lời' });
    expect(cloud.lyrics.get('one')).toMatchObject({ plainText: 'lời' });
    expect([...cloud.songs.keys()]).toEqual(['one']);
  });

  it('keeps the heart given on either phone when joining a song', async () => {
    const cloud = createFakeCloud();
    const file = { originalName: 'bai.mp3', fileSize: 777 };
    const first = await createPhone();
    await addSong(first, makeSong('one', { ...file, updatedAt: 900 }));
    await sync(first, cloud.api);
    const second = await createPhone();
    await addSong(second, makeSong('two', { ...file, isFavorite: true, updatedAt: 50 }));
    await sync(second, cloud.api);
    expect(cloud.songs.get('one')?.isFavorite).toBe(true);
    await sync(first, cloud.api);
    expect((await byId(first)).one.isFavorite).toBe(true);
  });

  it.each([
    ['here', { updatedAt: 100 }, { updatedAt: 200 }, 'Tên máy này'],
    ['online', { updatedAt: 200 }, { updatedAt: 100 }, 'Tên online'],
    ['here last', { updatedAt: 200 }, { updatedAt: 300 }, 'Tên máy này'],
    ['online last', { updatedAt: 300 }, { updatedAt: 200 }, 'Tên online'],
  ])('keeps the name given %s when joining a song', async (_where, online, here, expected) => {
    const cloud = createFakeCloud();
    const file = { originalName: 'bai.mp3', fileSize: 777, addedAt: 100 };
    const first = await createPhone();
    await addSong(first, makeSong('one', { ...file, ...online, title: 'Tên online' }));
    await sync(first, cloud.api);
    const second = await createPhone();
    await addSong(second, makeSong('two', { ...file, ...here, title: 'Tên máy này' }));
    await sync(second, cloud.api);
    await sync(first, cloud.api);
    expect((await byId(second)).one.title).toBe(expected);
    expect((await byId(first)).one.title).toBe(expected);
  });

  it.each([
    // Chosen pictures have names of their own; covers/<id>.jpg came with the file.
    ['the one chosen here', { coverPath: 'covers/one.jpg' }, { coverPath: 'covers/x.jpg' }, 'covers/x.jpg'],
    ['the one chosen online', { coverPath: 'covers/y.jpg' }, { coverPath: 'covers/two.jpg' }, 'covers/y.jpg'],
    ['the only one', {}, { coverPath: 'covers/two.jpg' }, 'covers/two.jpg'],
    [
      'the one chosen last',
      { coverPath: 'covers/y.jpg', updatedAt: 300 },
      { coverPath: 'covers/x.jpg', updatedAt: 200 },
      'covers/y.jpg',
    ],
    [
      'the one chosen last here',
      { coverPath: 'covers/y.jpg', updatedAt: 200 },
      { coverPath: 'covers/x.jpg', updatedAt: 300 },
      'covers/x.jpg',
    ],
  ])('keeps %s when both phones have a picture for the song', async (_what, online, here, expected) => {
    const cloud = createFakeCloud();
    const file = { originalName: 'bai.mp3', fileSize: 777, addedAt: 100 };
    const first = await createPhone();
    await addSong(first, makeSong('one', { ...file, ...online }));
    await sync(first, cloud.api);
    const second = await createPhone();
    await addSong(second, makeSong('two', { ...file, ...here }));
    await sync(second, cloud.api);
    await sync(first, cloud.api);
    for (const phone of [first, second]) {
      expect((await byId(phone)).one.coverPath).toBe(expected);
      expect([...filesOn(phone)].sort()).toEqual([expected, 'music/one.mp3']);
    }
    expect([...cloud.files].sort()).toEqual([expected, 'music/one.mp3']);
  });

  it('waits with joining while the song is playing', async () => {
    const cloud = createFakeCloud();
    const file = { originalName: 'bai.mp3', fileSize: 777 };
    const first = await createPhone();
    await addSong(first, makeSong('one', file));
    await sync(first, cloud.api);
    const second = await createPhone();
    await addSong(second, makeSong('two', file));
    await sync(second, cloud.api, { isInUse: (id) => id === 'two' });
    expect(Object.keys(await byId(second))).toEqual(['two']);
    expect([...cloud.songs.keys()]).toEqual(['one']);
    await sync(second, cloud.api);
    expect(Object.keys(await byId(second))).toEqual(['one']);
  });

  it('never overwrites a change made on this phone while the sync was running', async () => {
    const cloud = createFakeCloud();
    const phone = await createPhone();
    await addSong(phone, makeSong('a'));
    await sync(phone, cloud.api);
    cloud.songs.set('a', { ...cloud.songs.get('a')!, title: 'Tên từ máy kia', updatedAt: 200 });
    cloud.lyrics.set('a', { songId: 'a', plainText: 'lời cũ', lrc: null, source: 'manual', updatedAt: 200 });

    const { listLyricsVersions, getLyrics: getCloudLyrics } = cloud.api;
    cloud.api.listLyricsVersions = async () => {
      await setSongFavorite(phone, 'a', true, 300);
      return listLyricsVersions();
    };
    cloud.api.getLyrics = async (ids) => {
      await saveLyrics(phone, { songId: 'a', plainText: 'lời mới', lrc: null, source: 'manual', updatedAt: 300 });
      return getCloudLyrics(ids);
    };
    await sync(phone, cloud.api);
    expect((await byId(phone)).a).toMatchObject({ isFavorite: true, updatedAt: 300 });
    expect(await getLyrics(phone, 'a')).toMatchObject({ plainText: 'lời mới' });
  });

  it('leaves a song listed when only its download was removed', async () => {
    const cloud = createFakeCloud();
    const phone = await createPhone();
    await addSong(phone, makeSong('a'));
    expect(await releaseSongDownload(phone, 'a')).toBe(false); // the only copy
    await sync(phone, cloud.api);
    expect(await releaseSongDownload(phone, 'a')).toBe(true);
    await sync(phone, cloud.api);
    expect((await byId(phone)).a).toMatchObject({ isDownloaded: false, inCloud: true });
  });

  it('gives the other phone a new cover and forgets the old one everywhere', async () => {
    const cloud = createFakeCloud();
    const first = await createPhone();
    await addSong(first, makeSong('a', { coverPath: 'covers/a.jpg' }));
    await sync(first, cloud.api);
    const second = await createPhone();
    await sync(second, cloud.api);
    expect(filesOn(second).has('covers/a.jpg')).toBe(true);

    await changeSongCover(first, 'a', { coverPath: 'covers/new.jpg', color: '#112233' }, 200);
    filesOn(first).delete('covers/a.jpg');
    filesOn(first).add('covers/new.jpg');
    const fetched = jest.spyOn(cloud.api, 'downloadFile');
    await sync(first, cloud.api);
    expect(fetched).not.toHaveBeenCalled();
    expect([...cloud.files].sort()).toEqual(['covers/new.jpg', 'music/a.mp3']);
    await sync(second, cloud.api);
    expect((await byId(second)).a).toMatchObject({ coverPath: 'covers/new.jpg', color: '#112233' });
    expect([...filesOn(second)]).toEqual(['covers/new.jpg']);
  });

  it('keeps the online cover when the picture is missing on this phone', async () => {
    const cloud = createFakeCloud();
    const phone = await createPhone();
    await addSong(phone, makeSong('a', { coverPath: 'covers/a.jpg' }));
    await sync(phone, cloud.api);
    await changeSongCover(phone, 'a', { coverPath: 'covers/lost.jpg', color: null }, 200);
    await sync(phone, cloud.api);
    expect(cloud.songs.get('a')).toMatchObject({ coverPath: 'covers/a.jpg', updatedAt: 200 });
  });

  it('passes on the error when the online library cannot be reached', async () => {
    const cloud = createFakeCloud();
    cloud.api.listSongs = async () => {
      throw new Error('không có mạng');
    };
    await expect(sync(await createPhone(), cloud.api)).rejects.toThrow('không có mạng');
  });
});

describe('albums', () => {
  /** Two phones of the same account with the songs a and b. */
  async function setUp() {
    const cloud = createFakeCloud();
    const first = await createPhone();
    await addSong(first, makeSong('a'));
    await addSong(first, makeSong('b'));
    await sync(first, cloud.api);
    const second = await createPhone();
    await sync(second, cloud.api);
    return { cloud, first, second };
  }

  it('reach the other phone with their order and their picture', async () => {
    const { cloud, first, second } = await setUp();
    filesOn(first).add('covers/x.jpg');
    const album = makeAlbum('x', { songIds: ['b', 'a'], coverPath: 'covers/x.jpg', color: '#112233' });
    await saveAlbum(first, album);
    await sync(first, cloud.api);
    const changed = jest.fn(async () => undefined);
    await sync(second, cloud.api, { onLibraryChanged: changed });
    expect(await getAllAlbums(second)).toEqual([album]);
    expect(filesOn(second).has('covers/x.jpg')).toBe(true);
    expect(changed).toHaveBeenCalled();
  });

  it('take over the latest change, whatever phone it was made on', async () => {
    const { cloud, first, second } = await setUp();
    await saveAlbum(first, makeAlbum('x', { songIds: ['a'] }));
    await sync(first, cloud.api);
    await sync(second, cloud.api);
    await saveAlbum(second, makeAlbum('x', { name: 'Đi đường', songIds: ['a', 'b'], updatedAt: 300 }));
    await saveAlbum(first, makeAlbum('x', { name: 'Cũ hơn', songIds: [], updatedAt: 200 }));
    await sync(second, cloud.api);
    await sync(first, cloud.api);
    const expected = { name: 'Đi đường', songIds: ['a', 'b'] };
    expect(await getAlbum(first, 'x')).toMatchObject(expected);
    expect(await getAlbum(second, 'x')).toMatchObject(expected);
  });

  it('are shown again after a change on the other phone, and lose a picture that was replaced', async () => {
    const { cloud, first, second } = await setUp();
    filesOn(first).add('covers/x.jpg');
    await saveAlbum(first, makeAlbum('x', { coverPath: 'covers/x.jpg' }));
    await sync(first, cloud.api);
    await sync(second, cloud.api);

    await saveAlbum(second, makeAlbum('x', { name: 'Tên mới', coverPath: 'covers/x.jpg', updatedAt: 200 }));
    await sync(second, cloud.api);
    const changed = jest.fn(async () => undefined);
    await sync(first, cloud.api, { onLibraryChanged: changed });
    expect(changed).toHaveBeenCalledTimes(1);

    filesOn(second).add('covers/z.jpg');
    await saveAlbum(second, makeAlbum('x', { coverPath: 'covers/z.jpg', updatedAt: 300 }));
    await sync(second, cloud.api);
    await sync(first, cloud.api);
    expect((await getAlbum(first, 'x'))?.coverPath).toBe('covers/z.jpg');
    expect([...filesOn(first)].filter((path) => path.startsWith('covers/'))).toEqual(['covers/z.jpg']);
    expect([...cloud.files].filter((path) => path.startsWith('covers/'))).toEqual(['covers/z.jpg']);
  });

  it.each([
    ['songs and the only picture', ['a'], null, ['b', 'a'], 'covers/y.jpg', ['a', 'b'], 'covers/y.jpg'],
    ['the online picture', ['a'], 'covers/x.jpg', ['b'], 'covers/y.jpg', ['a', 'b'], 'covers/x.jpg'],
    ['only a picture', ['a', 'b'], null, ['b'], 'covers/y.jpg', ['a', 'b'], 'covers/y.jpg'],
  ])(
    'with the same name on both phones become one (%s)',
    async (_what, songsHere, coverHere, songsThere, coverThere, songIds, coverPath) => {
      const { cloud, first, second } = await setUp();
      const [here, there] = [
        makeAlbum('x', { name: 'Đi Đường', songIds: songsHere, coverPath: coverHere }),
        makeAlbum('y', { name: 'đi đường', songIds: songsThere, coverPath: coverThere }),
      ];
      await saveAlbum(first, here);
      await saveAlbum(second, there);
      filesOn(first).add('covers/x.jpg');
      filesOn(second).add('covers/y.jpg');
      await sync(first, cloud.api);
      await sync(second, cloud.api);
      await sync(first, cloud.api);
      for (const phone of [first, second]) {
        expect(await getAllAlbums(phone)).toMatchObject([
          { id: 'x', name: 'Đi Đường', songIds, coverPath },
        ]);
        expect(filesOn(phone).has(coverPath)).toBe(true);
      }
      expect(filesOn(second).has('covers/y.jpg')).toBe(coverPath === 'covers/y.jpg');
      expect([...cloud.albums.keys()]).toEqual(['x']);
    },
  );

  it('go from every phone when they are deleted, while their songs stay', async () => {
    const { cloud, first, second } = await setUp();
    filesOn(first).add('covers/x.jpg');
    await saveAlbum(first, makeAlbum('x', { songIds: ['a'], coverPath: 'covers/x.jpg' }));
    await sync(first, cloud.api);
    await sync(second, cloud.api);

    await deleteAlbum(second, 'x');
    await addDeletion(second, 'x');
    await sync(second, cloud.api);
    expect(cloud.albums.size).toBe(0);
    expect(cloud.files.has('covers/x.jpg')).toBe(false);
    await sync(first, cloud.api);
    expect(await getAllAlbums(first)).toEqual([]);
    expect(filesOn(first).has('covers/x.jpg')).toBe(false);
    expect(Object.keys(await byId(first)).sort()).toEqual(['a', 'b']);
  });

  it('are not brought back by a sync that was under way', async () => {
    const { cloud, first, second } = await setUp();
    await saveAlbum(first, makeAlbum('x'));
    await sync(first, cloud.api);
    const { listDeletions } = cloud.api;
    cloud.api.listDeletions = async () => {
      await addDeletion(second, 'x'); // the user deletes it right now
      return [];
    };
    await sync(second, cloud.api);
    expect(await getAllAlbums(second)).toEqual([]);
    cloud.api.listDeletions = listDeletions;
    await sync(second, cloud.api);
    expect(cloud.albums.size).toBe(0);
  });
});

describe('deleted songs', () => {
  async function setUp() {
    const cloud = createFakeCloud();
    const first = await createPhone();
    await addSong(first, makeSong('a', { coverPath: 'covers/a.jpg' }));
    await addSong(first, makeSong('b'));
    await saveLyrics(first, { songId: 'a', plainText: 'lời', lrc: null, source: 'manual', updatedAt: 5 });
    await saveAlbum(first, makeAlbum('x', { songIds: ['a', 'b'] }));
    await sync(first, cloud.api);
    const second = await createPhone();
    await sync(second, cloud.api);
    return { cloud, first, second };
  }

  it('leave the online library and the other phone, files included', async () => {
    const { cloud, first, second } = await setUp();
    await setSongFavorite(second, 'a', true, 900); // deleting wins over any other change
    await deleteSong(first, 'a');
    await sync(first, cloud.api);
    expect([...cloud.songs.keys()]).toEqual(['b']);
    expect(cloud.lyrics.size).toBe(0);
    expect([...cloud.files]).toEqual(['music/b.mp3']);
    expect(await getDeletions(first)).toEqual([]);

    const released: string[] = [];
    await sync(second, cloud.api, { releaseSongs: (ids) => released.push(...ids) });
    expect(released).toEqual(['a']);
    expect(Object.keys(await byId(second))).toEqual(['b']);
    expect([...filesOn(second)]).toEqual([]);
    expect((await getAlbum(second, 'x'))?.songIds).toEqual(['b']);

    for (const phone of [first, second]) {
      await sync(phone, cloud.api);
      expect(Object.keys(await byId(phone))).toEqual(['b']); // and never come back
    }
    const third = await createPhone();
    await sync(third, cloud.api);
    expect((await getAlbum(third, 'x'))?.songIds).toEqual(['b']);
  });

  it('are not brought back by a sync that was under way', async () => {
    const { cloud, first, second } = await setUp();
    await deleteSongsForGood(second, new Set(['a']));
    const { listLyricsVersions, listDeletions } = cloud.api;
    cloud.api.listDeletions = async () => {
      const known = await listDeletions();
      await addDeletion(second, 'a'); // the user deletes it right now
      return known;
    };
    await sync(second, cloud.api);
    expect(Object.keys(await byId(second))).toEqual(['b']);
    Object.assign(cloud.api, { listLyricsVersions, listDeletions });
    await sync(second, cloud.api);
    await sync(first, cloud.api);
    expect(Object.keys(await byId(first))).toEqual(['b']);
  });

  it('are cleaned up by the next phone when the first one was cut off', async () => {
    const { cloud, first, second } = await setUp();
    const { removeFiles } = cloud.api;
    cloud.api.removeFiles = async () => {
      throw new Error('mất mạng');
    };
    await deleteSong(first, 'a');
    await expect(sync(first, cloud.api)).rejects.toThrow('mất mạng');
    expect(cloud.songs.has('a')).toBe(true);
    cloud.api.removeFiles = removeFiles;
    await sync(second, cloud.api);
    expect(Object.keys(await byId(second))).toEqual(['b']);
    expect([...cloud.files]).toEqual(['music/b.mp3']);
  });

  it('do not stay online when they were being sent', async () => {
    const cloud = createFakeCloud();
    const phone = await createPhone();
    await addSong(phone, makeSong('a'));
    const { uploadFile } = cloud.api;
    cloud.api.uploadFile = async (path, onProgress) => {
      await uploadFile(path, onProgress);
      await deleteSong(phone, 'a');
    };
    expect(await sync(phone, cloud.api)).toEqual({ waiting: 0, rejected: [] });
    expect(cloud.files.size).toBe(0);
    expect(cloud.songs.size).toBe(0);
  });

  it('are taken off this phone with their cover when they were only online', async () => {
    const { cloud, second } = await setUp();
    cloud.songs.delete('a'); // gone without a note, as after emptying the library by hand
    const released: string[] = [];
    await sync(second, cloud.api, { releaseSongs: (ids) => released.push(...ids) });
    expect(released).toEqual(['a']);
    expect(Object.keys(await byId(second))).toEqual(['b']);
    expect([...filesOn(second)]).toEqual([]);
  });
});
