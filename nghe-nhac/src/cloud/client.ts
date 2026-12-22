import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { getDatabase } from '@/db/database';
import { getSetting, removeSetting, setSetting } from '@/db/settingsRepo';

import { cloudConfig } from './config';
import { CloudError } from './messages';

/** A request that takes longer than this fails, so a bad connection shows up as an error. */
const TIMEOUT_MS = 20_000;

/** Keeps the session in the app's own database. */
const sessionStorage = {
  getItem: async (key: string) => getSetting(await getDatabase(), key),
  setItem: async (key: string, value: string) => setSetting(await getDatabase(), key, value),
  removeItem: async (key: string) => removeSetting(await getDatabase(), key),
};

let client: SupabaseClient | null = null;

/** The connection to the user's Supabase project, or null when it has not been set up. */
export function getSupabase(): SupabaseClient | null {
  if (!client && cloudConfig) {
    const created = createClient(cloudConfig.url, cloudConfig.key, {
      auth: {
        storage: sessionStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
      global: { fetch: fetchWithTimeout },
    });
    // Sessions last an hour and are renewed only while the app is in use.
    AppState.addEventListener('change', (state) => {
      void (state === 'active' ? created.auth.startAutoRefresh() : created.auth.stopAutoRefresh());
    });
    client = created;
  }
  return client;
}

/** The connection for something that makes no sense without it. */
export function requireSupabase(): SupabaseClient {
  const connection = getSupabase();
  if (!connection) {
    throw new CloudError('other', 'App chưa được nối với kho nhạc online.');
  }
  return connection;
}

/** True when the user has to sign in again, false when the session is only out of reach for now. */
export async function isSessionGone(): Promise<boolean> {
  const answer = await getSupabase()?.auth.getSession();
  return !answer?.data.session && !answer?.error;
}

const fetchWithTimeout: typeof fetch = async (input, init) => {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, TIMEOUT_MS);
  if (init?.signal?.aborted) {
    abort();
  }
  init?.signal?.addEventListener('abort', abort);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    init?.signal?.removeEventListener('abort', abort);
  }
};
