import { useAlbumStore } from '@/stores/albumStore';
import { useLibraryStore } from '@/stores/libraryStore';

/** Brings the songs and albums on screen up to date with the database. */
export async function loadLibrary(): Promise<void> {
  await Promise.all([useLibraryStore.getState().load(), useAlbumStore.getState().load()]);
}
