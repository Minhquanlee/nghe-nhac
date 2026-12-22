import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { songColor } from '@/color/songColor';
import { DownloadButton } from '@/components/DownloadButton';
import { FavoriteButton } from '@/components/FavoriteButton';
import { IconButton } from '@/components/IconButton';
import { LivelyCover } from '@/components/LivelyCover';
import { PlayButton } from '@/components/PlayButton';
import { RepeatButton, ShuffleButton } from '@/components/PlayModeButtons';
import { SeekBar } from '@/components/SeekBar';
import { SkipButton } from '@/components/SkipButton';
import { SleepTimerButton } from '@/components/SleepTimerButton';
import { SongBackdrop } from '@/components/SongBackdrop';
import { SongMenuButton } from '@/components/SongMenuButton';
import { playNext, playPrevious } from '@/player/engine';
import { useLibraryStore } from '@/stores/libraryStore';
import { selectCurrentSongId, usePlayerStore } from '@/stores/playerStore';
import { colors, onColor } from '@/theme';
import { selectionFeedback, tapFeedback } from '@/utils/haptics';
import { UNKNOWN_ARTIST } from '@/utils/names';

const LARGEST_COVER = 330;
/** Room left around the cover, which sways and floats a little. */
const COVER_MARGIN = 40;

export default function PlayerScreen() {
  const currentId = usePlayerStore(selectCurrentSongId);
  const isPlaying = usePlayerStore((state) => state.isPlaying);
  const song = useLibraryStore((state) => state.songs.find((item) => item.id === currentId));
  const { width } = useWindowDimensions();
  const [stageHeight, setStageHeight] = useState(Infinity);
  const coverSize = Math.min(LARGEST_COVER, width - 2 * COVER_MARGIN, stageHeight - COVER_MARGIN);
  const color = song ? songColor(song) : colors.primarySoft;
  const [controlsTop, setControlsTop] = useState<number>();
  const isEmpty = song === undefined;

  useFocusEffect(
    useCallback(() => {
      if (isEmpty && router.canGoBack()) {
        router.back(); // the last song was deleted
      }
    }, [isEmpty]),
  );

  return (
    <View style={[styles.fill, { backgroundColor: color }]}>
      {/* Swiping down to close starts above the controls, so it never fights with the slider. */}
      <Stack.Screen options={{ gestureResponseDistance: { bottom: controlsTop } }} />
      <SongBackdrop color={color} fill="screen" />

      <SafeAreaView style={styles.fill} edges={['top', 'bottom']}>
        <View style={styles.topBar}>
          <View style={styles.topSide}>
            <IconButton
              name="chevron-down"
              label="Đóng"
              color={onColor.text}
              onPress={() => router.back()}
              isAtEdge
              size={28}
            />
          </View>
          <Text style={styles.topTitle}>Đang phát</Text>
          <View style={[styles.topSide, styles.topEnd]}>
            <IconButton
              name="chatbubble-ellipses-outline"
              label="Xem lời bài hát"
              color={onColor.text}
              onPress={() => {
                selectionFeedback();
                router.navigate('/lyrics');
              }}
            />
            {song ? <SongMenuButton song={song} size={26} surface="color" /> : null}
          </View>
        </View>

        {song ? (
          <>
            <View
              style={styles.stage}
              onLayout={(event) => setStageHeight(event.nativeEvent.layout.height)}
            >
              <LivelyCover coverPath={song.coverPath} size={coverSize} isPlaying={isPlaying} />
            </View>

            <View style={styles.infoRow}>
              <View style={styles.info}>
                <Text style={styles.title} numberOfLines={2}>
                  {song.title}
                </Text>
                <Text style={styles.artist} numberOfLines={1}>
                  {song.artist ?? UNKNOWN_ARTIST}
                </Text>
              </View>
              <View style={styles.songButtons}>
                <DownloadButton song={song} size={28} surface="color" />
                <FavoriteButton song={song} size={28} surface="color" />
              </View>
            </View>

            <View
              style={styles.bottom}
              onLayout={(event) => setControlsTop(event.nativeEvent.layout.y)}
            >
              <SeekBar />

              <View style={styles.controls}>
                <SkipButton direction="back" />
                <IconButton
                  name="play-skip-back"
                  label="Bài trước"
                  size={34}
                  color={onColor.text}
                  onPress={() => {
                    tapFeedback();
                    playPrevious();
                  }}
                />
                <PlayButton isPlaying={isPlaying} size={76} color={color} />
                <IconButton
                  name="play-skip-forward"
                  label="Bài sau"
                  size={34}
                  color={onColor.text}
                  onPress={() => {
                    tapFeedback();
                    playNext();
                  }}
                />
                <SkipButton direction="forward" />
              </View>

              <View style={styles.modes}>
                <ShuffleButton />
                <SleepTimerButton />
                <RepeatButton />
              </View>
            </View>
          </>
        ) : (
          <View style={styles.stage}>
            <Text style={styles.artist}>Chưa phát bài nào</Text>
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 4,
  },
  topSide: {
    flex: 1, // both sides as wide, so the title is in the middle
    flexDirection: 'row',
  },
  topEnd: {
    justifyContent: 'flex-end',
    gap: 4,
  },
  topTitle: {
    color: onColor.text,
    fontSize: 15,
    fontWeight: '700',
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 24,
    paddingBottom: 14,
  },
  songButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  bottom: {
    paddingHorizontal: 24,
    paddingBottom: 10,
    gap: 14,
  },
  info: {
    flex: 1,
    gap: 4,
  },
  title: {
    color: onColor.text,
    fontSize: 22,
    fontWeight: '800',
  },
  artist: {
    color: onColor.textSecondary,
    fontSize: 16,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modes: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
