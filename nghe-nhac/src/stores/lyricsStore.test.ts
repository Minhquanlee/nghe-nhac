import type { SQLiteDatabase } from 'expo-sqlite';

import { makeSong } from '@/db/__fixtures__/makeSong';
import { createMemoryDatabase } from '@/db/__fixtures__/memoryDatabase';
import { getLyrics, saveLyrics } from '@/db/lyricsRepo';
import { migrate } from '@/db/migrate';
import { insertSong } from '@/db/songsRepo';
import { searchLrclib } from '@/lyrics/lrclib';
import type { LyricsCandidate } from '@/lyrics/match';

import { loadLyrics, saveLyricsFor, searchAgainAfterRename, useLyricsStore } from './lyricsStore';

let mockDatabase: SQLiteDatabase;
jest.mock('@/db/database', () => ({ getDatabase: async () => mockDatabase }));
jest.mock('@/library/importer', () => ({}));
jest.mock('@/lyrics/lrclib', () => ({ searchLrclib: jest.fn() }));

const song = makeSong('a', { title: 'Lạc Trôi', artist: 'Sơn Tùng M-TP', durationSec: 233 });
const FOUND: LyricsCandidate = {
  id: 1,
  trackName: 'Lạc Trôi',
  artistName: 'Sơn Tùng M-TP',
  albumName: '',
  duration: 233,
  instrumental: false,
  plainLyrics: 'Người theo hương hoa mây mù giăng lối',
  syncedLyrics: '[00:12.00]Người theo hương hoa mây mù giăng lối',
};

const shown = () => useLyricsStore.getState().bySong[song.id];

beforeEach(async () => {
  mockDatabase = createMemoryDatabase();
  await migrate(mockDatabase);
  await insertSong(mockDatabase, song);
  useLyricsStore.setState({ bySong: {} });
  jest.mocked(searchLrclib).mockReset();
});

it('finds lyrics once and keeps them', async () => {
  jest.mocked(searchLrclib).mockResolvedValue([FOUND]);
  await loadLyrics(song);
  expect(shown()).toMatchObject({ status: 'synced', lines: [{ text: FOUND.plainLyrics }] });

  useLyricsStore.setState({ bySong: {} }); // the app was started again
  jest.mocked(searchLrclib).mockClear();
  await loadLyrics(song);
  expect(shown()).toMatchObject({ status: 'synced' });
  expect(searchLrclib).not.toHaveBeenCalled();
});

it('searches under a new name only when the old one led to nothing', async () => {
  const messy = { ...song, title: 'Bài 01', artist: null };
  jest.mocked(searchLrclib).mockResolvedValue([]);
  await loadLyrics(messy);
  expect(shown()).toEqual({ status: 'none' });

  jest.mocked(searchLrclib).mockResolvedValue([FOUND]);
  await searchAgainAfterRename(song);
  expect(shown()).toMatchObject({ status: 'synced' });

  jest.mocked(searchLrclib).mockClear();
  await searchAgainAfterRename({ ...song, title: 'Lạc Trôi (bản hay nhất)' });
  expect(searchLrclib).not.toHaveBeenCalled();
});

it('waits for a search under the old name before searching again', async () => {
  const answers: ((found: LyricsCandidate[]) => void)[] = [];
  jest.mocked(searchLrclib).mockImplementation(() => new Promise((resolve) => answers.push(resolve)));
  const nextQuestion = () => new Promise((resolve) => setTimeout(resolve, 5));

  void loadLyrics({ ...song, title: 'Bài 01', artist: null });
  await nextQuestion();
  const again = searchAgainAfterRename(song);
  answers[0]([]);
  await nextQuestion();
  answers[1]([FOUND]);
  await again;
  expect(shown()).toMatchObject({ status: 'synced' });
});

it('never replaces lyrics that arrived while it was still searching', async () => {
  let answer: (found: LyricsCandidate[]) => void = () => {};
  jest.mocked(searchLrclib).mockImplementation(() => new Promise((resolve) => (answer = resolve)));
  const searchUnderWay = () => new Promise((resolve) => setTimeout(resolve, 5));

  // The user pasted their own lyrics.
  let search = loadLyrics(song);
  await searchUnderWay();
  await saveLyricsFor(song, { lrc: null, plainText: 'Lời của tôi', source: 'manual' });
  answer([FOUND]);
  await search;
  expect(shown()).toEqual({ status: 'plain', text: 'Lời của tôi' });

  // A sync brought them from another phone.
  search = loadLyrics(song, { force: true });
  await searchUnderWay();
  await saveLyrics(mockDatabase, {
    songId: song.id,
    lrc: null,
    plainText: 'Lời từ máy khác',
    source: 'manual',
    updatedAt: 5,
  });
  answer([FOUND]);
  await search;
  expect(shown()).toEqual({ status: 'plain', text: 'Lời từ máy khác' });
  await expect(getLyrics(mockDatabase, song.id)).resolves.toMatchObject({ source: 'manual' });
});

it('saves lyrics as newer than those before, even from a phone whose clock runs ahead', async () => {
  const ahead = Date.now() + 60_000;
  const lyrics = { lrc: null, plainText: 'Lời từ máy khác', source: 'manual' } as const;
  await saveLyrics(mockDatabase, { songId: song.id, ...lyrics, updatedAt: ahead });
  await saveLyricsFor(song, { ...lyrics, plainText: 'Lời đã sửa' });
  await expect(getLyrics(mockDatabase, song.id)).resolves.toMatchObject({
    plainText: 'Lời đã sửa',
    updatedAt: ahead + 1,
  });
});
