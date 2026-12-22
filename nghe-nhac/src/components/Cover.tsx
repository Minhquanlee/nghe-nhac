import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { libraryUri } from '@/library/paths';
import { colors, onColor, type Surface } from '@/theme';

import type { IconName } from './IconButton';

interface CoverProps {
  /** Relative path from the database, or null when there is no picture. */
  coverPath: string | null;
  size: number;
  radius?: number;
  surface?: Surface;
  /** Shown when there is no picture. */
  icon?: IconName;
}

/** The cover picture of a song, or a music note when it has none. */
export function Cover({
  coverPath,
  size,
  radius = 10,
  surface = 'app',
  icon = 'musical-note',
}: CoverProps) {
  const box = { width: size, height: size, borderRadius: radius };
  const onSongColor = surface === 'color';
  const fill = { backgroundColor: onSongColor ? onColor.pill : colors.coverTile };
  if (coverPath) {
    return (
      <Image
        source={{ uri: libraryUri(coverPath) }}
        style={[fill, box]}
        contentFit="cover"
        transition={200}
        accessibilityIgnoresInvertColors
      />
    );
  }
  return (
    <View style={[styles.placeholder, fill, box]}>
      <Ionicons
        name={icon}
        size={Math.round(size * 0.42)}
        color={onSongColor ? onColor.text : colors.primary}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
