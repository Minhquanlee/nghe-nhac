// One round of sync between this phone and the online library.
import type { SQLiteDatabase } from 'expo-sqlite';

import { deleteAlbum, getAllAlbums, type Album } from '@/db/albumsRepo';
import { getDeletions, removeDeletions } from '@/db/deletionsRepo';
import { getLyrics, getLyricsVersions, saveLyrics } from '@/db/lyricsRepo';
import {
  applySongDetails,
  deleteSong,
  deleteSongsForGood,
  getAllSongs,
  getSong,
  insertSong,
  replaceSong,
  setFetchedSongCover,
  setSongInCloud,
  type Song,
} from '@/db/songsRepo';
import { inTransaction } from '@/db/transaction';

import type { CloudApi, CloudSong } from './cloudApi';
import { findTwins, isBetterLyrics, planLyrics, planSongs, type SongPlan, type Twin } from './merge';
import { syncAlbums } from './syncAlbums';
import { fetchCovers, saveWithCover } from './syncCovers';

/** Limits of the free Supabase plan. */
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const LIBRARY_LIMIT_BYTES = 1024 * 1024 * 1024;

/** After this many failures in a row the connection is probably gone. */
const MAX_FAILURES_IN_A_ROW = 3;

export interface SyncProgress {
  /** The song being sent. */
  title: string;
  /** Songs still to send, this one included. */
  remaining: number;
  /** Part of this song sent so far, from 0 to 1. */
  fraction: number;
}

export interface RejectedSong {
  title: string;
  reason: 'too-big' | 'full' | 'failed';
  message?: string;
}

export interface SyncResult {
  /** Songs left for later: no Wi-Fi, or the connection was lost. */
  waiting: number;
  /** Songs that did not go online. They stay on this phone. */
  rejected: RejectedSong[];
}

export interface SyncOptions {
  database: SQLiteDatabase;
  cloud: CloudApi;
  /** Files of the library folder on this phone. */
  files: {
    copy: (from: string, to: string) => Promise<void>;
    remove: (path: string) => void;
    exists: (path: string) => boolean;
  };
  /** True for songs the player is using, whose id and file must stay as they are. */
  isInUse: (songId: string) => boolean;
  /** Called before songs leave this phone, so that the player lets go of them. */
  releaseSongs: (songIds: ReadonlySet<string>) => void;
  /** Asked before each song; false leaves the remaining songs for later. */
  mayUpload: () => boolean;
  /** Called after songs or albums in the database changed. */
  onLibraryChanged: () => Promise<void>;
  onLyricsChanged: (songIds: string[]) => void;
  onProgress: (progress: SyncProgress) => void;
}

export async function syncLibrary(options: SyncOptions): Promise<SyncResult> {
  const { database } = options;
  const online = await readOnlineLibrary(options);
  await applyDeletions(options, online.deleted);

  const waiting = await joinTwins(options, online.songs);
  const isReady = ({ id }: { id: string }) => !waiting.has(id);
  const onlineById = new Map(online.songs.filter(isReady).map((song) => [song.id, song]));
  const local = (await getAllSongs(database)).filter(isReady);
  const plan = planSongs(local, [...onlineById.values()]);
  await applyToPhone(options, plan);
  for (const { id } of plan.pushDetails) {
    await pushDetails(options, id, onlineById.get(id));
  }

  const albumCovers = await syncAlbums(options, online.albums, online.deleted);
  await syncLyrics(options, onlineById);
  const songCovers = plan.covers.map(({ id, coverPath }) => ({
    coverPath,
    keep: () => setFetchedSongCover(database, id, coverPath),
  }));
  await fetchCovers(options, [...songCovers, ...albumCovers]);

  const bytesOnline = online.songs.reduce((total, song) => total + song.fileSize, 0);
  return uploadSongs(options, plan.upload, bytesOnline);
}

interface OnlineLibrary {
  songs: CloudSong[];
  albums: Album[];
  /** Ids of songs and albums that were deleted on any phone. */
  deleted: ReadonlySet<string>;
}

/**
 * Reads the online library, without what was deleted. A deletion is noted first, then the files
 * go and the entry goes last, so one that was cut short is finished by the next sync of any phone.
 */
async function readOnlineLibrary({ database, cloud }: SyncOptions): Promise<OnlineLibrary> {
  const unsent = await getDeletions(database);
  if (unsent.length > 0) {
    await cloud.saveDeletions(unsent);
    await removeDeletions(database, unsent);
  }

  const [songs, albums] = await Promise.all([cloud.listSongs(), cloud.listAlbums()]);
  // Read last: a song that is missing above because another phone just deleted it is noted by now.
  const deleted = new Set(await cloud.listDeletions());
  const isDeleted = ({ id }: { id: string }) => deleted.has(id);
  for (const { id, filePath, coverPath } of songs.filter(isDeleted)) {
    await cloud.removeFiles(coverPath ? [filePath, coverPath] : [filePath]);
    await cloud.deleteSong(id);
  }
  for (const { id, coverPath } of albums.filter(isDeleted)) {
    if (coverPath) {
      await cloud.removeFiles([coverPath]);
    }
    await cloud.deleteAlbum(id);
  }
  return {
    songs: songs.filter((song) => !isDeleted(song)),
    albums: albums.filter((album) => !isDeleted(album)),
    deleted,
  };
}

