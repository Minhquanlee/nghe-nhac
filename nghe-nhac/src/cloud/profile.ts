// What users tell about themselves, and how it is kept with their account online.
import type { UserMetadata } from '@supabase/supabase-js';

export interface Profile {
  name: string | null;
  phone: string | null;
  /** The picture online, as a path in the library folder. */
  avatarPath: string | null;
}

export const EMPTY_PROFILE: Profile = { name: null, phone: null, avatarPath: null };

/** Names in the account's own data. The first one is also what the Supabase dashboard shows. */
const KEYS: Record<keyof Profile, string> = {
  name: 'display_name',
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

/** Takes spaces, dots and dashes out of a phone number. Null when it cannot be one. */
export function parsePhone(text: string): string | null {
  const phone = text.replace(/[\s.()-]/g, '');
  return /^\+?\d{9,15}$/.test(phone) ? phone : null;
}
