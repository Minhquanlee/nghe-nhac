import { Text } from 'react-native';

import { useAccountStore } from '@/stores/accountStore';

import { useSyncStatus } from './useSyncStatus';

/** Goes on after a line of text: how many songs still have to be sent, if any. */
export function SyncNote() {
  const isSignedIn = useAccountStore((state) => state.account !== null);
  const { note } = useSyncStatus();
  return isSignedIn && note ? <Text> · {note}</Text> : null;
}