/** Takes what was deleted on another phone off this one, files included. */
async function applyDeletions(
  { database, files, releaseSongs, onLibraryChanged }: SyncOptions,
  deleted: ReadonlySet<string>,
): Promise<void> {
  const songs = (await getAllSongs(database)).filter((song) => deleted.has(song.id));
  const albums = (await getAllAlbums(database)).filter((album) => deleted.has(album.id));
  if (songs.length + albums.length === 0) {
    return;
  }
  const songIds = new Set(songs.map((song) => song.id));
  releaseSongs(songIds);
  await inTransaction(database, async () => {
    await deleteSongsForGood(database, songIds);
    for (const { id } of albums) {
      await deleteAlbum(database, id);
    }
  });
  removeFiles(files, [
    ...songs.flatMap(({ filePath, coverPath }) => [filePath, coverPath]),
    ...albums.map(({ coverPath }) => coverPath),
  ]);
  await onLibraryChanged();
}

function removeFiles(files: SyncOptions['files'], paths: readonly (string | null)[]): void {
  for (const path of paths) {
    if (path) {
      files.remove(path);
    }
  }
}

/** Drops what is particular to this phone and keeps what is already known online. */
function toCloudSong(song: Song, online?: CloudSong): CloudSong {
  const { isDownloaded: _isDownloaded, inCloud: _inCloud, ...details } = song;
  return online
    ? {
        ...details,
        filePath: online.filePath,
        durationSec: song.durationSec ?? online.durationSec,
        color: song.color ?? online.color,
      }
    : details;
}

/** Sends the newest details of a song that is online already. */
async function pushDetails(options: SyncOptions, id: string, online?: CloudSong): Promise<void> {
  const latest = await getSong(options.database, id);
  if (latest && online) {
    const { saveSong } = options.cloud;
    await saveWithCover(options, toCloudSong(latest, online), online.coverPath, saveSong);
  }
}

/**
 * Songs that were added on two phones become one song, using the online id. Returns the ids
 * (here and online) of songs that have to wait because they are playing.
 */
async function joinTwins(
  { database, files, isInUse, onLibraryChanged }: SyncOptions,
  cloudSongs: readonly CloudSong[],
): Promise<Set<string>> {
  const twins = findTwins(await getAllSongs(database), cloudSongs);
  const waiting = twins.filter((twin) => isInUse(twin.here.id));
  const ready = twins.filter((twin) => !waiting.includes(twin));
  for (const twin of ready) {
    // Copy first and delete last: being cut short in between leaves a spare file, never a song
    // without its file.
    await files.copy(twin.here.filePath, twin.online.filePath);
    const joined = joinedSong(twin);
    await replaceSong(database, twin.here.id, joined);
    const { filePath, coverPath } = twin.here;
    removeFiles(files, [filePath, joined.coverPath === null ? coverPath : null]);
  }
  if (ready.length > 0) {
    await onLibraryChanged();
  }
  return new Set(waiting.flatMap((twin) => [twin.here.id, twin.online.id]));
}

/** When the user last changed the song; 0 for a song that is still as it was added. */
const changedAt = ({ addedAt, updatedAt }: CloudSong) => (updatedAt > addedAt ? updatedAt : 0);

/** Pictures that came with the file are named after their song; others were chosen by the user. */
const hasChosenCover = ({ id, coverPath }: CloudSong) =>
  coverPath !== null && !coverPath.startsWith(`covers/${id}.`);

function joinedSong({ here, online }: Twin): Song {
  // The same file starts with the same name everywhere, so another name was given by the user.
  const isNewerHere = changedAt(here) > changedAt(online);
  const { title, artist } = isNewerHere ? here : online;
  const isFavorite = here.isFavorite || online.isFavorite;
  const keepsCover =
    here.coverPath !== null &&
    (online.coverPath === null ||
      (hasChosenCover(here) && (isNewerHere || !hasChosenCover(online))));
  const isNews =
    keepsCover ||
    title !== online.title ||
    artist !== online.artist ||
    isFavorite !== online.isFavorite;
  return {
    ...online,
    title,
    artist,
    coverPath: keepsCover ? here.coverPath : null, // otherwise the online one is fetched
    color: keepsCover ? here.color : (online.color ?? here.color),
    durationSec: online.durationSec ?? here.durationSec,
    isFavorite,
    // One step newer than the online version, so what was changed on this phone is sent.
    updatedAt: isNews ? online.updatedAt + 1 : online.updatedAt,
    isDownloaded: true,
    inCloud: true,
  };
}

