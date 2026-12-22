import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { shownName } from '@/cloud/profile';
import type { SyncStatus } from '@/cloud/syncStatus';
import { useAccountStore, type Account } from '@/stores/accountStore';
import { colors, radius } from '@/theme';
import { selectionFeedback } from '@/utils/haptics';

import { Avatar } from './Avatar';
import { PressableScale } from './PressableScale';
import { useSyncStatus } from './useSyncStatus';

const AVATAR_SIZE = 28;

/** Pill beside the title of the song list: who is signed in, or the way to do so. */
export function AccountButton() {
  const account = useAccountStore((state) => state.account);
  const status = useSyncStatus();

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={
        account
          ? `Tài khoản của ${shownName(account)}. ${status.text}`
          : 'Đăng nhập hoặc đăng ký'
      }
      onPress={() => {
        selectionFeedback();
        router.navigate('/account');
      }}
      hitSlop={8}
      containerStyle={styles.container}
      style={[styles.pill, account && styles.signedIn]}
    >
      {account ? (
        <Picture account={account} status={status} />
      ) : (
        <Ionicons name="person-circle-outline" size={20} color={colors.primary} />
      )}
      <Text style={styles.label} numberOfLines={1}>
        {account ? shownName(account) : 'Đăng nhập'}
      </Text>
    </PressableScale>
  );
}

/** The user's picture, with a sign when songs are on their way or something is wrong. */
function Picture({ account, status }: { account: Account; status: SyncStatus }) {
  const isProblem = status.tone === 'problem';
  return (
    <View>
      <Avatar account={account} size={AVATAR_SIZE} />
      {isProblem || status.note ? (
        <View style={[styles.sign, isProblem && styles.problem]}>
          <Ionicons name={isProblem ? 'alert' : 'arrow-up'} size={9} color={colors.onPrimary} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    // A long name is cut off before the title of the screen has to make room.
    flexShrink: 20,
    maxWidth: 200,
  },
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
  signedIn: {
    gap: 8,
    paddingLeft: 4,
    paddingVertical: 4,
  },
  label: {
    flexShrink: 1,
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  sign: {
    position: 'absolute',
    right: -3,
    bottom: -2,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.primary,
    borderWidth: 1.5,
    borderColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  problem: {
    backgroundColor: colors.warning,
  },
});
