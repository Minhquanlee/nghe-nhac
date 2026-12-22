import { create } from 'zustand';

import { noteChange, timeOfChange } from '@/cloud/changes';
import { getDatabase } from '@/db/database';
import {
  changeSongCover,
  getAllSongs,
  releaseSongDownload,
  setSongColors,
  setSongDownloaded,
  setSongFavorite,
  setSongNames,
  updateSongDuration,
  type ChosenCover,
  type Song,
  type SongNames,
} from '@/db/songsRepo';
import { importFiles, pickMusicFiles, type ImportSource } from '@/library/importer';
import type { ImportCounts } from '@/library/importSummary';
import { findNewMusic, tidyInbox } from '@/library/inbox';

interface ImportProgress {
  done: number;
  total: number;
}

interface LibraryState {
  songs: Song[];
  importProgress: ImportProgress | null;
  load: () => Promise<void>;
  /** Opens the Files picker and imports what the user picks. Null when the user cancels. */
  importFromPicker: () => Promise<ImportCounts | null>;
  /** Imports the music from the folder "Nhac moi". Null when there is none. */
  importFromInbox: () => Promise<ImportCounts | null>;
  saveDuration: (id: string, durationSec: number) => Promise<void>;
  /** Saves background colors by song id. */
  saveColors: (colors: ReadonlyMap<string, string>) => Promise<void>;
  /** Adds the song to Yêu thích, or removes it. */
  toggleFavorite: (id: string) => Promise<void>;
  /** Changes the title and the artist. */
  renameSong: (id: string, names: SongNames) => Promise<void>;
  changeCover: (id: string, cover: ChosenCover) => Promise<void>;
  /** Notes that the music file of an online song is now on this phone. */
  markDownloaded: (id: string) => Promise<void>;
  /** Lists the song as online only. False when this phone has the only copy. */
  releaseDownload: (id: string) => Promise<boolean>;
}

let lastImport: Promise<unknown> = Promise.resolve();

export const useLibraryStore = create<LibraryState>()((set, get) => ({
  songs: [],
  importProgress: null,

  load: async () => {
    const database = await getDatabase();
    set({ songs: await getAllSongs(database) });
  },

  importFromPicker: async () => {
    const sources = await pickMusicFiles();
    return sources && sources.length > 0 ? importWithProgress(sources) : null;
  },

  importFromInbox: async () => {
    const sources = await findNewMusic();
    if (sources.length === 0) {
      return null;
    }
    const counts = await importWithProgress(sources);
    tidyInbox(sources);
    return counts;
  },

  saveDuration: async (id, durationSec) => {
    change(id, { durationSec });
    await updateSongDuration(await getDatabase(), id, durationSec);
  },

  saveColors: async (colors) => {
    if (colors.size === 0) {
      return;
    }
    set({
      songs: get().songs.map((song) => {
        const color = colors.get(song.id);
        return color ? { ...song, color } : song;
      }),
    });
    await setSongColors(await getDatabase(), colors);
  },

  toggleFavorite: async (id) => {
    const song = get().songs.find((item) => item.id === id);
    if (!song) {
      return;
    }
    const before = { isFavorite: song.isFavorite, updatedAt: song.updatedAt };
    const after = { isFavorite: !song.isFavorite, updatedAt: timeOfChange(song.updatedAt) };
    change(id, after); // show it at once
    try {
      await setSongFavorite(await getDatabase(), id, after.isFavorite, after.updatedAt);
      change(id, after); // a sync may have reloaded the list in the meantime
      noteChange();
    } catch (error) {
      change(id, before);
      throw error;
    }
  },

  renameSong: async (id, names) => {
    const updatedAt = timeOfChange(findSong(id)?.updatedAt);
    await setSongNames(await getDatabase(), id, names, updatedAt);
    change(id, { ...names, updatedAt });
    noteChange();
  },

  changeCover: async (id, cover) => {
    const updatedAt = timeOfChange(findSong(id)?.updatedAt);
    await changeSongCover(await getDatabase(), id, cover, updatedAt);
    change(id, { ...cover, updatedAt });
    noteChange();
  },

  markDownloaded: async (id) => {
    await setSongDownloaded(await getDatabase(), id);
    change(id, { isDownloaded: true });
  },

  releaseDownload: async (id) => {
    const released = await releaseSongDownload(await getDatabase(), id);
    if (released) {
      change(id, { isDownloaded: false });
    }
    return released;
  },
}));

/** One import at a time: music can come from the picker and from the folder together. */
function importWithProgress(sources: ImportSource[]): Promise<ImportCounts> {
  const run = lastImport.then(() => importNow(sources));
  lastImport = run.catch(() => undefined);
  return run;
}

async function importNow(sources: ImportSource[]): Promise<ImportCounts> {
  const { setState } = useLibraryStore;
  const showProgress = (done: number) =>
    setState({ importProgress: { done, total: sources.length } });
  showProgress(0);
  try {
    const database = await getDatabase();
    const counts = await importFiles(database, sources, showProgress);
    setState({ songs: await getAllSongs(database) });
    if (counts.imported > 0) {
      noteChange();
    }
    return counts;
  } finally {
    setState({ importProgress: null });
  }
}

/** Changes one song in the list on screen. */
function change(id: string, changes: Partial<Song>): void {
  useLibraryStore.setState(({ songs }) => ({
    songs: songs.map((song) => (song.id === id ? { ...song, ...changes } : song)),
  }));
}

export function findSong(id: string | undefined): Song | undefined {
  return id === undefined ? undefined : useLibraryStore.getState().songs.find((song) => song.id === id);
}
