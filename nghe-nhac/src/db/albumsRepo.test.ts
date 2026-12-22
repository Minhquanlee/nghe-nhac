import type { SQLiteDatabase } from 'expo-sqlite';

import { makeAlbum } from './__fixtures__/makeAlbum';
import { makeSong } from './__fixtures__/makeSong';
import { createMemoryDatabase } from './__fixtures__/memoryDatabase';
import {
  applyAlbumDetails,
  deleteAlbum,
  getAlbum,
  getAllAlbums,
  saveAlbum,
  setFetchedAlbumCover,
} from './albumsRepo';
import { addDeletion, getDeletions, removeDeletions } from './deletionsRepo';
import { getLyrics, saveLyrics } from './lyricsRepo';
import { migrate } from './migrate';
import {
  applySongDetails,
  changeSongCover,
  deleteSong,
  deleteSongsForGood,
  getSong,
  insertSong,
  replaceSong,
  setFetchedSongCover,
} from './songsRepo';

let database: SQLiteDatabase;

beforeEach(async () => {
  database = createMemoryDatabase();
  await migrate(database);
});

it('saves, changes and deletes albums, newest first', async () => {
  const old = makeAlbum('old', { createdAt: 1, songIds: ['b', 'a'] });
  await saveAlbum(database, old);
  await saveAlbum(database, makeAlbum('new', { createdAt: 2 }));
  expect((await getAllAlbums(database)).map((album) => album.id)).toEqual(['new', 'old']);
  expect(await getAlbum(database, 'old')).toEqual(old);

  await saveAlbum(database, { ...old, name: 'Tên khác', songIds: ['a'] });
  expect(await getAlbum(database, 'old')).toMatchObject({ name: 'Tên khác', songIds: ['a'] });
  await deleteAlbum(database, 'old');
  expect(await getAlbum(database, 'old')).toBeNull();
});

it('takes a deleted song out of every album without counting that as a change', async () => {
  await insertSong(database, makeSong('a'));
  await saveAlbum(database, makeAlbum('x', { songIds: ['a', 'later', 'b'] }));
  await deleteSongsForGood(database, new Set(['a']));
  expect(await getSong(database, 'a')).toBeNull();
  expect(await getAlbum(database, 'x')).toMatchObject({ songIds: ['later', 'b'], updatedAt: 100 });
});

it('keeps the place in the album for a song that only leaves the list', async () => {
  await insertSong(database, makeSong('a'));
  await saveAlbum(database, makeAlbum('x', { songIds: ['a'] }));
  await deleteSong(database, 'a');
  expect((await getAlbum(database, 'x'))?.songIds).toEqual(['a']);
});

it('gives the place in an album to the song that replaces another one', async () => {
  await insertSong(database, makeSong('two'));
  await saveAlbum(database, makeAlbum('x', { songIds: ['a', 'two', 'b'] }));
  await saveAlbum(database, makeAlbum('both', { songIds: ['one', 'two'] }));
  await saveAlbum(database, makeAlbum('neither', { songIds: ['a'] }));
  await replaceSong(database, 'two', makeSong('one'));

  const [x, both, neither] = await Promise.all(
    ['x', 'both', 'neither'].map((id) => getAlbum(database, id)),
  );
  expect(x?.songIds).toEqual(['a', 'one', 'b']);
  expect(x?.updatedAt).toBeGreaterThan(100); // the other phones should get it
  expect(both?.songIds).toEqual(['one']);
  expect(neither).toEqual(makeAlbum('neither', { songIds: ['a'] }));
});

