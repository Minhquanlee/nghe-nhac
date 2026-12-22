import type { Song } from '../songsRepo';

/** A song on this phone, as it is right after being added. */
export function makeSong(id: string, changes: Partial<Song> = {}): Song {
  return {
    id,
    title: `Bài ${id}`,
    artist: 'Ca sĩ',
    albumTag: null,
    durationSec: 200,
    filePath: `music/${id}.mp3`,
    coverPath: null,
    originalName: `${id}.mp3`,
    fileSize: 5_000_000,
    isFavorite: false,
    color: '#204fa3',
    addedAt: 100,
    updatedAt: 100,
    isDownloaded: true,
    inCloud: false,
    ...changes,
  };
}
