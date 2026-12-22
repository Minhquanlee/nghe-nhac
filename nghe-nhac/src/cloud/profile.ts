// What users tell about themselves: how it is kept with their account online, and how it is typed.
import type { UserMetadata } from '@supabase/supabase-js';

export interface Profile {
  name: string | null;
  /** As YYYY-MM-DD. */
  birthday: string | null;
  phone: string | null;
  /** The picture online, as a path in the library folder. */
  avatarPath: string | null;
}

export const EMPTY_PROFILE: Profile = { name: null, birthday: null, phone: null, avatarPath: null };

/** Names in the account's own data. The first one is also what the Supabase dashboard shows. */
const KEYS: Record<keyof Profile, string> = {
  name: 'display_name',
  birthday: 'birthday',
  phone: 'contact_phone', // not "phone": Supabase signs people in with that one
  avatarPath: 'avatar_path',
};
const FIELDS = Object.keys(KEYS) as (keyof Profile)[];

export function readProfile(metadata: UserMetadata | undefined): Profile {
  const profile = { ...EMPTY_PROFILE };
  for (const field of FIELDS) {
    const value: unknown = metadata?.[KEYS[field]];
    if (typeof value === 'string' && value.trim() !== '') {
      profile[field] = value;
    }
  }
  return profile;
}

/** Only what is given is changed online; null takes it away. */
export function toMetadata(changes: Partial<Profile>): Record<string, string | null> {
  const metadata: Record<string, string | null> = {};
  for (const field of FIELDS) {
    const value = changes[field];
    if (value !== undefined) {
      metadata[KEYS[field]] = value;
    }
  }
  return metadata;
}

/** The name to show: the user's own, or the part of the email before the @. */
export function shownName({ email, profile }: { email: string; profile: Profile }): string {
  return profile.name ?? email.split('@')[0];
}

/** For a round picture without a photo. People are called by the last word of a Vietnamese name. */
export function initialOf(name: string): string {
  const [first = ''] = name.trim().split(/\s+/).at(-1) ?? '';
  return first.toUpperCase();
}

const EARLIEST_YEAR = 1900;

/** Puts the slashes into a date while it is typed: "0102200" → "01/02/200". */
export function formatTypedDate(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/');
}

/** "01/02/2004" → "2004-02-01". Null for a day that does not exist or is still to come. */
export function parseBirthday(text: string, now = new Date()): string | null {
  const [, day, month, year] = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text) ?? [];
  if (!year || Number(year) < EARLIEST_YEAR) {
    return null;
  }
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  // The 31st of February would become a day in March.
  const exists = date.getMonth() === Number(month) - 1 && date.getDate() === Number(day);
  return exists && date <= now ? `${year}-${month}-${day}` : null;
}

/** "2004-02-01" → "01/02/2004". */
export function showBirthday(birthday: string | null): string {
  return birthday ? birthday.split('-').reverse().join('/') : '';
}

/** Takes spaces, dots and dashes out of a phone number. Null when it cannot be one. */
export function parsePhone(text: string): string | null {
  const phone = text.replace(/[\s.()-]/g, '');
  return /^\+?\d{9,15}$/.test(phone) ? phone : null;
}
