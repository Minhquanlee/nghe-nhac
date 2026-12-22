import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { initialOf, shownName } from '@/cloud/profile';
import { libraryUri } from '@/library/paths';
import type { Account } from '@/stores/accountStore';
import { colors } from '@/theme';

interface AvatarProps {
  account: Account;
  size: number;
}

/** The user's picture in a circle, or the first letter of their name. */
export function Avatar({ account, size }: AvatarProps) {
  const circle = { width: size, height: size, borderRadius: size / 2 };
  if (account.avatarPath) {
    return (
      <Image
        source={{ uri: libraryUri(account.avatarPath) }}
        style={[styles.picture, circle]}
        contentFit="cover"
        transition={200}
        accessibilityIgnoresInvertColors
      />
    );
  }
  return (
    <View style={[styles.letterCircle, circle]}>
      <Text style={[styles.letter, { fontSize: size * 0.44 }]} allowFontScaling={false}>
        {initialOf(shownName(account))}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  picture: {
    backgroundColor: colors.coverTile,
  },
  letterCircle: {
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letter: {
    color: colors.onPrimary,
    fontWeight: '800',
  },
});
