import type { SQLiteDatabase } from 'expo-sqlite';

import { makeAlbum } from '@/db/__fixtures__/makeAlbum';
import { makeSong } from '@/db/__fixtures__/makeSong';
import { createMemoryDatabase } from '@/db/__fixtures__/memoryDatabase';
import { getAllAlbums, saveAlbum } from '@/db/albumsRepo';
import { migrate } from '@/db/migrate';
import { insertSong } from '@/db/songsRepo';

import { sortIntoAlbums } from './autoAlbums';

let mockIds = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `album-${++mockIds}` }));

let database: SQLiteDatabase;

/** Songs with the album their files name; the later ones were added later. */
async function add(tags: Record<string, string | null>, addedAt = 100) {
  for (const [id, albumTag] of Object.entries(tags)) {
    await insertSong(database, makeSong(id, { albumTag, addedAt: addedAt++ }));
  }
  return sortIntoAlbums(database, new Set(Object.keys(tags)));
}

beforeEach(async () => {
  database = createMemoryDatabase();
  await migrate(database);
});

it('puts songs that name the same album together, in the order they were added', async () => {
  const names = await add({ b: 'Album Việt', a: 'Album Việt ', c: 'album việt', d: 'Khác', e: null });
  expect(names).toEqual(['Album Việt']);
  expect(await getAllAlbums(database)).toMatchObject([{ name: 'Album Việt', songIds: ['b', 'a', 'c'] }]);
});

it('makes the album when the second song of it comes', async () => {
  expect(await add({ a: 'Hoàng' })).toEqual([]);
  expect(await getAllAlbums(database)).toEqual([]);
  expect(await add({ b: 'Hoàng' }, 200)).toEqual(['Hoàng']);
  expect((await getAllAlbums(database))[0].songIds).toEqual(['a', 'b']);
});

it('adds only the new songs to an album that is there, also one the user made', async () => {
  await add({ removed: 'Hoàng' });
  await saveAlbum(database, makeAlbum('mine', { name: 'HOÀNG', songIds: ['x'] }));
  expect(await add({ b: 'Hoàng' }, 200)).toEqual(['HOÀNG']);
  const [album, ...others] = await getAllAlbums(database);
  expect(album).toMatchObject({ id: 'mine', songIds: ['x', 'b'] });
  expect(album.updatedAt).toBeGreaterThan(100); // the other phones should get it
  expect(others).toEqual([]);
});

it.each(['NhacCuaTui.Com', 'www.zing.vn', 'https://nhac.vn/x', 'Unknown Album', ' ', 'Single'])(
  'does not take "%s" for an album',
  async (tag) => {
    expect(await add({ a: tag, b: tag })).toEqual([]);
    expect(await getAllAlbums(database)).toEqual([]);
  },
);
