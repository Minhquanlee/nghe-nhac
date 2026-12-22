import { describeSync, type SyncStatus } from '@/cloud/syncStatus';
import { useNetworkStore } from '@/stores/networkStore';
import { useSyncStore } from '@/stores/syncStore';

/** What the online library is doing, in words. */
export function useSyncStatus(): SyncStatus {
  const sync = useSyncStore();
  const network = useNetworkStore();
  return describeSync({ ...sync, ...network });
}
