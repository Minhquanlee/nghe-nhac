// Lyrics for each song: looked up once on LRCLIB, then kept in the database.
import { create } from 'zustand';

import { noteChange, timeOfChange } from '@/cloud/changes';
import { getDatabase } from '@/db/database';
import { getLyrics, saveLyrics, type LyricsSource, type StoredLyrics } from '@/db/lyricsRepo';
import type { Song } from '@/db/songsRepo';
import { parseLrc, type LyricLine } from '@/lyrics/lrc';
import { searchLrclib } from '@/lyrics/lrclib';
import { buildSearchQueries, pickBestLyrics, type LyricsCandidate } from '@/lyrics/match';

import { findSong } from './libraryStore';
import { selectCurrentSongId, usePlayerStore } from './playerStore';

export type LyricsState =
  | { status: 'loading' }
  | { status: 'synced'; lines: LyricLine[] }
  | { status: 'plain'; text: string }
  | { status: 'none' }
  | { status: 'error'; message: string };

interface LyricsStoreState {
  bySong: Record<string, LyricsState>;
}

export const useLyricsStore = create<LyricsStoreState>()(() => ({ bySong: {} }));

/** A song with no lyrics found is searched again after this long. */
const RETRY_NOT_FOUND_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

const inFlight = new Map<string, Promise<void>>();

function setLyricsState(songId: string, state: LyricsState): void {
  useLyricsStore.setState((previous) => ({ bySong: { ...previous.bySong, [songId]: state } }));
}

function toState(stored: StoredLyrics): LyricsState {
  if (stored.source !== 'none' && stored.lrc) {
    const { lines } = parseLrc(stored.lrc);
    if (lines.length > 0) {
      return { status: 'synced', lines };
    }
  }
  if (stored.source !== 'none' && stored.plainText.trim()) {
    return { status: 'plain', text: stored.plainText.trim() };
  }
  return { status: 'none' };
}

/**
 * Makes sure the lyrics state of a song is known: from the database, or by searching LRCLIB.
 * With `force`, searches again even if the song was already looked up.
 */
export function loadLyrics(song: Song, options: { force?: boolean } = {}): Promise<void> {
  const running = inFlight.get(song.id);
  if (running) {
    return running;
  }
  const known = useLyricsStore.getState().bySong[song.id];
  if (!options.force && known && known.status !== 'error') {
    return Promise.resolve();
  }
  const task = lookUp(song, options.force ?? false).finally(() => inFlight.delete(song.id));
  inFlight.set(song.id, task);
  return task;
}

async function lookUp(song: Song, force: boolean): Promise<void> {
  setLyricsState(song.id, { status: 'loading' });
  try {
    const database = await getDatabase();
    const stored = await getLyrics(database, song.id);
    const isRecentMiss =
      stored?.source === 'none' && Date.now() - stored.updatedAt < RETRY_NOT_FOUND_AFTER_MS;
    if (stored && !force && (stored.source !== 'none' || isRecentMiss)) {
      setLyricsState(song.id, toState(stored));
      return;
    }

    let best: LyricsCandidate | null = null;
    for (const query of buildSearchQueries(song)) {
      best = pickBestLyrics(await searchLrclib(query), song);
      if (best) {
        break;
      }
    }
    // Lyrics saved during the search, by the user or by a sync, are the better ones.
    const latest = await getLyrics(database, song.id);
    if (latest && latest.updatedAt !== stored?.updatedAt) {
      setLyricsState(song.id, toState(latest));
      return;
    }
    const record: StoredLyrics = best
      ? {
          songId: song.id,
          plainText: best.plainLyrics ?? '',
          lrc: best.syncedLyrics,
          source: 'lrclib',
          updatedAt: Date.now(),
        }
      : { songId: song.id, plainText: '', lrc: null, source: 'none', updatedAt: Date.now() };
    await saveLyrics(database, record);
    setLyricsState(song.id, toState(record));
    if (best) {
      noteChange();
    }
  } catch (error) {
    setLyricsState(song.id, {
      status: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
}

/** For a song with a new name: searches again if the old one led to nothing. */
export async function searchAgainAfterRename(song: Song): Promise<void> {
  await inFlight.get(song.id); // a search under the old name
  if (useLyricsStore.getState().bySong[song.id]?.status === 'none') {
    await loadLyrics(song, { force: true });
  }
}

/** Saves lyrics the user chose, pasted or timed, and shows them at once. */
export async function saveLyricsFor(
  song: Song,
  lyrics: { lrc: string | null; plainText: string; source: LyricsSource },
): Promise<void> {
  const database = await getDatabase();
  const before = await getLyrics(database, song.id);
  const updatedAt = timeOfChange(before?.updatedAt);
  const record: StoredLyrics = { songId: song.id, ...lyrics, updatedAt };
  await saveLyrics(database, record);
  setLyricsState(song.id, toState(record));
  noteChange();
}

/** Shows lyrics that a sync changed in the database, where they are already on screen or loaded. */
export async function reloadLyrics(songIds: readonly string[]): Promise<void> {
  const database = await getDatabase();
  for (const id of songIds) {
    const stored = useLyricsStore.getState().bySong[id] ? await getLyrics(database, id) : null;
    if (stored) {
      setLyricsState(id, toState(stored));
    }
  }
}

/** Searches LRCLIB with the user's own words, for picking lyrics by hand. */
export function searchLyricsOnline(query: string): Promise<LyricsCandidate[]> {
  return searchLrclib(query);
}

/** The words of the lyrics we already have (without times), to start editing from. */
export function lyricsText(state: LyricsState | undefined): string {
  if (state?.status === 'synced') {
    return state.lines.map((line) => line.text).join('\n');
  }
  return state?.status === 'plain' ? state.text : '';
}

/** Looks up lyrics whenever a new song starts, so they are ready when the lyrics view opens. */
export function startLyricsPrefetch(): () => void {
  return usePlayerStore.subscribe((state, previous) => {
    const id = selectCurrentSongId(state);
    if (id && id !== selectCurrentSongId(previous)) {
      const song = findSong(id);
      if (song) {
        void loadLyrics(song);
      }
    }
  });
}
