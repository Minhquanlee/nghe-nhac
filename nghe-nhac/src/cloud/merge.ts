// Decides what a sync has to do, given what this phone and the online library hold.
import type { Album } from '@/db/albumsRepo';
import type { Song } from '@/db/songsRepo';
import { normalizeVi } from '@/utils/vi';

import type { CloudSong, LyricsVersion } from './cloudApi';

interface Pair<Here, Online> {
  here: Here;
  online: Online;
}

/** The same music file, added separately on this phone and on another one. */
export type Twin = Pair<Song, CloudSong>;

/** Albums with the same name, made separately on this phone and on another one. */
export type SameAlbum = Pair<Album, Album>;

/** Pairs what is only on this phone with what is only online, by what they have in common. */
function findPairs<Here extends { id: string }, Online extends { id: string }>(
  local: readonly Here[],
  cloud: readonly Online[],
  keyOf: (item: Here | Online) => string,
  mayJoin: (here: Here) => boolean = () => true,
): Pair<Here, Online>[] {
  const localIds = new Set(local.map(({ id }) => id));
  const cloudIds = new Set(cloud.map(({ id }) => id));
  const candidates = new Map(
    local
      .filter((here) => !cloudIds.has(here.id) && mayJoin(here))
      .map((here) => [keyOf(here), here]),
  );
  const pairs: Pair<Here, Online>[] = [];
  for (const online of cloud) {
    const here = candidates.get(keyOf(online));
    if (here && !localIds.has(online.id)) {
      pairs.push({ here, online });
      candidates.delete(keyOf(online));
    }
  }
  return pairs;
}

/** Songs of this phone that the account already has under another id. */
export function findTwins(local: readonly Song[], cloud: readonly CloudSong[]): Twin[] {
  const fileKey = (song: CloudSong) => `${song.fileSize} ${song.originalName}`;
  return findPairs(local, cloud, fileKey, (song) => song.isDownloaded);
}

/** Albums of this phone that the account already has under another id. */
export function findSameAlbums(local: readonly Album[], cloud: readonly Album[]): SameAlbum[] {
  return findPairs(local, cloud, (album) => normalizeVi(album.name));
}

type WithCover<T> = T & { coverPath: string };

interface Pictured {
  coverPath: string | null;
  updatedAt: number;
}

/** The picture is not on this phone yet, or was replaced on another one. */
function lacksCover<T extends Pictured>(
  here: Pictured | undefined,
  online: T,
): online is WithCover<T> {
  const isReplaced = (before: Pictured) =>
    online.updatedAt > before.updatedAt && online.coverPath !== before.coverPath;
  return online.coverPath !== null && (!here?.coverPath || isReplaced(here));
}

export interface SongPlan {
  /** Online songs this phone does not list yet. */
  addLocal: CloudSong[];
  /** Songs changed more recently on another phone. */
  updateLocal: CloudSong[];
  /** Songs that turned out to be online already. */
  markOnline: string[];
  /** Songs that are no longer online: the file on this phone is the only one now. */
  markOffline: string[];
  /** Songs that play only from the online library and are gone from it. */
  removeLocal: Song[];
  /** Songs changed more recently on this phone. */
  pushDetails: Song[];
  /** Songs whose files are only on this phone. */
  upload: Song[];
  /** Songs whose cover picture still has to be fetched. */
  covers: WithCover<CloudSong>[];
}

export function planSongs(local: readonly Song[], cloud: readonly CloudSong[]): SongPlan {
  const plan: SongPlan = {
    addLocal: [],
    updateLocal: [],
    markOnline: [],
    markOffline: [],
    removeLocal: [],
    pushDetails: [],
    upload: [],
    covers: [],
  };
  const localById = new Map(local.map((song) => [song.id, song]));
  for (const online of cloud) {
    const here = localById.get(online.id);
    if (lacksCover(here, online)) {
      plan.covers.push(online);
    }
    if (!here) {
      plan.addLocal.push(online);
      continue;
    }
    if (!here.inCloud) {
      plan.markOnline.push(here.id);
    }
    if (online.updatedAt > here.updatedAt) {
      plan.updateLocal.push(online);
    } else if (here.updatedAt > online.updatedAt) {
      plan.pushDetails.push(here);
    }
  }

  const cloudIds = new Set(cloud.map((song) => song.id));
  for (const song of local) {
    if (cloudIds.has(song.id)) {
      continue;
    }
    if (song.isDownloaded) {
      plan.upload.push(song);
      if (song.inCloud) {
        plan.markOffline.push(song.id);
      }
    } else {
      plan.removeLocal.push(song);
    }
  }
  return plan;
}

export interface AlbumPlan {
  /** Online albums this phone does not have yet. */
  addLocal: Album[];
  /** Albums changed more recently on another phone. */
  updateLocal: Album[];
  /** Albums that are only on this phone, or were changed more recently here. */
  push: Album[];
  /** Albums whose picture still has to be fetched. */
  covers: WithCover<Album>[];
}

export function planAlbums(local: readonly Album[], cloud: readonly Album[]): AlbumPlan {
  const cloudIds = new Set(cloud.map((album) => album.id));
  const plan: AlbumPlan = {
    addLocal: [],
    updateLocal: [],
    push: local.filter((album) => !cloudIds.has(album.id)),
    covers: [],
  };
  const localById = new Map(local.map((album) => [album.id, album]));
  for (const online of cloud) {
    const here = localById.get(online.id);
    if (lacksCover(here, online)) {
      plan.covers.push(online);
    }
    if (!here) {
      plan.addLocal.push(online);
    } else if (online.updatedAt > here.updatedAt) {
      plan.updateLocal.push(online);
    } else if (here.updatedAt > online.updatedAt) {
      plan.push.push(here);
    }
  }
  return plan;
}

/** Lyrics the user made or chose always win over lyrics found automatically. */
const SOURCE_RANK = { none: 0, lrclib: 1, manual: 2 } as const;

export function isBetterLyrics(a: LyricsVersion, b: LyricsVersion | null | undefined): boolean {
  if (!b) {
    return true;
  }
  const rank = SOURCE_RANK[a.source] - SOURCE_RANK[b.source];
  return rank > 0 || (rank === 0 && a.updatedAt > b.updatedAt);
}

/** Song ids whose lyrics must be sent or fetched. */
export function planLyrics(
  local: readonly LyricsVersion[],
  cloud: readonly LyricsVersion[],
): { push: string[]; pull: string[] } {
  const localById = new Map(local.map((item) => [item.songId, item]));
  const cloudById = new Map(cloud.map((item) => [item.songId, item]));
  return {
    push: local
      .filter((item) => item.source !== 'none' && isBetterLyrics(item, cloudById.get(item.songId)))
      .map((item) => item.songId),
    pull: cloud
      .filter((item) => item.source !== 'none' && isBetterLyrics(item, localById.get(item.songId)))
      .map((item) => item.songId),
  };
}
