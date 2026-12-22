import { create } from 'zustand';

import { EMPTY_PROFILE, type Profile } from '@/cloud/profile';
import { getDatabase } from '@/db/database';
import { getSetting, removeSetting, setSetting } from '@/db/settingsRepo';
import { deleteLibraryFile, libraryFileExists } from '@/library/files';

const ACCOUNT_KEY = 'account';

export interface Account {
  id: string;
  email: string;
  profile: Profile;
  /** The picture that is on this phone. A newer one may still have to be fetched. */
  avatarPath: string | null;
}

interface AccountState {
  /** The signed-in account, or null. */
  account: Account | null;
  /** Why the user has to sign in again, when they did not sign out themselves. */
  notice: string | null;
}

export const useAccountStore = create<AccountState>()(() => ({ account: null, notice: null }));

/** Remembers the signed-in account; it is known at the next start even without a connection. */
export async function setAccount(account: Account | null, notice: string | null = null): Promise<void> {
  const oldPicture = useAccountStore.getState().account?.avatarPath;
  useAccountStore.setState({ account, notice });
  const database = await getDatabase();
  if (account) {
    await setSetting(database, ACCOUNT_KEY, JSON.stringify(account));
  } else {
    await removeSetting(database, ACCOUNT_KEY);
  }
  if (oldPicture && oldPicture !== account?.avatarPath) {
    deleteLibraryFile(oldPicture);
  }
}

/** Notes news about an account. False when it is not signed in any more. */
export async function updateAccount(
  id: string,
  news: Partial<Omit<Account, 'id'>>,
): Promise<boolean> {
  const { account } = useAccountStore.getState();
  if (account?.id !== id) {
    return false;
  }
  await setAccount({ ...account, ...news });
  return true;
}

export async function restoreAccount(): Promise<void> {
  const saved = await getSetting(await getDatabase(), ACCOUNT_KEY);
  if (saved) {
    // Accounts had no profile in the first version of the app.
    const account = { profile: EMPTY_PROFILE, avatarPath: null, ...JSON.parse(saved) } as Account;
    const hasPicture = account.avatarPath !== null && libraryFileExists(account.avatarPath);
    useAccountStore.setState({
      account: hasPicture ? account : { ...account, avatarPath: null },
    });
  }
}
