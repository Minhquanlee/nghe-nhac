// Puts songs into albums by the album that their files name.
import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import { timeOfChange } from '@/cloud/changes';
import { getAllAlbums, saveAlbum } from '@/db/albumsRepo';
import { getAllSongs, type Song } from '@/db/songsRepo';
import { inTransaction } from '@/db/transaction';
import { normalizeVi } from '@/utils/vi';

/** One song alone does not make an album. */
const MIN_SONGS = 2;
/** Music sites like to put their own name here. */
const WEBSITE = /https?:|www\.|[a-z0-9-]\.(com|vn|net|org|info|me|mobi|pro|tv|xyz|club|top|cc)\b/i;
const NOT_A_NAME = new Set(['', 'album', 'unknown', 'unknown album', 'khong ro', 'single']);

/** What albums are compared by, or null when the tag does not name one. */
function albumKey(tag: string | null): string | null {
  const key = normalizeVi(tag ?? '');
  return NOT_A_NAME.has(key) || WEBSITE.test(key) ? null : key;
}

/**
 * Adds new songs to the album their files name. When there is none yet, it is made as soon as
 * two songs of the library name it. Returns the names of the albums that got songs.
 */
export async function sortIntoAlbums(
  database: SQLiteDatabase,
  newSongIds: ReadonlySet<string>,
): Promise<string[]> {
  const songsByKey = new Map<string, Song[]>();
  const newOnes = [...newSongIds];
  const inOrderAdded = (await getAllSongs(database)).sort(
    (a, b) => a.addedAt - b.addedAt || newOnes.indexOf(a.id) - newOnes.indexOf(b.id),
  );
  for (const song of inOrderAdded) {
    const key = albumKey(song.albumTag);
    if (key) {
      songsByKey.set(key, [...(songsByKey.get(key) ?? []), song]);
    }
  }

  const changed: string[] = [];
  await inTransaction(database, async () => {
    const albums = await getAllAlbums(database);
    for (const [key, named] of songsByKey) {
      const added = named.filter((song) => newSongIds.has(song.id));
      if (added.length === 0) {
        continue;
      }
      const album = albums.find(({ name }) => normalizeVi(name) === key);
      if (album) {
        const songIds = [...album.songIds, ...added.map((song) => song.id)];
        await saveAlbum(database, { ...album, songIds, updatedAt: timeOfChange(album.updatedAt) });
        changed.push(album.name);
      } else if (named.length >= MIN_SONGS) {
        const name = added[0].albumTag?.trim() ?? key;
        const now = Date.now();
        await saveAlbum(database, {
          id: randomUUID(),
          name,
          coverPath: null,
          color: null,
          songIds: named.map((song) => song.id),
          createdAt: now,
          updatedAt: now,
        });
        changed.push(name);
      }
    }
  });
  return changed;
}
