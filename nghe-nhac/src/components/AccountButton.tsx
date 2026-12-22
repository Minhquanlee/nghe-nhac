import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';

import type { SyncStatus } from '@/cloud/syncStatus';
import { useAccountStore } from '@/stores/accountStore';
import { useSyncStore } from '@/stores/syncStore';
import { colors, radius } from '@/theme';
import { selectionFeedback } from '@/utils/haptics';

import type { IconName } from './IconButton';
import { PressableScale } from './PressableScale';
import { useSyncStatus } from './useSyncStatus';

const ICONS: Record<SyncStatus['tone'], IconName> = {
  done: 'person-circle-outline',
  busy: 'person-circle-outline',
  waiting: 'cloud-upload-outline',
  problem: 'alert-circle-outline',
};

/** Pill beside the title of the song list: sign in, or see what the online library is doing. */
export function AccountButton() {
  const isSignedIn = useAccountStore((state) => state.account !== null);
  const isSending = useSyncStore((state) => state.progress !== null);
  const status = useSyncStatus();
  const label = isSignedIn ? status.label : 'Đăng nhập';
  const color = isSignedIn && status.tone === 'problem' ? colors.warning : colors.primary;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={isSignedIn ? `Tài khoản. ${status.text}` : 'Đăng nhập hoặc đăng ký'}
      onPress={() => {
        selectionFeedback();
        router.navigate('/account');
      }}
      hitSlop={8}
      style={styles.pill}
    >
      {isSignedIn && isSending ? (
        <ActivityIndicator size="small" color={color} style={styles.spinner} />
      ) : (
        <Ionicons name={isSignedIn ? ICONS[status.tone] : ICONS.done} size={20} color={color} />
      )}
      <Text style={[styles.label, { color }]}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    paddingLeft: 8,
    paddingRight: 14,
    paddingVertical: 6,
  },
  spinner: {
    width: 20,
    height: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
