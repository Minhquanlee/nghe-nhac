import { useState } from 'react';
import { RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { checkForNews } from '@/cloud/syncRunner';
import { importInbox } from '@/library/importMusic';
import { HAS_INBOX } from '@/library/inbox';
import { useAccountStore } from '@/stores/accountStore';
import { colors } from '@/theme';

/**
 * Lets the user pull a list down to look for changes made on other phones, and for music that was
 * copied to this one.
 */
export function useLibraryRefresh() {
  const isSignedIn = useAccountStore((state) => state.account !== null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const insets = useSafeAreaInsets();

  async function refresh() {
    setIsRefreshing(true);
    await Promise.all([checkForNews(), HAS_INBOX ? importInbox() : undefined]);
    setIsRefreshing(false);
  }

  return isSignedIn || HAS_INBOX ? (
    <RefreshControl
      refreshing={isRefreshing}
      onRefresh={() => void refresh()}
      tintColor={colors.primary}
      colors={[colors.onPrimary]}
      progressBackgroundColor={colors.primary}
      progressViewOffset={insets.top} // below the notch
    />
  ) : undefined;
}
