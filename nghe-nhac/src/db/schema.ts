/**
 * Version 5: albums, and what was deleted here while the online library still has it. The album
 * tables of version 1 were never used.
 */
export const MIGRATION_V5 = `
DROP TABLE album_songs;
DROP TABLE albums;

CREATE TABLE albums (
  id          TEXT PRIMARY KEY NOT NULL,
  name        TEXT NOT NULL,
  cover_path  TEXT,
  color       TEXT,
  song_ids    TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);

CREATE TABLE deletions (
  id          TEXT PRIMARY KEY NOT NULL,
  deleted_at  INTEGER NOT NULL
);
`;

/**
 * Version 4: songs can also live in the user's online library (src/cloud/). A song that is not
 * downloaded has no music file on this phone and plays from there.
 */
export const MIGRATION_V4 = `
ALTER TABLE songs ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE songs ADD COLUMN is_downloaded INTEGER NOT NULL DEFAULT 1;
ALTER TABLE songs ADD COLUMN in_cloud INTEGER NOT NULL DEFAULT 0;
UPDATE songs SET updated_at = added_at;

CREATE TABLE settings (
  key    TEXT PRIMARY KEY NOT NULL,
  value  TEXT NOT NULL
);
`;

/** Version 3: each song's background color, read from its cover (hex, NULL until known). */
export const MIGRATION_V3 = `ALTER TABLE songs ADD COLUMN color TEXT;`;

/** Version 2: remembers where lyrics came from ('lrclib', 'manual', or 'none' when nothing was found). */
export const MIGRATION_V2 = `ALTER TABLE lyrics ADD COLUMN source TEXT NOT NULL DEFAULT 'manual';`;

/** Version 1 of the database: songs, albums and lyrics. */
export const SCHEMA_V1 = `
CREATE TABLE songs (
  id            TEXT PRIMARY KEY NOT NULL,
  title         TEXT NOT NULL,
  artist        TEXT,
  album_tag     TEXT,
  duration_sec  REAL,
  file_path     TEXT NOT NULL,
  cover_path    TEXT,
  original_name TEXT NOT NULL,
  file_size     INTEGER NOT NULL,
  is_favorite   INTEGER NOT NULL DEFAULT 0,
  added_at      INTEGER NOT NULL
);
CREATE INDEX songs_name_size ON songs (original_name, file_size);

CREATE TABLE albums (
  id          TEXT PRIMARY KEY NOT NULL,
  name        TEXT NOT NULL,
  name_key    TEXT NOT NULL UNIQUE,
  cover_path  TEXT,
  created_at  INTEGER NOT NULL
);

CREATE TABLE album_songs (
  album_id  TEXT NOT NULL REFERENCES albums (id) ON DELETE CASCADE,
  song_id   TEXT NOT NULL REFERENCES songs (id) ON DELETE CASCADE,
  position  INTEGER NOT NULL,
  PRIMARY KEY (album_id, song_id)
);
CREATE INDEX album_songs_song ON album_songs (song_id);

CREATE TABLE lyrics (
  song_id     TEXT PRIMARY KEY NOT NULL REFERENCES songs (id) ON DELETE CASCADE,
  plain_text  TEXT NOT NULL,
  lrc         TEXT,
  offset_ms   INTEGER NOT NULL DEFAULT 0,
  updated_at  INTEGER NOT NULL
);
`;
