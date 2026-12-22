import type { SQLiteDatabase } from 'expo-sqlite';

import { timeOfChange } from '@/cloud/changes';

export interface Album {
  id: string;
  name: string;
  /** Picture chosen by the user, relative to the library folder. Null: made of the songs' covers. */
  coverPath: string | null;
  /** Background color (hex) taken from the chosen picture. */
  color: string | null;
  /** In the order of the album. May name songs that have not reached this phone yet. */
  songIds: string[];
  createdAt: number;
  /** When the user last changed the album; on two phones the newest change wins. */
  updatedAt: number;
}

interface AlbumRow {
  id: string;
  name: string;
  cover_path: string | null;
  color: string | null;
  song_ids: string;
  created_at: number;
  updated_at: number;
}

function toAlbum(row: AlbumRow): Album {
  return {
    id: row.id,
    name: row.name,
    coverPath: row.cover_path,
    color: row.color,
    songIds: JSON.parse(row.song_ids) as string[],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** All albums, newest first. */
export async function getAllAlbums(database: SQLiteDatabase): Promise<Album[]> {
  const rows = await database.getAllAsync<AlbumRow>(
    'SELECT * FROM albums ORDER BY created_at DESC, name',
  );
  return rows.map(toAlbum);
}

export async function getAlbum(database: SQLiteDatabase, id: string): Promise<Album | null> {
  const row = await database.getFirstAsync<AlbumRow>('SELECT * FROM albums WHERE id = ?', id);
  return row ? toAlbum(row) : null;
}

/** Adds an album, or replaces the one with this id. */
export async function saveAlbum(database: SQLiteDatabase, album: Album): Promise<void> {
  await database.runAsync(
    `INSERT OR REPLACE INTO albums (id, name, cover_path, color, song_ids, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    album.id,
    album.name,
    album.coverPath,
    album.color,
    JSON.stringify(album.songIds),
    album.createdAt,
    album.updatedAt,
  );
}

/**
 * Takes over an album that was changed on another phone, unless it changed here too. Another
 * picture still has to be fetched, so until then the album has none. Returns the path of the
 * picture that is no longer needed, if any.
 */
export async function applyAlbumDetails(
  database: SQLiteDatabase,
  album: Album,
): Promise<string | null> {
  const here = await getAlbum(database, album.id);
  if (!here || here.updatedAt >= album.updatedAt) {
    return null;
  }
  const keepsCover = album.coverPath === null || album.coverPath === here.coverPath;
  await saveAlbum(database, {
    ...album,
    coverPath: keepsCover ? here.coverPath : null,
    color: keepsCover ? (here.color ?? album.color) : album.color,
  });
  return keepsCover ? null : here.coverPath;
}

/** Notes a picture that was fetched. False when the album is gone or got another one meanwhile. */
export async function setFetchedAlbumCover(
  database: SQLiteDatabase,
  id: string,
  coverPath: string,
): Promise<boolean> {
  const { changes } = await database.runAsync(
    'UPDATE albums SET cover_path = ? WHERE id = ? AND cover_path IS NULL',
    coverPath,
    id,
  );
  return changes > 0;
}

/** Removes an album. Its songs stay. */
export async function deleteAlbum(database: SQLiteDatabase, id: string): Promise<void> {
  await database.runAsync('DELETE FROM albums WHERE id = ?', id);
}

/**
 * Takes deleted songs out of every album. This does not count as a change of the album: the
 * other phones do the same when they learn that the songs are gone.
 */
export async function removeSongsFromAlbums(
  database: SQLiteDatabase,
  isGone: (songId: string) => boolean,
): Promise<void> {
  for (const album of await getAllAlbums(database)) {
    if (album.songIds.some(isGone)) {
      await saveAlbum(database, { ...album, songIds: album.songIds.filter((id) => !isGone(id)) });
    }
  }
}

/** Puts a song in the place of another one, in every album that has it. */
export async function replaceSongInAlbums(
  database: SQLiteDatabase,
  oldId: string,
  newId: string,
): Promise<void> {
  for (const album of await getAllAlbums(database)) {
    if (album.songIds.includes(oldId)) {
      const songIds = album.songIds.map((id) => (id === oldId ? newId : id));
      await saveAlbum(database, {
        ...album,
        songIds: [...new Set(songIds)],
        updatedAt: timeOfChange(album.updatedAt),
      });
    }
  }
}
