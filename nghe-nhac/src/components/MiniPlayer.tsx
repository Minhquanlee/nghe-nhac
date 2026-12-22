import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { playNext } from '@/player/engine';
import { useLibraryStore } from '@/stores/libraryStore';
import { selectCurrentSongId, usePlayerStore } from '@/stores/playerStore';
import { useSleepStore } from '@/stores/sleepStore';
import { colors, gradients, radius, shadows } from '@/theme';
import { tapFeedback } from '@/utils/haptics';
import { UNKNOWN_ARTIST } from '@/utils/names';

import { Cover } from './Cover';
import { IconButton } from './IconButton';
import { PlayButton } from './PlayButton';
import { PressableScale } from './PressableScale';

/** Floating card above the tabs with the playing song. Hidden until something plays. */
export function MiniPlayer() {
  const currentId = usePlayerStore(selectCurrentSongId);
  const isPlaying = usePlayerStore((state) => state.isPlaying);
  const song = useLibraryStore((state) => state.songs.find((item) => item.id === currentId));
  const sleepActive = useSleepStore((state) => state.timer !== null);

  if (!song) {
    return null;
  }

  return (
    <View style={styles.wrapper}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`Đang phát ${song.title}. Mở màn hình Đang phát`}
        onPress={() => router.navigate('/player')}
        pressedScale={0.98}
        style={styles.card}
      >
        <View style={styles.inner}>
          <LinearGradient
            colors={gradients.bar}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.row}>
            <Cover coverPath={song.coverPath} size={44} radius={10} />
            <View style={styles.text}>
              <Text style={styles.title} numberOfLines={1}>
                {song.title}
              </Text>
              <View style={styles.artistRow}>
                {sleepActive ? (
                  <Ionicons
                    name="moon"
                    size={12}
                    color={colors.primary}
                    accessibilityLabel="Đang hẹn giờ ngủ"
                  />
                ) : null}
                <Text style={styles.artist} numberOfLines={1}>
                  {song.artist ?? UNKNOWN_ARTIST}
                </Text>
              </View>
            </View>
            <PlayButton
              isPlaying={isPlaying}
              size={38}
              color={colors.onPrimary}
              fill={colors.primary}
            />
            <IconButton
              name="play-skip-forward"
              label="Bài sau"
              color={colors.primary}
              onPress={() => {
                tapFeedback();
                playNext();
              }}
            />
          </View>
          <ProgressLine />
        </View>
      </PressableScale>
    </View>
  );
}

/** Thin bar that glides to each new position instead of jumping. */
function ProgressLine() {
  const progress = usePlayerStore((state) =>
    state.duration > 0 ? Math.min(state.currentTime / state.duration, 1) : 0,
  );
  const [scale] = useState(() => new Animated.Value(progress));

  useEffect(() => {
    Animated.timing(scale, {
      toValue: progress,
      duration: 250,
      easing: Easing.linear,
      useNativeDriver: true,
    }).start();
  }, [progress, scale]);

  return (
    <View style={styles.track}>
      <Animated.View style={[styles.fill, { transform: [{ scaleX: scale }] }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 8,
  },
  card: {
    borderRadius: radius.lg,
    backgroundColor: gradients.bar[1],
    ...shadows.glow,
  },
  inner: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primaryEdge,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 8,
    paddingRight: 6,
    paddingVertical: 8,
  },
  text: {
    flex: 1,
  },
  title: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  artistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  artist: {
    flexShrink: 1,
    color: colors.textSecondary,
    fontSize: 13,
  },
  track: {
    height: 3,
    backgroundColor: colors.track,
  },
  fill: {
    height: 3,
    width: '100%',
    backgroundColor: colors.primary,
    transformOrigin: 'left',
  },
});
