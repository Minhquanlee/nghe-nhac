import { EMPTY_PROFILE } from '@/cloud/profile';

import type { Account } from '../accountStore';

/** An account to test with; give only what the test is about. */
export function makeAccount(account: Partial<Account> = {}): Account {
  return { id: 'u1', email: 'toi@x.vn', profile: EMPTY_PROFILE, avatarPath: null, ...account };
}