describe('changes from another phone', () => {
  it('win only when they are newer', async () => {
    await saveAlbum(database, makeAlbum('x', { name: 'Ở đây', updatedAt: 200 }));
    await applyAlbumDetails(database, makeAlbum('x', { name: 'Máy kia', updatedAt: 200 }));
    expect((await getAlbum(database, 'x'))?.name).toBe('Ở đây');
    await applyAlbumDetails(database, makeAlbum('x', { name: 'Máy kia', updatedAt: 201 }));
    expect(await getAlbum(database, 'x')).toMatchObject({ name: 'Máy kia', updatedAt: 201 });
    expect(await applyAlbumDetails(database, makeAlbum('gone', { updatedAt: 999 }))).toBeNull();
    expect(await getAlbum(database, 'gone')).toBeNull();
  });

  it('make room for another picture and name the one that is no longer needed', async () => {
    const own = { coverPath: 'covers/old.jpg', color: '#111111' };
    const other = { coverPath: 'covers/new.jpg', color: '#222222', updatedAt: 200 };
    await saveAlbum(database, makeAlbum('x', own));
    await insertSong(database, makeSong('a', own));

    expect(await applyAlbumDetails(database, makeAlbum('x', other))).toBe('covers/old.jpg');
    expect(await applySongDetails(database, makeSong('a', other))).toBe('covers/old.jpg');
    const waiting = { coverPath: null, color: '#222222', updatedAt: 200 };
    expect(await getAlbum(database, 'x')).toMatchObject(waiting);
    expect(await getSong(database, 'a')).toMatchObject(waiting);

    expect(await setFetchedAlbumCover(database, 'x', 'covers/new.jpg')).toBe(true);
    expect(await setFetchedSongCover(database, 'a', 'covers/new.jpg')).toBe(true);
    expect((await getAlbum(database, 'x'))?.coverPath).toBe('covers/new.jpg');
    expect((await getSong(database, 'a'))?.coverPath).toBe('covers/new.jpg');
  });

  it('leave the picture alone when it is the same, or missing online', async () => {
    const own = { coverPath: 'covers/a.jpg', color: '#111111' };
    await insertSong(database, makeSong('a', own));
    await saveAlbum(database, makeAlbum('x', own));
    for (const [updatedAt, coverPath] of [[200, 'covers/a.jpg'], [300, null]] as const) {
      const news = { coverPath, color: '#222222', updatedAt };
      expect(await applySongDetails(database, makeSong('a', news))).toBeNull();
      expect(await applyAlbumDetails(database, makeAlbum('x', news))).toBeNull();
      expect(await getSong(database, 'a')).toMatchObject({ ...own, updatedAt });
      expect(await getAlbum(database, 'x')).toMatchObject({ ...own, updatedAt });
    }
  });

  it('never replace a picture that the user chose here in the meantime', async () => {
    await insertSong(database, makeSong('a', { coverPath: 'covers/a.jpg' }));
    await changeSongCover(database, 'a', { coverPath: 'covers/mine.jpg', color: '#333333' }, 300);
    expect(
      await applySongDetails(database, makeSong('a', { coverPath: 'covers/b.jpg', updatedAt: 200 })),
    ).toBeNull();
    expect(await setFetchedSongCover(database, 'a', 'covers/b.jpg')).toBe(false);
    expect(await getSong(database, 'a')).toMatchObject({
      coverPath: 'covers/mine.jpg',
      color: '#333333',
      updatedAt: 300,
    });
  });
});

it('remembers deletions until they are sent', async () => {
  await addDeletion(database, 'a');
  await addDeletion(database, 'a');
  await addDeletion(database, 'b');
  const [a] = await getDeletions(database);
  expect(a.id).toBe('a');
  await removeDeletions(database, [a]);
  expect((await getDeletions(database)).map(({ id }) => id)).toEqual(['b']);
});

it('ignores lyrics that arrive for a song that was deleted', async () => {
  const lyrics = { songId: 'a', plainText: 'lời', lrc: null, source: 'lrclib', updatedAt: 5 } as const;
  await saveLyrics(database, lyrics);
  expect(await getLyrics(database, 'a')).toBeNull();
  await insertSong(database, makeSong('a'));
  await saveLyrics(database, lyrics);
  expect(await getLyrics(database, 'a')).toEqual(lyrics);
});
