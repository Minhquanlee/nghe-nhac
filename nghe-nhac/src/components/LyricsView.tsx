// Lyrics on the song's color: large white text, the sung line bright and slightly larger.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
} from 'react-native';

import type { Song } from '@/db/songsRepo';
import { findActiveLine, type LyricLine } from '@/lyrics/lrc';
import { seekTo } from '@/player/engine';
import { estimatePosition } from '@/player/position';
import { loadLyrics, useLyricsStore } from '@/stores/lyricsStore';
import { onColor, radius } from '@/theme';
import { tapFeedback } from '@/utils/haptics';

import type { IconName } from './IconButton';
import { PressableScale } from './PressableScale';

/** After the user scrolls the lyrics, wait this long before following the music again. */
const RESUME_FOLLOW_MS = 3000;
/** Where the sung line sits, as a share of the visible height from the top. */
const FOCUS_POSITION = 0.3;
/** The sung line grows a little. */
const ACTIVE_SCALE = 1.04;

type LineState = 'past' | 'active' | 'upcoming';

export function openLyricsEditor(songId: string, tab: 'search' | 'paste' | 'sync') {
  tapFeedback();
  router.push({ pathname: '/lyrics/[songId]', params: { songId, tab } });
}

/** Lyrics of the playing song: timed lyrics follow the music, plain lyrics just scroll. */
export function LyricsView({ song }: { song: Song }) {
  const lyrics = useLyricsStore((state) => state.bySong[song.id]);

  useEffect(() => {
    void loadLyrics(song);
  }, [song]);

  if (!lyrics || lyrics.status === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={onColor.text} />
        <Text style={styles.hint}>Đang tìm lời bài hát…</Text>
      </View>
    );
  }
  if (lyrics.status === 'none') {
    return (
      <Message
        icon="document-text-outline"
        title="Bài này chưa có lời"
        text="Kho lời trên mạng chưa có bản khớp với bài này. Bạn có thể tự tìm theo tên khác, hoặc dán lời vào."
        primary={{
          label: 'Tìm lời',
          icon: 'search',
          onPress: () => openLyricsEditor(song.id, 'search'),
        }}
        secondary={{
          label: 'Dán lời',
          icon: 'clipboard-outline',
          onPress: () => openLyricsEditor(song.id, 'paste'),
        }}
      />
    );
  }
  if (lyrics.status === 'error') {
    return (
      <Message
        icon="cloud-offline-outline"
        title="Không tải được lời"
        text={lyrics.message}
        primary={{
          label: 'Thử lại',
          icon: 'refresh',
          onPress: () => void loadLyrics(song, { force: true }),
        }}
        secondary={{
          label: 'Tự tìm',
          icon: 'search',
          onPress: () => openLyricsEditor(song.id, 'search'),
        }}
      />
    );
  }
  if (lyrics.status === 'plain') {
    return (
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.plainContent}
        showsVerticalScrollIndicator={false}
      >
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Canh giờ để lời chạy theo nhạc"
          onPress={() => openLyricsEditor(song.id, 'sync')}
          style={[styles.button, styles.buttonSecondary, styles.syncButton]}
        >
          <Ionicons name="timer-outline" size={16} color={onColor.text} />
          <Text style={styles.buttonSecondaryLabel}>Canh giờ để lời chạy theo nhạc</Text>
        </PressableScale>
        <Text style={styles.plainText}>{lyrics.text}</Text>
      </ScrollView>
    );
  }
  return <SyncedLyrics lines={lyrics.lines} />;
}

function SyncedLyrics({ lines }: { lines: LyricLine[] }) {
  const [activeIndex, setActiveIndex] = useState(-1);
  const { height } = useWindowDimensions();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const linePositions = useRef<number[]>([]);
  const viewportHeight = useRef(0);
  const followPausedUntil = useRef(0);
  const sungLine = useRef(-1);

  /** Brings the sung line to its place, unless the user is reading elsewhere. */
  const follow = useCallback((animated: boolean) => {
    const y = linePositions.current[Math.max(sungLine.current, 0)];
    const isReady = y !== undefined && viewportHeight.current > 0;
    if (!isReady || Date.now() < followPausedUntil.current) {
      return;
    }
    scrollRef.current?.scrollTo({
      y: Math.max(0, y - viewportHeight.current * FOCUS_POSITION),
      animated,
    });
  }, []);

  // Track the music every frame and re-render only when the sung line changes.
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const index = findActiveLine(lines, estimatePosition());
      if (index !== sungLine.current) {
        sungLine.current = index;
        setActiveIndex(index);
        follow(true);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [lines, follow]);

  const handleMeasure = useCallback(
    (index: number, y: number) => {
      linePositions.current[index] = y;
      // Opened in the middle of a song: jump to the sung line as soon as its place is known.
      if (index === sungLine.current) {
        follow(false);
      }
    },
    [follow],
  );

  const handleSeek = useCallback((time: number) => {
    tapFeedback();
    followPausedUntil.current = 0;
    seekTo(time);
  }, []);

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.fill}
      // Enough space below for the last line to reach the reading position.
      contentContainerStyle={[styles.syncedContent, { paddingBottom: height * 0.6 }]}
      showsVerticalScrollIndicator={false}
      onLayout={(event) => {
        viewportHeight.current = event.nativeEvent.layout.height;
        follow(false);
      }}
      onScrollBeginDrag={() => {
        followPausedUntil.current = Number.POSITIVE_INFINITY;
      }}
      onScrollEndDrag={() => {
        followPausedUntil.current = Date.now() + RESUME_FOLLOW_MS;
      }}
    >
      {lines.map((line, index) => {
        let state: LineState = 'upcoming';
        if (index === activeIndex) {
          state = 'active';
        } else if (index < activeIndex) {
          state = 'past';
        }
        return (
          <LyricLineRow
            key={`${index}-${line.time}`}
            index={index}
            line={line}
            state={state}
            onMeasure={handleMeasure}
            onSeek={handleSeek}
          />
        );
      })}
    </ScrollView>
  );
}

