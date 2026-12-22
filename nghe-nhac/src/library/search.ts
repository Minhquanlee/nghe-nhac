import type { Song } from '@/db/songsRepo';
import { normalizeVi } from '@/utils/vi';

/** The songs with every word of the query in their title, artist or album, accents aside. */
export function searchSongs(songs: Song[], query: string): Song[] {
  const words = normalizeVi(query).split(' ').filter(Boolean);
  if (words.length === 0) {
    return songs;
  }
  return songs.filter(({ title, artist, albumTag }) => {
    const text = normalizeVi([title, artist, albumTag].filter(Boolean).join(' '));
    return words.every((word) => text.includes(word));
  });
}
