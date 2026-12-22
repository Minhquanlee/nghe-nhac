// A new password for somebody who forgot the old one: a code sent by email stands in for it.
import type { User } from '@supabase/supabase-js';

import { enterAccount, type SignInOutcome } from './account';
import { requireSupabase } from './client';
import { cloudError } from './messages';

/** Whose code was right, until there is a new password. */
let proven: User | null = null;

/** Sends a code. Supabase does not tell when nobody has signed up with this address. */
export async function sendPasswordCode(email: string): Promise<void> {
  const { error } = await requireSupabase().auth.resetPasswordForEmail(email);
  if (error) {
    throw cloudError(error);
  }
}

/** Throws when the code is wrong or too old. */
export async function checkPasswordCode(email: string, code: string): Promise<void> {
  const { data, error } = await requireSupabase().auth.verifyOtp({
    email,
    token: code,
    type: 'recovery',
  });
  if (error) {
    throw cloudError(error);
  }
  proven = data.user;
}

/** After the right code: saves the new password and signs in. */
export async function setNewPassword(password: string): Promise<SignInOutcome> {
  if (!proven) {
    throw cloudError({ code: 'otp_expired' });
  }
  const { error } = await requireSupabase().auth.updateUser({ password });
  // Typing the old password again is fine: it was not forgotten after all.
  if (error && error.code !== 'same_password') {
    throw cloudError(error);
  }
  const user = proven;
  proven = null;
  return enterAccount(user);
}

/** Leaving without a new password: the code alone does not sign anybody in. */
export async function cancelPasswordReset(): Promise<void> {
  if (proven) {
    proven = null;
    await requireSupabase().auth.signOut({ scope: 'local' });
  }
}
