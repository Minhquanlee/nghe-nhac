// The online library of one account, in the Supabase project described by supabase/schema.sql.
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Album } from '@/db/albumsRepo';
import type { LyricsSource } from '@/db/lyricsRepo';

import type { CloudApi, CloudLyrics, CloudSong } from './cloudApi';
import { downloadLibraryFile, uploadLibraryFile } from './fileTransfer';
import { cloudError } from './messages';

const BUCKET = 'library';
/** The server sends at most this many rows at a time. */
const PAGE_SIZE = 1000;
/** Song ids are part of the address, which must not get too long. */
const IDS_PER_REQUEST = 50;
/** Files never change once uploaded, so they may be cached for a year. */
const CACHE_CONTROL = 'max-age=31536000';

const CONTENT_TYPES: Record<string, string> = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  jpg: 'image/jpeg',
  png: 'image/png',
};

interface SongRecord {
  id: string;
  title: string;
  artist: string | null;
  album_tag: string | null;
  duration_sec: number | null;
  file_path: string;
  cover_path: string | null;
  original_name: string;
  file_size: number;
  is_favorite: boolean;
  color: string | null;
  added_at: number;
  updated_at: number;
}

interface AlbumRecord {
  id: string;
  name: string;
  cover_path: string | null;
  color: string | null;
  song_ids: string[];
  created_at: number;
  updated_at: number;
}

interface LyricsRecord {
  song_id: string;
  plain_text: string;
  lrc: string | null;
  source: LyricsSource;
  updated_at: number;
}

interface CloudOptions {
  client: SupabaseClient;
  /** Address and public key of the project. */
  url: string;
  key: string;
  userId: string;
  /** Stops everything that is under way. */
  signal?: AbortSignal;
}

export interface SupabaseCloud extends CloudApi {
  /** Links for streaming, by path. Files that are not online are left out. */
  signPaths: (paths: string[], lifetimeSec: number) => Promise<Map<string, string>>;
}

export function createSupabaseCloud(options: CloudOptions): SupabaseCloud {
  const { client, url, key, userId, signal = new AbortController().signal } = options;
  const folder = `${userId}/`;
  const fileUrl = (path: string) => `${url}/storage/v1/object/${BUCKET}/${folder}${path}`;

  async function signedInHeaders(): Promise<Record<string, string>> {
    const { data, error } = await client.auth.getSession();
    if (error || !data.session) {
      throw cloudError(error ?? { name: 'AuthSessionMissingError' });
    }
    return { apikey: key, Authorization: `Bearer ${data.session.access_token}` };
  }

  type Table = 'songs' | 'albums' | 'deletions';

  const list = <T>(table: Table, columns = '*') =>
    readAll<T>((from, to) =>
      client.from(table).select(columns).order('id').range(from, to).abortSignal(signal),
    );

  async function save(table: Table, records: object[]): Promise<void> {
    const rows = records.map((record) => ({ user_id: userId, ...record }));
    readResult(
      await client.from(table).upsert(rows, { onConflict: 'user_id,id' }).abortSignal(signal),
    );
  }

  async function remove(table: Table, id: string): Promise<void> {
    readResult(
      await client.from(table).delete().eq('user_id', userId).eq('id', id).abortSignal(signal),
    );
  }

  return {
    listSongs: async () => (await list<SongRecord>('songs')).map(toSong),
    saveSong: (song) => save('songs', [fromSong(song)]),
    deleteSong: (id) => remove('songs', id),

    listAlbums: async () => (await list<AlbumRecord>('albums')).map(toAlbum),
    saveAlbum: (album) => save('albums', [fromAlbum(album)]),
    deleteAlbum: (id) => remove('albums', id),

    listDeletions: async () =>
      (await list<{ id: string }>('deletions', 'id')).map((record) => record.id),
    saveDeletions: (deletions) =>
      save(
        'deletions',
        deletions.map(({ id, deletedAt }) => ({ id, deleted_at: deletedAt })),
      ),

    listLyricsVersions: async () => {
      const records = await readAll<Pick<LyricsRecord, 'song_id' | 'source' | 'updated_at'>>(
        (from, to) =>
          client
            .from('lyrics')
            .select('song_id, source, updated_at')
            .order('song_id')
            .range(from, to)
            .abortSignal(signal),
      );
      return records.map((record) => ({
        songId: record.song_id,
        source: record.source,
        updatedAt: record.updated_at,
      }));
    },

    getLyrics: async (songIds) => {
      const found: CloudLyrics[] = [];
      for (let start = 0; start < songIds.length; start += IDS_PER_REQUEST) {
        const records = readResult<LyricsRecord[]>(
          await client
            .from('lyrics')
            .select('song_id, plain_text, lrc, source, updated_at')
            .in('song_id', songIds.slice(start, start + IDS_PER_REQUEST))
            .abortSignal(signal),
        );
        found.push(...(records ?? []).map(toLyrics));
      }
      return found;
    },

    saveLyrics: async (lyrics) => {
      const record = { user_id: userId, ...fromLyrics(lyrics) };
      readResult(
        await client
          .from('lyrics')
          .upsert(record, { onConflict: 'user_id,song_id' })
          .abortSignal(signal),
      );
    },

    uploadFile: async (path, onProgress) => {
      const headers = {
        ...(await signedInHeaders()),
        'content-type': CONTENT_TYPES[path.split('.').at(-1) ?? ''] ?? 'application/octet-stream',
        'cache-control': CACHE_CONTROL,
        'x-upsert': 'true',
      };
      await uploadLibraryFile(path, fileUrl(path), { headers, signal, onProgress });
    },

    downloadFile: async (path, onProgress) => {
      const headers = await signedInHeaders();
      await downloadLibraryFile(path, fileUrl(path), { headers, signal, onProgress });
    },

    removeFiles: async (paths) => {
      const { error } = await client.storage.from(BUCKET).remove(paths.map((path) => folder + path));
      if (error) {
        throw cloudError(error);
      }
    },

    signPaths: async (paths, lifetimeSec) => {
      const { data, error } = await client.storage.from(BUCKET).createSignedUrls(
        paths.map((path) => folder + path),
        lifetimeSec,
      );
      if (error) {
        throw cloudError(error);
      }
      return new Map(
        data.flatMap(({ path, signedUrl }) =>
          path && signedUrl ? [[path.slice(folder.length), signedUrl] as const] : [],
        ),
      );
    },
  };
}

