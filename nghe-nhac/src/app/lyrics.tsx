// Full-screen lyrics of the playing song, opened from Now Playing.
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { lyricsBackground } from '@/color/palette';
import { songColor } from '@/color/songColor';
import { IconButton } from '@/components/IconButton';
import { KeepScreenOn } from '@/components/KeepScreenOn';
import { LyricsView, openLyricsEditor } from '@/components/LyricsView';
import { PlayButton } from '@/components/PlayButton';
import { SeekBar } from '@/components/SeekBar';
import { SongBackdrop } from '@/components/SongBackdrop';
import { playNext, playPrevious } from '@/player/engine';
import { useLibraryStore } from '@/stores/libraryStore';
import { useLyricsStore } from '@/stores/lyricsStore';
import { selectCurrentSongId, usePlayerStore } from '@/stores/playerStore';
import { useSleepStore } from '@/stores/sleepStore';
import { colors, onColor } from '@/theme';
import { tapFeedback } from '@/utils/haptics';
import { UNKNOWN_ARTIST } from '@/utils/names';

export default function LyricsScreen() {
  const currentId = usePlayerStore(selectCurrentSongId);
  const isPlaying = usePlayerStore((state) => state.isPlaying);
  const song = useLibraryStore((state) => state.songs.find((item) => item.id === currentId));
  const lyricsStatus = useLyricsStore((state) =>
    currentId ? state.bySong[currentId]?.status : undefined,
  );
  const sleepTimerOn = useSleepStore((state) => state.timer !== null);
  const color = lyricsBackground(song ? songColor(song) : colors.primarySoft);
  const hasLyrics = lyricsStatus === 'synced' || lyricsStatus === 'plain';

  return (
    <View style={[styles.fill, { backgroundColor: color }]}>
      {/* Reading along means not touching the screen; with a sleep timer it may turn off. */}
      {isPlaying && !sleepTimerOn ? <KeepScreenOn /> : null}
      <SongBackdrop color={color} fill="flat" />

      <SafeAreaView style={styles.fill} edges={['top', 'bottom']}>
        <View style={styles.topBar}>
          <IconButton
            name="chevron-down"
            label="Đóng lời bài hát"
            color={onColor.text}
            size={28}
            onPress={() => router.back()}
          />
          <View style={styles.heading}>
            <Text style={styles.title} numberOfLines={1}>
              {song?.title ?? 'Chưa phát bài nào'}
            </Text>
            {song ? (
              <Text style={styles.artist} numberOfLines={1}>
                {song.artist ?? UNKNOWN_ARTIST}
              </Text>
            ) : null}
          </View>
          <View style={styles.topBarEnd}>
            {song && hasLyrics ? (
              <IconButton
                name="create-outline"
                label="Sửa lời"
                color={onColor.text}
                size={24}
                onPress={() =>
                  openLyricsEditor(song.id, lyricsStatus === 'plain' ? 'paste' : 'search')
                }
              />
            ) : null}
          </View>
        </View>

        <View style={styles.lyrics}>
          {song ? <LyricsView key={song.id} song={song} /> : null}
          <View style={styles.topEdge} pointerEvents="none">
            <SongBackdrop color={color} fill="topEdge" />
          </View>
          <View style={styles.bottomEdge} pointerEvents="none">
            <SongBackdrop color={color} fill="bottomEdge" />
          </View>
        </View>

        {song ? (
          <View style={styles.controls}>
            <SeekBar />
            <View style={styles.buttons}>
              <IconButton
                name="play-skip-back"
                label="Bài trước"
                color={onColor.text}
                size={28}
                onPress={() => {
                  tapFeedback();
                  playPrevious();
                }}
              />
              <PlayButton isPlaying={isPlaying} size={60} color={color} />
              <IconButton
                name="play-skip-forward"
                label="Bài sau"
                color={onColor.text}
                size={28}
                onPress={() => {
                  tapFeedback();
                  playNext();
                }}
              />
            </View>
          </View>
        ) : null}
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
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  topBarEnd: {
    width: 40, // as wide as the close button, keeps the title centred
    alignItems: 'center',
  },
  heading: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    color: onColor.text,
    fontSize: 15,
    fontWeight: '800',
  },
  artist: {
    color: onColor.textSecondary,
    fontSize: 13,
  },
  lyrics: {
    flex: 1,
    paddingHorizontal: 24,
  },
  topEdge: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 32,
  },
  bottomEdge: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 72,
  },
  controls: {
    paddingHorizontal: 24,
    paddingBottom: 8,
    gap: 6,
  },
  buttons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 40,
  },
});
