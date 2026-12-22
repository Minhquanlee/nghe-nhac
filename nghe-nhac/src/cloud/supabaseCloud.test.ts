import { createClient } from '@supabase/supabase-js';

import type { CloudSong } from './cloudApi';
import { downloadLibraryFile, uploadLibraryFile } from './fileTransfer';
import { createSupabaseCloud } from './supabaseCloud';

jest.mock('./fileTransfer', () => ({
  uploadLibraryFile: jest.fn(async () => undefined),
  downloadLibraryFile: jest.fn(async () => undefined),
}));

const URL_BASE = 'https://abc.supabase.co';
const KEY = 'sb_publishable_test';
const USER = '11111111-1111-4111-8111-111111111111';

interface Call {
  method: string;
  url: URL;
  headers: Headers;
  body: unknown;
}

/** The real Supabase client, talking to a function instead of the internet. */
function setUp(answer: (call: Call) => { status?: number; body: unknown }) {
  const calls: Call[] = [];
  const fakeFetch = async (input: unknown, init: RequestInit = {}) => {
    const call: Call = {
      method: init.method ?? 'GET',
      url: new URL(String(input)),
      headers: new Headers(init.headers),
      body: init.body ? JSON.parse(String(init.body)) : null,
    };
    calls.push(call);
    const { status = 200, body } = answer(call);
    return new Response(body === null ? null : JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  };
  const session = {
    access_token: 'user-token',
    refresh_token: 'r',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: { id: USER },
  };
  const stored = new Map([['session', JSON.stringify(session)]]);
  const client = createClient(URL_BASE, KEY, {
    auth: {
      storageKey: 'session',
      storage: {
        getItem: (key) => stored.get(key) ?? null,
        setItem: (key, value) => void stored.set(key, value),
        removeItem: (key) => void stored.delete(key),
      },
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: { fetch: fakeFetch as typeof fetch },
  });
  const cloud = createSupabaseCloud({ client, url: URL_BASE, key: KEY, userId: USER });
  return { cloud, calls, stored };
}

const song: CloudSong = {
  id: 'a',
  title: 'Bài A',
  artist: null,
  albumTag: 'Tập 1',
  durationSec: 200.5,
  filePath: 'music/a.mp3',
  coverPath: 'covers/a.jpg',
  originalName: 'a.mp3',
  fileSize: 5,
  isFavorite: true,
  color: '#123456',
  addedAt: 10,
  updatedAt: 20,
};
const record = {
  id: 'a',
  title: 'Bài A',
  artist: null,
  album_tag: 'Tập 1',
  duration_sec: 200.5,
  file_path: 'music/a.mp3',
  cover_path: 'covers/a.jpg',
  original_name: 'a.mp3',
  file_size: 5,
  is_favorite: true,
  color: '#123456',
  added_at: 10,
  updated_at: 20,
};

describe('createSupabaseCloud', () => {
  it('reads every song, page by page, as the signed-in user', async () => {
    const { cloud, calls } = setUp(({ url }) => {
      const from = Number(url.searchParams.get('offset'));
      const count = from === 0 ? 1000 : 1;
      return { body: Array.from({ length: count }, (_, i) => ({ ...record, id: `s${from + i}` })) };
    });
    const songs = await cloud.listSongs();
    expect(songs).toHaveLength(1001);
    expect(songs[1000]).toEqual({ ...song, id: 's1000' });
    expect(calls).toHaveLength(2);
    expect(calls[0].url.pathname).toBe('/rest/v1/songs');
    expect(calls[0].headers.get('authorization')).toBe('Bearer user-token');
    expect(calls[0].headers.get('apikey')).toBe(KEY);
  });

  it('saves a song under the account, replacing an older version', async () => {
    const { cloud, calls } = setUp(() => ({ status: 201, body: null }));
    await cloud.saveSong(song);
    expect(calls[0].method).toBe('POST');
    expect(calls[0].body).toEqual([{ user_id: USER, ...record }]);
    expect(calls[0].url.searchParams.get('on_conflict')).toBe('user_id,id');
    expect(calls[0].headers.get('prefer')).toContain('resolution=merge-duplicates');
  });

  it('reads and saves albums', async () => {
    const album = {
      id: 'x',
      name: 'Đi đường',
      coverPath: 'covers/x.jpg',
      color: '#123456',
      songIds: ['b', 'a'],
      createdAt: 1,
      updatedAt: 2,
    };
    const albumRecord = {
      id: 'x',
      name: 'Đi đường',
      cover_path: 'covers/x.jpg',
      color: '#123456',
      song_ids: ['b', 'a'],
      created_at: 1,
      updated_at: 2,
    };
    const { cloud, calls } = setUp(({ method }) =>
      method === 'POST' ? { status: 201, body: null } : { body: [{ user_id: USER, ...albumRecord }] },
    );
    expect(await cloud.listAlbums()).toEqual([album]);
    await cloud.saveAlbum(album);
    expect(calls[1].url.pathname).toBe('/rest/v1/albums');
    expect(calls[1].body).toEqual([{ user_id: USER, ...albumRecord }]);
  });

  it('notes deletions, and deletes rows of this account and their files', async () => {
    const { cloud, calls } = setUp(({ method, url }) => {
      if (url.pathname.startsWith('/storage/')) return { body: [] };
      return method === 'GET' ? { body: [{ id: 'a' }, { id: 'x' }] } : { status: 204, body: null };
    });
    await cloud.saveDeletions([
      { id: 'a', deletedAt: 5 },
      { id: 'x', deletedAt: 6 },
    ]);
    expect(calls[0].url.pathname).toBe('/rest/v1/deletions');
    expect(calls[0].body).toEqual([
      { user_id: USER, id: 'a', deleted_at: 5 },
      { user_id: USER, id: 'x', deleted_at: 6 },
    ]);
    expect(await cloud.listDeletions()).toEqual(['a', 'x']);

    await cloud.deleteSong('a');
    await cloud.deleteAlbum('x');
    expect(calls.slice(2).map(({ method, url }) => [method, url.pathname, url.searchParams.get('id')])).toEqual([
      ['DELETE', '/rest/v1/songs', 'eq.a'],
      ['DELETE', '/rest/v1/albums', 'eq.x'],
    ]);
    expect(calls[2].url.searchParams.get('user_id')).toBe(`eq.${USER}`);

    await cloud.removeFiles(['music/a.mp3', 'covers/a.jpg']);
    expect(calls[4].method).toBe('DELETE');
    expect(calls[4].url.pathname).toBe('/storage/v1/object/library');
    expect(calls[4].body).toEqual({ prefixes: [`${USER}/music/a.mp3`, `${USER}/covers/a.jpg`] });
  });

  it('reads and saves lyrics, a limited number of songs per request', async () => {
    const lyricsRecord = { song_id: 'a', plain_text: 'lời', lrc: null, source: 'manual', updated_at: 3 };
    const lyrics = { songId: 'a', plainText: 'lời', lrc: null, source: 'manual', updatedAt: 3 } as const;
    const { cloud, calls } = setUp(({ method }) =>
      method === 'POST' ? { status: 201, body: null } : { body: [lyricsRecord] },
    );
    expect(await cloud.getLyrics(Array.from({ length: 60 }, (_, i) => `s${i}`))).toEqual([lyrics, lyrics]);
    expect(calls).toHaveLength(2);
    await cloud.saveLyrics(lyrics);
    expect(calls[2].body).toEqual({ user_id: USER, ...lyricsRecord });
    expect(await cloud.listLyricsVersions()).toEqual([{ songId: 'a', source: 'manual', updatedAt: 3 }]);
  });

  it('keeps files in the folder of the account', async () => {
    const { cloud } = setUp(() => ({ body: null }));
    await cloud.uploadFile('music/a.m4a');
    const [path, url, options] = jest.mocked(uploadLibraryFile).mock.calls[0];
    expect(path).toBe('music/a.m4a');
    expect(url).toBe(`${URL_BASE}/storage/v1/object/library/${USER}/music/a.m4a`);
    expect(options.headers).toMatchObject({
      apikey: KEY,
      Authorization: 'Bearer user-token',
      'content-type': 'audio/mp4',
      'x-upsert': 'true',
    });
    await cloud.downloadFile('covers/a.jpg');
    expect(jest.mocked(downloadLibraryFile).mock.calls[0][1]).toBe(
      `${URL_BASE}/storage/v1/object/library/${USER}/covers/a.jpg`,
    );
  });

  it('gives links for streaming and leaves out missing files', async () => {
    const { cloud, calls } = setUp(({ body }) => ({
      body: (body as { paths: string[] }).paths.map((path) =>
        path.endsWith('gone.mp3')
          ? { path, error: 'Either the object does not exist or you do not have access to it', signedURL: null }
          : { path, error: null, signedURL: `/object/sign/library/${path}?token=t` },
      ),
    }));
    const links = await cloud.signPaths(['music/a.mp3', 'music/gone.mp3'], 60);
    expect(links).toEqual(
      new Map([['music/a.mp3', `${URL_BASE}/storage/v1/object/sign/library/${USER}/music/a.mp3?token=t`]]),
    );
    expect(calls[0].body).toEqual({
      expiresIn: 60,
      paths: [`${USER}/music/a.mp3`, `${USER}/music/gone.mp3`],
    });
  });

  it('explains errors, and says so when nobody is signed in', async () => {
    const missing = setUp(() => ({ status: 404, body: { code: 'PGRST205', message: 'no table' } }));
    await expect(missing.cloud.listSongs()).rejects.toThrow('schema.sql');

    const signedOut = setUp(() => ({ body: [] }));
    signedOut.stored.clear();
    await expect(signedOut.cloud.uploadFile('music/a.mp3')).rejects.toMatchObject({ kind: 'signedOut' });
  });
});
