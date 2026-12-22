import type { SQLiteDatabase } from 'expo-sqlite';

import { onChange } from '@/cloud/changes';
import { makeAlbum } from '@/db/__fixtures__/makeAlbum';
import { createMemoryDatabase } from '@/db/__fixtures__/memoryDatabase';
import { getAllAlbums, saveAlbum } from '@/db/albumsRepo';
import { getDeletions } from '@/db/deletionsRepo';
import { migrate } from '@/db/migrate';

import { makeAccount } from './__fixtures__/makeAccount';
import { useAccountStore } from './accountStore';
import { findAlbum, toggleInAlbum, useAlbumStore } from './albumStore';

let mockDatabase: SQLiteDatabase;
jest.mock('@/db/database', () => ({ getDatabase: async () => mockDatabase }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'new-id' }));

const store = () => useAlbumStore.getState();
const changed = jest.fn();

beforeEach(async () => {
  mockDatabase = createMemoryDatabase();
  await migrate(mockDatabase);
  await store().load();
  useAccountStore.setState({ account: null });
  onChange(changed);
  changed.mockClear();
});

it('makes an album, shows it and lets the other phones know', async () => {
  const id = await store().createAlbum('Đi đường', ['a']);
  expect(findAlbum(id)).toMatchObject({ name: 'Đi đường', songIds: ['a'], coverPath: null });
  expect(await getAllAlbums(mockDatabase)).toEqual(store().albums);
  expect(changed).toHaveBeenCalledTimes(1);
});

it('changes what is saved, even when the list on screen is behind', async () => {
  const id = await store().createAlbum('Đi đường', ['a']);
  const ahead = Date.now() + 60_000; // a sync brought a song from a phone whose clock runs ahead
  await saveAlbum(mockDatabase, makeAlbum(id, { songIds: ['a', 'b'], updatedAt: ahead }));

  await store().changeSongs(id, (songIds) => [...songIds, 'c']);
  expect(findAlbum(id)).toMatchObject({ songIds: ['a', 'b', 'c'], updatedAt: ahead + 1 });
  await store().renameAlbum(id, 'Tên mới');
  await store().changeCover(id, { coverPath: 'covers/x.jpg', color: '#112233' });
  expect(findAlbum(id)).toMatchObject({
    name: 'Tên mới',
    songIds: ['a', 'b', 'c'],
    coverPath: 'covers/x.jpg',
    color: '#112233',
    updatedAt: ahead + 3,
  });
  expect(changed).toHaveBeenCalledTimes(4);
});

it('does not lose one of two changes made at the same time', async () => {
  const id = await store().createAlbum('Đi đường');
  await Promise.all(['a', 'b', 'c'].map((song) => store().changeSongs(id, (ids) => [...ids, song])));
  expect(findAlbum(id)?.songIds).toEqual(['a', 'b', 'c']);
});

it('adds a song to an album and takes it out again', async () => {
  const id = await store().createAlbum('Đi đường', ['a']);
  await toggleInAlbum(id, 'b');
  expect(findAlbum(id)?.songIds).toEqual(['a', 'b']);
  await toggleInAlbum(id, 'a');
  expect(findAlbum(id)?.songIds).toEqual(['b']);
});

it('removes an album, and notes that for the online library when signed in', async () => {
  const id = await store().createAlbum('Đi đường');
  await store().removeAlbum(id);
  expect(store().albums).toEqual([]);
  expect(await getDeletions(mockDatabase)).toEqual([]);

  useAccountStore.setState({ account: makeAccount() });
  await store().createAlbum('Đi đường');
  await store().removeAlbum(id);
  expect(await getDeletions(mockDatabase)).toMatchObject([{ id }]);
  await store().renameAlbum(id, 'Đã xóa rồi'); // too late: nothing happens
  expect(store().albums).toEqual([]);
});