async function applyToPhone(
  { database, files, releaseSongs, onLibraryChanged }: SyncOptions,
  { addLocal, updateLocal, markOnline, markOffline, removeLocal }: SongPlan,
): Promise<void> {
  if ([addLocal, updateLocal, markOnline, markOffline, removeLocal].every((list) => list.length === 0)) {
    return;
  }
  if (removeLocal.length > 0) {
    releaseSongs(new Set(removeLocal.map((song) => song.id)));
  }
  const unneeded = removeLocal.map((song) => song.coverPath);
  await inTransaction(database, async () => {
    const deletedHere = new Set((await getDeletions(database)).map(({ id }) => id));
    for (const song of addLocal) {
      if (!deletedHere.has(song.id)) {
        // The cover is filled in once its picture is on this phone.
        await insertSong(database, { ...song, coverPath: null, isDownloaded: false, inCloud: true });
      }
    }
    for (const song of updateLocal) {
      unneeded.push(await applySongDetails(database, song));
    }
    for (const id of markOnline) {
      await setSongInCloud(database, id, true);
    }
    for (const id of markOffline) {
      await setSongInCloud(database, id, false);
    }
    for (const { id } of removeLocal) {
      await deleteSong(database, id);
    }
  });
  removeFiles(files, unneeded);
  await onLibraryChanged();
}

async function syncLyrics(
  { database, cloud, onLyricsChanged }: SyncOptions,
  online: ReadonlyMap<string, CloudSong>,
): Promise<void> {
  const cloudVersions = await cloud.listLyricsVersions();
  const { push, pull } = planLyrics(await getLyricsVersions(database), cloudVersions);

  const wanted = pull.filter((id) => online.has(id));
  if (wanted.length > 0) {
    const changed: string[] = [];
    for (const lyrics of await cloud.getLyrics(wanted)) {
      // The user may have saved other lyrics in the meantime.
      if (isBetterLyrics(lyrics, await getLyrics(database, lyrics.songId))) {
        await saveLyrics(database, lyrics);
        changed.push(lyrics.songId);
      }
    }
    onLyricsChanged(changed);
  }
  for (const id of push) {
    if (online.has(id)) {
      await pushLyrics(database, cloud, id);
    }
  }
}

async function pushLyrics(database: SQLiteDatabase, cloud: CloudApi, songId: string): Promise<void> {
  const lyrics = await getLyrics(database, songId);
  if (lyrics && lyrics.source !== 'none') {
    await cloud.saveLyrics(lyrics);
  }
}

async function uploadSongs(
  options: SyncOptions,
  songs: readonly Song[],
  bytesOnline: number,
): Promise<SyncResult> {
  const { database, cloud, mayUpload, onLibraryChanged, onProgress } = options;
  const rejected: RejectedSong[] = [];
  const queue: Song[] = [];
  let bytesPlanned = bytesOnline;
  for (const song of songs) {
    if (song.fileSize > MAX_FILE_BYTES) {
      rejected.push({ title: song.title, reason: 'too-big' });
    } else if (bytesPlanned + song.fileSize > LIBRARY_LIMIT_BYTES) {
      rejected.push({ title: song.title, reason: 'full' });
    } else {
      queue.push(song);
      bytesPlanned += song.fileSize;
    }
  }

  let failuresInARow = 0;
  for (let i = 0; i < queue.length; i++) {
    const { id, title, filePath } = queue[i];
    const remaining = queue.length - i;
    if (failuresInARow >= MAX_FAILURES_IN_A_ROW || !mayUpload()) {
      return { waiting: remaining, rejected };
    }
    onProgress({ title, remaining, fraction: 0 });
    try {
      await cloud.uploadFile(filePath, (fraction) => onProgress({ title, remaining, fraction }));
      // The song is listed online only once its file is there, with its newest details.
      const latest = await getSong(database, id);
      if (latest) {
        await saveWithCover(options, toCloudSong(latest), null, cloud.saveSong);
        await pushLyrics(database, cloud, id);
        await setSongInCloud(database, id, true);
        await onLibraryChanged();
      } else {
        await cloud.removeFiles([filePath]);
      }
      failuresInARow = 0;
    } catch (error) {
      if (!mayUpload()) {
        return { waiting: remaining, rejected };
      }
      if (!(await getSong(database, id))) {
        continue; // deleted while it was being sent
      }
      failuresInARow += 1;
      rejected.push({
        title,
        reason: 'failed',
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return { waiting: 0, rejected };
}
