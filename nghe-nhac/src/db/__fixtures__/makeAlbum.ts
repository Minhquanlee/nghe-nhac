import type { Album } from '../albumsRepo';

/** An album without songs, as it is right after being made. */
export function makeAlbum(id: string, changes: Partial<Album> = {}): Album {
  return {
    id,
    name: `Album ${id}`,
    coverPath: null,
    color: null,
    songIds: [],
    createdAt: 100,
    updatedAt: 100,
    ...changes,
  };
}
