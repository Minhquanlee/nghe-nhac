// Where songs play from: their file on this phone, or a link to the online library.
import { streamUrls } from '@/cloud/currentCloud';
import { cloudError } from '@/cloud/messages';
import type { Song } from '@/db/songsRepo';
import { libraryUri } from '@/library/paths';
import { useAccountStore } from '@/stores/accountStore';
import { useNetworkStore } from '@/stores/networkStore';

/** A song on this phone waits no longer than this for the links of the other songs. */
const PATIENCE_MS = 1500;

/** Songs on this phone always play; online songs need an account and a connection. */
export function canPlay(song: Song): boolean {
  return song.isDownloaded || problemWithOnlineSongs() === null;
}

/** Why online songs cannot be played right now, or null when they can. */
function problemWithOnlineSongs(): string | null {
  if (!useAccountStore.getState().account) {
    return 'Hãy đăng nhập để nghe các bài trong kho online.';
  }
  if (!useNetworkStore.getState().isOnline) {
    return 'Đang không có mạng. Lúc này chỉ nghe được những bài đã tải về máy.';
  }
  return null;
}

export interface Sources {
  /** Addresses by song id, only for songs that can be played now. */
  uris: Map<string, string>;
  /** Why online songs are missing, if they are. */
  problem: string | null;
}

/** Finds out where the songs play from. `first` is the one to start with. */
export async function findSources(songs: readonly Song[], first?: Song): Promise<Sources> {
  const uris = new Map<string, string>();
  const online: Song[] = [];
  for (const song of songs) {
    if (song.isDownloaded) {
      uris.set(song.id, libraryUri(song.filePath));
    } else {
      online.push(song);
    }
  }
  const problem = online.length > 0 ? problemWithOnlineSongs() : null;
  if (online.length === 0 || problem) {
    return { uris, problem };
  }
  try {
    const request = streamUrls.get(online.map((song) => song.filePath));
    const links = await (first?.isDownloaded ? orNoLinks(request, PATIENCE_MS) : request);
    for (const song of online) {
      const link = links.get(song.filePath);
      if (link) {
        uris.set(song.id, link);
      }
    }
    return { uris, problem: null };
  } catch (error) {
    return { uris, problem: cloudError(error).message };
  }
}

type Links = Map<string, string>;

/** Goes on without links when they take too long. */
async function orNoLinks(request: Promise<Links>, patienceMs: number): Promise<Links> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const giveUp = new Promise<Links>((resolve) => {
    timer = setTimeout(() => resolve(new Map()), patienceMs);
  });
  try {
    return await Promise.race([request, giveUp]);
  } finally {
    clearTimeout(timer);
  }
}
