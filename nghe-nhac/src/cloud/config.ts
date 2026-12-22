/**
 * Address and public key of the user's Supabase project, from .env. Null without them: the app
 * then works with the songs on this phone only.
 * The publishable key is meant to be public; what it can reach is decided by supabase/schema.sql.
 */
export const cloudConfig = readConfig(
  process.env.EXPO_PUBLIC_SUPABASE_URL,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
);

function readConfig(url = '', key = ''): { url: string; key: string } | null {
  return url && key ? { url: url.replace(/\/+$/, ''), key } : null;
}
