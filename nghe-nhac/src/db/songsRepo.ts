import type { SQLiteDatabase } from 'expo-sqlite';

import { removeSongsFromAlbums, replaceSongInAlbums } from './albumsRepo';
import { inTransaction } from './transaction';

export interface Song {
  id: string;
  title: string;
  artist: string | null;
  /** Album name read from the file's tag. */
  albumTag: string | null;
  durationSec: number | null;
  /** Relative to the library folder, e.g. music/<id>.mp3 or music/<id>.m4a. */
  filePath: string;
  /**
   * Relative to the library folder: covers/<id>.jpg when it came with the file, another name when
   * the user chose it. Null when there is none, or when it still has to be fetched.
   */
  coverPath: string | null;
  originalName: string;
  fileSize: number;
  isFavorite: boolean;
  /** Background color (hex) taken from the cover, null until known. */
  color: string | null;
  addedAt: number;
  /** When the user last changed the song; on two phones the newest change wins. */
  updatedAt: number;
  /** The music file is on this phone. Otherwise the song plays from the online library. */
  isDownloaded: boolean;
  /** The music file is in the user's online library. */
  inCloud: boolean;
}

/** The names of a song that the user can change. */
export type SongNames = Pick<Song, 'title' | 'artist'>;

/** A picture the user chose, with the background color that goes with it. */
export interface ChosenCover {
  coverPath: string;
  color: string | null;
}

interface SongRow {
  id: string;
  title: string;
  artist: string | null;
  album_tag: string | null;
  duration_sec: number | null;
  file_path: string;
  cover_path: string | null;
  original_name: string;
  file_size: number;
  is_favorite: number;
  color: string | null;
  added_at: number;
  updated_at: number;
  is_downloaded: number;
  in_cloud: number;
}

function toSong(row: SongRow): Song {
  return {
    id: row.id,
    title: row.title,
    artist: row.artist,
    albumTag: row.album_tag,
    durationSec: row.duration_sec,
    filePath: row.file_path,
    coverPath: row.cover_path,
    originalName: row.original_name,
    fileSize: row.file_size,
    isFavorite: row.is_favorite === 1,
    color: row.color,
    addedAt: row.added_at,
    updatedAt: row.updated_at,
    isDownloaded: row.is_downloaded === 1,
    inCloud: row.in_cloud === 1,
  };
}

/** All songs, newest first. */
export async function getAllSongs(database: SQLiteDatabase): Promise<Song[]> {
  const rows = await database.getAllAsync<SongRow>(
    'SELECT * FROM songs ORDER BY added_at DESC, rowid DESC',
  );
  return rows.map(toSong);
}

export async function getSong(database: SQLiteDatabase, id: string): Promise<Song | null> {
  const row = await database.getFirstAsync<SongRow>('SELECT * FROM songs WHERE id = ?', id);
  return row ? toSong(row) : null;
}

/** Whether a file with this name and size was imported before. */
export async function hasSongWithNameAndSize(
  database: SQLiteDatabase,
  originalName: string,
  fileSize: number,
): Promise<boolean> {
  const row = await database.getFirstAsync<{ found: number }>(
    'SELECT 1 AS found FROM songs WHERE original_name = ? AND file_size = ? LIMIT 1',
    originalName,
    fileSize,
  );
  return row !== null;
}

