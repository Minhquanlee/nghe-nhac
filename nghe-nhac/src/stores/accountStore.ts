import { create } from 'zustand';

import { getDatabase } from '@/db/database';
import { getSetting, removeSetting, setSetting } from '@/db/settingsRepo';

const ACCOUNT_KEY = 'account';

export interface Account {
  id: string;
  email: string;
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
  useAccountStore.setState({ account, notice });
  const database = await getDatabase();
  if (account) {
    await setSetting(database, ACCOUNT_KEY, JSON.stringify(account));
  } else {
    await removeSetting(database, ACCOUNT_KEY);
  }
}

export async function restoreAccount(): Promise<void> {
  const saved = await getSetting(await getDatabase(), ACCOUNT_KEY);
  if (saved) {
    useAccountStore.setState({ account: JSON.parse(saved) as Account });
  }
}
