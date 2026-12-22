// The profile of the signed-in account: changing it, and taking over changes from another phone.
import { randomUUID } from 'expo-crypto';

import { pickSquarePicture } from '@/library/covers';
import { deleteLibraryFile } from '@/library/files';
import { updateAccount, useAccountStore, type Account } from '@/stores/accountStore';

import { requireSupabase } from './client';
import { openCloud } from './currentCloud';
import { cloudError } from './messages';
import { readProfile, toMetadata, type Profile } from './profile';

/** Sharp on the profile screen, where it is largest, and quick to send. */
const AVATAR_SIZE = 512;

/** Changes the profile online first, then on this phone. */
export async function saveProfile(changes: Partial<Profile>): Promise<void> {
  const { id } = requireAccount();
  const { data, error } = await requireSupabase().auth.updateUser({
    // The first version of the profile asked for the birthday. It is not kept any longer.
    data: { ...toMetadata(changes), birthday: null },
  });
  if (error) {
    throw cloudError(error);
  }
  await updateAccount(id, { profile: readProfile(data.user.user_metadata) });
}

/** Lets the user choose a picture of themselves. False when the user cancels. */
export async function chooseAvatar(): Promise<boolean> {
  const avatarPath = `covers/avatar-${randomUUID()}.jpg`;
  if (!(await pickSquarePicture(avatarPath, AVATAR_SIZE))) {
    return false;
  }
  try {
    await openCloud().uploadFile(avatarPath);
    await replaceAvatar(avatarPath);
  } catch (error) {
    deleteLibraryFile(avatarPath);
    throw error;
  }
  return true;
}

export async function removeAvatar(): Promise<void> {
  await replaceAvatar(null);
}

async function replaceAvatar(avatarPath: string | null): Promise<void> {
  const { id, profile } = requireAccount();
  await saveProfile({ avatarPath });
  await updateAccount(id, { avatarPath });
  if (profile.avatarPath) {
    // Nothing names the old picture any more. If it stays, it only takes up some space.
    await openCloud().removeFiles([profile.avatarPath]).catch(() => undefined);
  }
}

/** Takes over what was changed on another phone. */
export async function refreshProfile(): Promise<void> {
  const { id } = requireAccount();
  const { data } = await requireSupabase().auth.getUser();
  if (data.user?.id !== id) {
    return; // no connection, or somebody else has signed in
  }
  if (await updateAccount(id, { profile: readProfile(data.user.user_metadata) })) {
    await fetchAvatar();
  }
}

async function fetchAvatar(): Promise<void> {
  const { id, profile, avatarPath } = requireAccount();
  const wanted = profile.avatarPath;
  if (wanted === avatarPath) {
    return;
  }
  if (wanted) {
    await openCloud().downloadFile(wanted);
  }
  const { account } = useAccountStore.getState();
  if (account?.id === id && account.profile.avatarPath === wanted) {
    await updateAccount(id, { avatarPath: wanted });
  } else if (wanted) {
    deleteLibraryFile(wanted); // changed or signed out in the meantime
  }
}

function requireAccount(): Account {
  const { account } = useAccountStore.getState();
  if (!account) {
    throw cloudError({ name: 'AuthSessionMissingError' });
  }
  return account;
}