interface QueryResult {
  data: unknown;
  error: { code?: string; message: string } | null;
  status: number;
}

function readResult<T>({ data, error, status }: QueryResult): T | null {
  if (error) {
    throw cloudError({ code: error.code, message: error.message, status });
  }
  return data as T | null;
}

async function readAll<T>(
  readPage: (from: number, to: number) => PromiseLike<QueryResult>,
): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const page = readResult<T[]>(await readPage(rows.length, rows.length + PAGE_SIZE - 1)) ?? [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) {
      return rows;
    }
  }
}

function toSong(record: SongRecord): CloudSong {
  return {
    id: record.id,
    title: record.title,
    artist: record.artist,
    albumTag: record.album_tag,
    durationSec: record.duration_sec,
    filePath: record.file_path,
    coverPath: record.cover_path,
    originalName: record.original_name,
    fileSize: record.file_size,
    isFavorite: record.is_favorite,
    color: record.color,
    addedAt: record.added_at,
    updatedAt: record.updated_at,
  };
}

function fromSong(song: CloudSong): SongRecord {
  return {
    id: song.id,
    title: song.title,
    artist: song.artist,
    album_tag: song.albumTag,
    duration_sec: song.durationSec,
    file_path: song.filePath,
    cover_path: song.coverPath,
    original_name: song.originalName,
    file_size: song.fileSize,
    is_favorite: song.isFavorite,
    color: song.color,
    added_at: song.addedAt,
    updated_at: song.updatedAt,
  };
}

function toAlbum(record: AlbumRecord): Album {
  return {
    id: record.id,
    name: record.name,
    coverPath: record.cover_path,
    color: record.color,
    songIds: record.song_ids,
    createdAt: record.created_at,
    updatedAt: record.updated_at,
  };
}

function fromAlbum(album: Album): AlbumRecord {
  return {
    id: album.id,
    name: album.name,
    cover_path: album.coverPath,
    color: album.color,
    song_ids: album.songIds,
    created_at: album.createdAt,
    updated_at: album.updatedAt,
  };
}

function toLyrics(record: LyricsRecord): CloudLyrics {
  return {
    songId: record.song_id,
    plainText: record.plain_text,
    lrc: record.lrc,
    source: record.source,
    updatedAt: record.updated_at,
  };
}

function fromLyrics(lyrics: CloudLyrics): LyricsRecord {
  return {
    song_id: lyrics.songId,
    plain_text: lyrics.plainText,
    lrc: lyrics.lrc,
    source: lyrics.source,
    updated_at: lyrics.updatedAt,
  };
}
