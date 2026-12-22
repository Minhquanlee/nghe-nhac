// Signing up, in and out, and which account the songs on this phone belong to.
import type { User } from '@supabase/supabase-js';

import { deleteAlbum, getAllAlbums, saveAlbum } from '@/db/albumsRepo';
import { getDatabase } from '@/db/database';
import { clearDeletions } from '@/db/deletionsRepo';
import { getSetting, setSetting } from '@/db/settingsRepo';
import { deleteSong, getAllSongs, markAllSongsOffline } from '@/db/songsRepo';
import { deleteLibraryFile } from '@/library/files';
import { loadLibrary } from '@/library/loadLibrary';
import { stopIfStreaming } from '@/player/engine';
import { restoreAccount, setAccount, useAccountStore, type Account } from '@/stores/accountStore';
import { useLibraryStore } from '@/stores/libraryStore';

import { getSupabase, requireSupabase } from './client';
import { streamUrls } from './currentCloud';
import { resetDownloads } from './downloads';
import { cloudError } from './messages';
import { readProfile, toMetadata } from './profile';
import { requestSync, stopSync } from './syncRunner';

/** The account that the songs on this phone were last synced with. */
const OWNER_KEY = 'library_owner';

/**
 * What happened after signing in or up. With 'otherOwner', this phone holds songs of another
 * account: ask the user, then call moveSongsToNewAccount() or cancelSignIn().
 */
export type SignInOutcome = 'signedIn' | 'confirmEmail' | 'otherOwner';

let undecided: Account | null = null;

/** Brings back the signed-in account, also without a connection. Call once at startup. */
export async function startAccount(): Promise<void> {
  const client = getSupabase();
  if (!client) {
    return;
  }
  await restoreAccount();
  client.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT' && useAccountStore.getState().account) {
      // Not the user's doing: the session was ended elsewhere. The songs stay listed.
      void setAccount(null, cloudError({ name: 'AuthSessionMissingError' }).message);
    }
  });
}

export async function signIn(email: string, password: string): Promise<SignInOutcome> {
  const { data, error } = await requireSupabase().auth.signInWithPassword({ email, password });
  if (error) {
    throw cloudError(error);
  }
  return enterAccount(data.user);
}

export async function signUp(
  email: string,
  password: string,
  name: string,
): Promise<SignInOutcome> {
  const { data, error } = await requireSupabase().auth.signUp({
    email,
    password,
    options: { data: toMetadata({ name }) },
  });
  if (error) {
    throw cloudError(error);
  }
  if (data.session && data.user) {
    return enterAccount(data.user);
  }
  // Without a session the address must be confirmed first. Supabase hides that an address is
  // taken; the only sign is a user without identities.
  if (data.user?.identities?.length === 0) {
    throw cloudError({ code: 'user_already_exists' });
  }
  return 'confirmEmail';
}

/** Signs this phone out. Downloaded songs stay; songs that are only online leave the list. */
export async function signOut(): Promise<void> {
  await setAccount(null);
  resetDownloads();
  await stopSync();
  streamUrls.clear();
  stopIfStreaming();
  await forgetOnlineOnlySongs();
  await loadLibrary();
  await getSupabase()?.auth.signOut({ scope: 'local' });
}

/** Puts the songs on this phone into the account that has just signed in. */
export async function moveSongsToNewAccount(): Promise<void> {
  if (undecided) {
    const account = undecided;
    undecided = null;
    await open(account);
  }
}

export async function cancelSignIn(): Promise<void> {
  undecided = null;
  await getSupabase()?.auth.signOut({ scope: 'local' });
}

/** Goes on after Supabase has let somebody in. */
export async function enterAccount(user: User): Promise<SignInOutcome> {
  const account: Account = {
    id: user.id,
    email: user.email ?? '',
    profile: readProfile(user.user_metadata),
    avatarPath: null, // fetched by the first sync
  };
  const owner = await getSetting(await getDatabase(), OWNER_KEY);
  const hasSongs = useLibraryStore.getState().songs.length > 0;
  if (hasSongs && owner !== null && owner !== account.id) {
    undecided = account;
    return 'otherOwner';
  }
  await open(account);
  return 'signedIn';
}

async function open(account: Account): Promise<void> {
  const database = await getDatabase();
  const owner = await getSetting(database, OWNER_KEY);
  if (owner !== null && owner !== account.id) {
    await leaveAccountBehind();
  }
  await setSetting(database, OWNER_KEY, account.id);
  await setAccount(account);
  requestSync();
}

/** Keeps only what is on this phone, as if it had never been in the account before this one. */
async function leaveAccountBehind(): Promise<void> {
  const database = await getDatabase();
  stopIfStreaming();
  await forgetOnlineOnlySongs();
  await markAllSongsOffline(database);
  await clearDeletions(database);

  const here = new Set((await getAllSongs(database)).map((song) => song.id));
  for (const album of await getAllAlbums(database)) {
    const songIds = album.songIds.filter((id) => here.has(id));
    if (songIds.length > 0) {
      await saveAlbum(database, { ...album, songIds });
    } else {
      await deleteAlbum(database, album.id);
      if (album.coverPath) {
        deleteLibraryFile(album.coverPath);
      }
    }
  }
  await loadLibrary();
}

/** Takes songs without a file on this phone off the list. They stay in their account. */
async function forgetOnlineOnlySongs(): Promise<void> {
  const database = await getDatabase();
  for (const song of await getAllSongs(database)) {
    if (!song.isDownloaded) {
      await deleteSong(database, song.id);
      if (song.coverPath) {
        deleteLibraryFile(song.coverPath);
      }
    }
  }
}
