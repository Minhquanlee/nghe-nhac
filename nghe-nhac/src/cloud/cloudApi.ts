import type { Album } from '@/db/albumsRepo';
import type { Deletion } from '@/db/deletionsRepo';
import type { LyricsSource, StoredLyrics } from '@/db/lyricsRepo';
import type { Song } from '@/db/songsRepo';

/** A song as it is kept online: everything except what is particular to one phone. */
export type CloudSong = Omit<Song, 'isDownloaded' | 'inCloud'>;

export type CloudLyrics = StoredLyrics;

export interface LyricsVersion {
  songId: string;
  source: LyricsSource;
  updatedAt: number;
}

/** Reports the part done so far, from 0 to 1. */
type ProgressListener = (fraction: number) => void;

/** What the sync needs from the online library of the signed-in account. */
export interface CloudApi {
  listSongs: () => Promise<CloudSong[]>;
  saveSong: (song: CloudSong) => Promise<void>;
  /** Takes a song and its lyrics off the list. Files are left alone. */
  deleteSong: (id: string) => Promise<void>;
  listAlbums: () => Promise<Album[]>;
  saveAlbum: (album: Album) => Promise<void>;
  deleteAlbum: (id: string) => Promise<void>;
  /** Ids of songs and albums that were deleted on any phone. */
  listDeletions: () => Promise<string[]>;
  saveDeletions: (deletions: readonly Deletion[]) => Promise<void>;
  listLyricsVersions: () => Promise<LyricsVersion[]>;
  getLyrics: (songIds: string[]) => Promise<CloudLyrics[]>;
  saveLyrics: (lyrics: CloudLyrics) => Promise<void>;
  /** Sends a file of the library folder. */
  uploadFile: (path: string, onProgress?: ProgressListener) => Promise<void>;
  /** Fetches a file into the same place of the library folder. */
  downloadFile: (path: string, onProgress?: ProgressListener) => Promise<void>;
  /** Deletes files online. It is fine when some are not there. */
  removeFiles: (paths: string[]) => Promise<void>;
}
