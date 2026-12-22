import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';

import { noteChange, timeOfChange } from '@/cloud/changes';
import { deleteAlbum, getAlbum, getAllAlbums, saveAlbum, type Album } from '@/db/albumsRepo';
import { getDatabase } from '@/db/database';
import { addDeletion } from '@/db/deletionsRepo';
import type { ChosenCover } from '@/db/songsRepo';
import { inTransaction } from '@/db/transaction';

import { useAccountStore } from './accountStore';

interface AlbumState {
  /** Newest first. */
  albums: Album[];
  load: () => Promise<void>;
  /** Makes an album and returns its id. */
  createAlbum: (name: string, songIds?: string[]) => Promise<string>;
  renameAlbum: (id: string, name: string) => Promise<void>;
  /** Changes which songs are in the album, or their order. */
  changeSongs: (id: string, change: (songIds: string[]) => string[]) => Promise<void>;
  changeCover: (id: string, cover: ChosenCover) => Promise<void>;
  /** Removes the album, on the other phones too when somebody is signed in. Its songs stay. */
  removeAlbum: (id: string) => Promise<void>;
}

export const useAlbumStore = create<AlbumState>()((set, get) => ({
  albums: [],

  load: async () => {
    set({ albums: await getAllAlbums(await getDatabase()) });
  },

  createAlbum: async (name, songIds = []) => {
    const id = randomUUID();
    const now = Date.now();
    await saveAlbum(await getDatabase(), {
      id,
      name,
      coverPath: null,
      color: null,
      songIds,
      createdAt: now,
      updatedAt: now,
    });
    await get().load();
    noteChange();
    return id;
  },

  renameAlbum: (id, name) => change(id, () => ({ name })),

  changeSongs: (id, changeIds) =>
    change(id, ({ songIds }) => ({ songIds: changeIds(songIds) })),

  changeCover: (id, cover) => change(id, () => cover),

  removeAlbum: async (id) => {
    const database = await getDatabase();
    const isSignedIn = useAccountStore.getState().account !== null;
    await inTransaction(database, async () => {
      await deleteAlbum(database, id);
      if (isSignedIn) {
        await addDeletion(database, id);
      }
    });
    await get().load();
    noteChange();
  },
}));

/** Changes what is saved, not what is on screen: a sync may just have brought something new. */
async function change(id: string, changes: (album: Album) => Partial<Album>): Promise<void> {
  const database = await getDatabase();
  await inTransaction(database, async () => {
    const album = await getAlbum(database, id);
    if (album) {
      const updatedAt = timeOfChange(album.updatedAt);
      await saveAlbum(database, { ...album, ...changes(album), updatedAt });
    }
  });
  await useAlbumStore.getState().load();
  noteChange();
}

/** Adds a song at the end of an album, or takes it out. */
export function toggleInAlbum(albumId: string, songId: string): Promise<void> {
  return useAlbumStore
    .getState()
    .changeSongs(albumId, (songIds) =>
      songIds.includes(songId) ? songIds.filter((id) => id !== songId) : [...songIds, songId],
    );
}

export function findAlbum(id: string): Album | undefined {
  return useAlbumStore.getState().albums.find((album) => album.id === id);
}
