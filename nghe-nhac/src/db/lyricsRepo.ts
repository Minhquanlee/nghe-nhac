import type { SQLiteDatabase } from 'expo-sqlite';

/** Where a song's lyrics came from; 'none' records that a search found nothing. */
export type LyricsSource = 'lrclib' | 'manual' | 'none';

export interface StoredLyrics {
  songId: string;
  plainText: string;
  /** LRC text with timestamps, or null when only plain lyrics exist. */
  lrc: string | null;
  source: LyricsSource;
  updatedAt: number;
}

interface LyricsRow {
  song_id: string;
  plain_text: string;
  lrc: string | null;
  source: string;
  updated_at: number;
}

function toSource(value: string): LyricsSource {
  return value === 'lrclib' || value === 'none' ? value : 'manual';
}

export async function getLyrics(
  database: SQLiteDatabase,
  songId: string,
): Promise<StoredLyrics | null> {
  const row = await database.getFirstAsync<LyricsRow>(
    'SELECT song_id, plain_text, lrc, source, updated_at FROM lyrics WHERE song_id = ?',
    songId,
  );
  if (!row) {
    return null;
  }
  return {
    songId: row.song_id,
    plainText: row.plain_text,
    lrc: row.lrc,
    source: toSource(row.source),
    updatedAt: row.updated_at,
  };
}

/** Source and age of every song's lyrics, without the text. */
export async function getLyricsVersions(
  database: SQLiteDatabase,
): Promise<Pick<StoredLyrics, 'songId' | 'source' | 'updatedAt'>[]> {
  const rows = await database.getAllAsync<Pick<LyricsRow, 'song_id' | 'source' | 'updated_at'>>(
    'SELECT song_id, source, updated_at FROM lyrics',
  );
  return rows.map((row) => ({
    songId: row.song_id,
    source: toSource(row.source),
    updatedAt: row.updated_at,
  }));
}

/** Saves the lyrics of a song. Does nothing when the song was deleted in the meantime. */
export async function saveLyrics(database: SQLiteDatabase, lyrics: StoredLyrics): Promise<void> {
  await database.runAsync(
    `INSERT OR REPLACE INTO lyrics (song_id, plain_text, lrc, offset_ms, source, updated_at)
     SELECT id, ?, ?, 0, ?, ? FROM songs WHERE id = ?`,
    lyrics.plainText,
    lyrics.lrc,
    lyrics.source,
    lyrics.updatedAt,
    lyrics.songId,
  );
}