function opacityFor(state: LineState): number {
  if (state === 'active') {
    return 1;
  }
  return state === 'past' ? onColor.linePast : onColor.lineUpcoming;
}

interface LyricLineRowProps {
  index: number;
  line: LyricLine;
  state: LineState;
  onMeasure: (index: number, y: number) => void;
  onSeek: (time: number) => void;
}

/** One line; brightness and size glide when it becomes (or stops being) the sung line. */
const LyricLineRow = memo(function LyricLineRow({
  index,
  line,
  state,
  onMeasure,
  onSeek,
}: LyricLineRowProps) {
  const [scale] = useState(() => new Animated.Value(state === 'active' ? ACTIVE_SCALE : 1));
  const [opacity] = useState(() => new Animated.Value(opacityFor(state)));

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: state === 'active' ? ACTIVE_SCALE : 1,
        useNativeDriver: true,
        speed: 14,
        bounciness: 5,
      }),
      Animated.timing(opacity, { toValue: opacityFor(state), duration: 260, useNativeDriver: true }),
    ]).start();
  }, [state, scale, opacity]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${line.text || 'Nhạc dạo'}. Bấm để tua tới câu này`}
      onLayout={(event) => onMeasure(index, event.nativeEvent.layout.y)}
      onPress={() => onSeek(line.time)}
      style={styles.linePressable}
    >
      <Animated.Text style={[styles.line, { opacity, transform: [{ scale }] }]}>
        {line.text || '♪'}
      </Animated.Text>
    </Pressable>
  );
});

interface MessageAction {
  label: string;
  icon: IconName;
  onPress: () => void;
}

function Message({
  icon,
  title,
  text,
  primary,
  secondary,
}: {
  icon: IconName;
  title: string;
  text: string;
  primary: MessageAction;
  secondary: MessageAction;
}) {
  return (
    <View style={styles.center}>
      <View style={styles.messageIcon}>
        <Ionicons name={icon} size={30} color={onColor.text} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.hint}>{text}</Text>
      <View style={styles.messageActions}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={primary.label}
          onPress={primary.onPress}
          style={[styles.button, styles.buttonPrimary]}
        >
          <Ionicons name={primary.icon} size={16} color={onColor.buttonText} />
          <Text style={styles.buttonPrimaryLabel}>{primary.label}</Text>
        </PressableScale>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={secondary.label}
          onPress={secondary.onPress}
          style={[styles.button, styles.buttonSecondary]}
        >
          <Ionicons name={secondary.icon} size={16} color={onColor.text} />
          <Text style={styles.buttonSecondaryLabel}>{secondary.label}</Text>
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  syncedContent: {
    paddingTop: 32,
  },
  linePressable: {
    paddingVertical: 10,
    paddingRight: 20, // room for the sung line to grow
  },
  line: {
    color: onColor.text,
    fontSize: 30,
    fontWeight: '800',
    lineHeight: 38,
    letterSpacing: -0.4,
    transformOrigin: 'left',
  },
  plainContent: {
    paddingTop: 32,
    paddingBottom: 64,
    gap: 24,
  },
  plainText: {
    color: onColor.text,
    fontSize: 22,
    lineHeight: 36,
    fontWeight: '700',
  },
  syncButton: {
    alignSelf: 'flex-start',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 12,
  },
  messageIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: onColor.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    color: onColor.text,
    fontSize: 20,
    fontWeight: '800',
  },
  hint: {
    color: onColor.textSecondary,
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
  messageActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  buttonPrimary: {
    backgroundColor: onColor.button,
  },
  buttonSecondary: {
    backgroundColor: onColor.pill,
  },
  buttonPrimaryLabel: {
    color: onColor.buttonText,
    fontSize: 15,
    fontWeight: '700',
  },
  buttonSecondaryLabel: {
    color: onColor.text,
    fontSize: 15,
    fontWeight: '700',
  },
});
