import { create } from 'zustand';

import type { SyncProgress, SyncResult } from '@/cloud/sync';
import { getDatabase } from '@/db/database';
import { getSetting, setSetting } from '@/db/settingsRepo';

const WIFI_ONLY_KEY = 'upload_on_wifi_only';

interface SyncState {
  isRunning: boolean;
  /** The song being sent, or null when no song is being sent. */
  progress: SyncProgress | null;
  /** Outcome of the last sync that finished, and when that was. */
  result: SyncResult | null;
  finishedAt: number | null;
  /** Why the last sync did not finish. */
  error: string | null;
  /** Songs are only sent over Wi-Fi, to save mobile data. */
  wifiOnly: boolean;
}

const NOTHING_YET = { isRunning: false, progress: null, result: null, finishedAt: null, error: null };

export const useSyncStore = create<SyncState>()(() => ({ ...NOTHING_YET, wifiOnly: true }));

export function resetSyncState(): void {
  useSyncStore.setState(NOTHING_YET);
}

export async function restoreWifiOnly(): Promise<void> {
  const saved = await getSetting(await getDatabase(), WIFI_ONLY_KEY);
  useSyncStore.setState({ wifiOnly: saved !== 'no' });
}

export async function setWifiOnly(wifiOnly: boolean): Promise<void> {
  useSyncStore.setState({ wifiOnly });
  await setSetting(await getDatabase(), WIFI_ONLY_KEY, wifiOnly ? 'yes' : 'no');
}
