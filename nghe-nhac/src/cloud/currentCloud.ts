import type { Song } from '@/db/songsRepo';
import { useAccountStore } from '@/stores/accountStore';

import { getSupabase } from './client';
import { cloudConfig } from './config';
import { cloudError } from './messages';
import { createSupabaseCloud, type SupabaseCloud } from './supabaseCloud';
import { createUrlCache } from './urlCache';

/** The online library of the signed-in account. Throws when nobody is signed in. */
export function openCloud(signal?: AbortSignal): SupabaseCloud {
  const client = getSupabase();
  const { account } = useAccountStore.getState();
  if (!client || !cloudConfig || !account) {
    throw cloudError({ name: 'AuthSessionMissingError' });
  }
  return createSupabaseCloud({ client, ...cloudConfig, userId: account.id, signal });
}

/** Links for playing songs of the online library. */
export const streamUrls = createUrlCache(async (paths, lifetimeSec) =>
  openCloud().signPaths(paths, lifetimeSec),
);

/** Asks for the links of the online songs ahead of time, so that a tap starts the music at once. */
export function prepareStreamUrls(songs: readonly Song[]): void {
  const paths = songs.filter((song) => !song.isDownloaded).map((song) => song.filePath);
  streamUrls.get(paths).catch(() => {
    // Asked again when a song is tapped, which also tells what is wrong.
  });
}