export async function insertSong(database: SQLiteDatabase, song: Song): Promise<void> {
  await database.runAsync(
    `INSERT INTO songs (id, title, artist, album_tag, duration_sec, file_path, cover_path,
       original_name, file_size, is_favorite, color, added_at, updated_at, is_downloaded, in_cloud)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    song.id,
    song.title,
    song.artist,
    song.albumTag,
    song.durationSec,
    song.filePath,
    song.coverPath,
    song.originalName,
    song.fileSize,
    song.isFavorite ? 1 : 0,
    song.color,
    song.addedAt,
    song.updatedAt,
    song.isDownloaded ? 1 : 0,
    song.inCloud ? 1 : 0,
  );
}

export async function setSongFavorite(
  database: SQLiteDatabase,
  id: string,
  isFavorite: boolean,
  updatedAt: number,
): Promise<void> {
  await database.runAsync(
    'UPDATE songs SET is_favorite = ?, updated_at = ? WHERE id = ?',
    isFavorite ? 1 : 0,
    updatedAt,
    id,
  );
}

/** Gives a song other names. "No lyrics found" was true for the old ones only, so it is forgotten. */
export async function setSongNames(
  database: SQLiteDatabase,
  id: string,
  { title, artist }: SongNames,
  updatedAt: number,
): Promise<void> {
  await database.runAsync(
    'UPDATE songs SET title = ?, artist = ?, updated_at = ? WHERE id = ?',
    title,
    artist,
    updatedAt,
    id,
  );
  await database.runAsync("DELETE FROM lyrics WHERE song_id = ? AND source = 'none'", id);
}

/** Gives a song a picture that the user chose. */
export async function changeSongCover(
  database: SQLiteDatabase,
  id: string,
  { coverPath, color }: ChosenCover,
  updatedAt: number,
): Promise<void> {
  await database.runAsync(
    'UPDATE songs SET cover_path = ?, color = ?, updated_at = ? WHERE id = ?',
    coverPath,
    color,
    updatedAt,
    id,
  );
}

/**
 * Takes over the details of a song that was changed on another phone, unless it changed here too.
 * Another cover still has to be fetched, so until then the song has none. Returns the path of the
 * cover that is no longer needed, if any.
 */
export async function applySongDetails(
  database: SQLiteDatabase,
  song: Omit<Song, 'isDownloaded' | 'inCloud'>,
): Promise<string | null> {
  const here = await getSong(database, song.id);
  if (!here) {
    return null;
  }
  const keepsCover = song.coverPath === null || song.coverPath === here.coverPath;
  const { changes } = await database.runAsync(
    `UPDATE songs SET title = ?, artist = ?, album_tag = ?, is_favorite = ?, updated_at = ?,
       duration_sec = COALESCE(duration_sec, ?), cover_path = ?, color = ?
     WHERE id = ? AND updated_at < ?`,
    song.title,
    song.artist,
    song.albumTag,
    song.isFavorite ? 1 : 0,
    song.updatedAt,
    song.durationSec,
    keepsCover ? here.coverPath : null,
    keepsCover ? (here.color ?? song.color) : song.color,
    song.id,
    song.updatedAt,
  );
  return changes > 0 && !keepsCover ? here.coverPath : null;
}

/** Puts a song in the place of another one, which hands over its lyrics and albums. */
export async function replaceSong(
  database: SQLiteDatabase,
  oldId: string,
  song: Song,
): Promise<void> {
  await inTransaction(database, async () => {
    await insertSong(database, song);
    await database.runAsync('UPDATE lyrics SET song_id = ? WHERE song_id = ?', song.id, oldId);
    await replaceSongInAlbums(database, oldId, song.id);
    await deleteSong(database, oldId);
  });
}

export async function setSongInCloud(
  database: SQLiteDatabase,
  id: string,
  inCloud: boolean,
): Promise<void> {
  await database.runAsync('UPDATE songs SET in_cloud = ? WHERE id = ?', inCloud ? 1 : 0, id);
}

export async function setSongDownloaded(database: SQLiteDatabase, id: string): Promise<void> {
  await database.runAsync('UPDATE songs SET is_downloaded = 1 WHERE id = ?', id);
}

/**
 * Lists a song as online only, so its file may be deleted. Returns false and changes nothing when
 * this phone has the only copy.
 */
export async function releaseSongDownload(database: SQLiteDatabase, id: string): Promise<boolean> {
  const { changes } = await database.runAsync(
    'UPDATE songs SET is_downloaded = 0 WHERE id = ? AND in_cloud = 1',
    id,
  );
  return changes > 0;
}

/** Notes a cover that was fetched. False when the song is gone or got another one meanwhile. */
export async function setFetchedSongCover(
  database: SQLiteDatabase,
  id: string,
  coverPath: string,
): Promise<boolean> {
  const { changes } = await database.runAsync(
    'UPDATE songs SET cover_path = ? WHERE id = ? AND cover_path IS NULL',
    coverPath,
    id,
  );
  return changes > 0;
}

/**
 * Removes a song from the list, together with its lyrics. Files are left alone, and so are the
 * albums it is in: the song may come back from the online library.
 */
export async function deleteSong(database: SQLiteDatabase, id: string): Promise<void> {
  await database.runAsync('DELETE FROM songs WHERE id = ?', id);
}

/** Removes songs that never come back, from the list and from the albums. Files are left alone. */
export async function deleteSongsForGood(
  database: SQLiteDatabase,
  ids: ReadonlySet<string>,
): Promise<void> {
  for (const id of ids) {
    await deleteSong(database, id);
  }
  await removeSongsFromAlbums(database, (id) => ids.has(id));
}

/** Forgets which songs are online, before this phone's library goes to another account. */
export async function markAllSongsOffline(database: SQLiteDatabase): Promise<void> {
  await database.runAsync('UPDATE songs SET in_cloud = 0');
}

/** Saves the background colors of several songs at once. */
export async function setSongColors(
  database: SQLiteDatabase,
  colors: ReadonlyMap<string, string>,
): Promise<void> {
  for (const [id, color] of colors) {
    await database.runAsync('UPDATE songs SET color = ? WHERE id = ?', color, id);
  }
}

export async function updateSongDuration(
  database: SQLiteDatabase,
  id: string,
  durationSec: number,
): Promise<void> {
  await database.runAsync('UPDATE songs SET duration_sec = ? WHERE id = ?', durationSec, id);
}
