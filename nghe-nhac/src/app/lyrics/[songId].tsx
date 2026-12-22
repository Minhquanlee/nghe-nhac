// Add or change a song's lyrics: search LRCLIB by hand, paste text, or time lines by tapping.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';

import { ActionButton } from '@/components/ActionButton';
import { ModalScreen } from '@/components/ModalScreen';
import { PressableScale } from '@/components/PressableScale';
import { SearchField } from '@/components/SearchField';
import { SegmentedControl } from '@/components/SegmentedControl';
import type { Song } from '@/db/songsRepo';
import {
  parseLrc,
  replaceWords,
  serializeLrc,
  splitLyricLines,
  type LyricLine,
} from '@/lyrics/lrc';
import { buildSearchQueries, type LyricsCandidate } from '@/lyrics/match';
import {
  createSyncSession,
  isSyncComplete,
  stampLine,
  syncedLines,
  undoStamp,
} from '@/lyrics/syncSession';
import { playSongs, seekTo, togglePlay } from '@/player/engine';
import { withExplanation } from '@/player/explain';
import { estimatePosition } from '@/player/position';
import { useLibraryStore } from '@/stores/libraryStore';
import {
  loadLyrics,
  lyricsText,
  saveLyricsFor,
  searchLyricsOnline,
  useLyricsStore,
  type LyricsState,
} from '@/stores/lyricsStore';
import { selectCurrentSongId, usePlayerStore } from '@/stores/playerStore';
import { colors, radius } from '@/theme';
import { selectionFeedback, successFeedback, tapFeedback } from '@/utils/haptics';
import { errorMessage, showError } from '@/utils/showError';
import { formatTime } from '@/utils/time';

type Tab = 'search' | 'paste' | 'sync';

const TABS = [
  { key: 'search', label: 'Tìm lời' },
  { key: 'paste', label: 'Dán lời' },
  { key: 'sync', label: 'Canh giờ' },
] as const;
/** Timed lyrics whose length differs more than this are flagged as possibly out of step. */
const LENGTH_WARNING_SEC = 10;

function readTab(value: string | undefined): Tab {
  return value === 'paste' || value === 'sync' ? value : 'search';
}

export default function LyricsEditorScreen() {
  const params = useLocalSearchParams<{ songId: string; tab?: string }>();
  const song = useLibraryStore((state) => state.songs.find((item) => item.id === params.songId));
  const existing = useLyricsStore((state) => state.bySong[params.songId]);
  const [tab, setTab] = useState<Tab>(() => readTab(params.tab));
  /** Null until there is something to edit: the lyrics may still be on their way. */
  const [draft, setDraft] = useState(() => lyricsText(existing) || null);
  const text = draft ?? lyricsText(existing);

  useEffect(() => {
    if (song) {
      void loadLyrics(song);
    }
  }, [song]);

  function openTab(next: Tab) {
    setDraft(text || null); // lyrics arriving later must not change the lines being timed
    setTab(next);
  }

  if (!song) {
    return (
      <ModalScreen title="Lời bài hát">
        <Text style={[styles.notice, styles.body]}>Không tìm thấy bài hát.</Text>
      </ModalScreen>
    );
  }

  const lines = splitLyricLines(text);
  return (
    <ModalScreen
      title="Lời bài hát"
      subtitle={song.title}
      action={
        tab === 'paste'
          ? {
              label: 'Lưu',
              onPress: () => savePasted(song, text, existing),
              disabled: lines.length === 0,
            }
          : undefined
      }
    >
      <View style={styles.tabs}>
        <SegmentedControl options={TABS} value={tab} onChange={openTab} />
      </View>

      <View style={styles.body}>
        {tab === 'search' ? <SearchTab song={song} /> : null}
        {tab === 'paste' ? (
          <PasteTab
            draft={text}
            onChange={setDraft}
            isTimed={timedLines(text, existing) !== null}
          />
        ) : null}
        {tab === 'sync' ? (
          <SyncTab key={text} song={song} lines={lines} onPaste={() => openTab('paste')} />
        ) : null}
      </View>
    </ModalScreen>
  );
}

// ---- Search ----

type SearchState =
  | { kind: 'loading' }
  | { kind: 'done'; results: LyricsCandidate[] }
  | { kind: 'error'; message: string };

async function runSearch(query: string): Promise<SearchState> {
  try {
    const results = await searchLyricsOnline(query);
    return {
      kind: 'done',
      results: results.filter((item) => !item.instrumental && (item.syncedLyrics || item.plainLyrics)),
    };
  } catch (error) {
    return { kind: 'error', message: errorMessage(error) };
  }
}

function SearchTab({ song }: { song: Song }) {
  // Start with the title alone: the broadest search gives the most versions to choose from.
  const initialQuery = useMemo(() => buildSearchQueries(song).at(-1) ?? song.title, [song]);
  const [query, setQuery] = useState(initialQuery);
  const [state, setState] = useState<SearchState>({ kind: 'loading' });

  useEffect(() => {
    let cancelled = false;
    void runSearch(initialQuery).then((result) => {
      if (!cancelled) setState(result);
    });
    return () => {
      cancelled = true;
    };
  }, [initialQuery]);

  function search() {
    const text = query.trim();
    if (!text) {
      return;
    }
    Keyboard.dismiss();
    tapFeedback();
    setState({ kind: 'loading' });
    void runSearch(text).then(setState);
  }

  function choose(candidate: LyricsCandidate) {
    const save = async () => {
      try {
        await saveLyricsFor(song, {
          lrc: candidate.syncedLyrics,
          plainText: candidate.plainLyrics ?? '',
          source: 'manual', // the user's own choice: never replaced by an automatic find
        });
        successFeedback();
        router.back();
      } catch (error) {
        showError('Không lưu được lời', error);
      }
    };
    const difference =
      song.durationSec && candidate.duration > 0 ? Math.abs(song.durationSec - candidate.duration) : 0;
    if (candidate.syncedLyrics && difference > LENGTH_WARNING_SEC) {
      Alert.alert(
        'Lời có thể chạy lệch',
        `Bản này dài ${formatTime(candidate.duration)}, bài của bạn dài ${formatTime(song.durationSec ?? 0)}. Vẫn dùng lời này? Bạn có thể canh giờ lại sau.`,
        [
          { text: 'Hủy', style: 'cancel' },
          { text: 'Vẫn dùng', onPress: () => void save() },
        ],
      );
      return;
    }
    void save();
  }

  return (
    <View style={styles.fill}>
      <View style={styles.searchRow}>
        <SearchField
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={search}
          placeholder="Tên bài, ca sĩ…"
        />
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Tìm"
          onPress={search}
          style={styles.searchButton}
        >
          <Text style={styles.searchButtonLabel}>Tìm</Text>
        </PressableScale>
      </View>

      {state.kind === 'loading' ? (
        <ActivityIndicator style={styles.loading} color={colors.primary} />
      ) : null}
      {state.kind === 'error' ? <Text style={styles.notice}>{state.message}</Text> : null}
      {state.kind === 'done' ? (
        <FlatList
          data={state.results}
          keyExtractor={(item) => String(item.id)}
          automaticallyAdjustKeyboardInsets
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.results}
          ListEmptyComponent={
            <Text style={styles.notice}>
              Không tìm thấy. Thử gõ tên bài khác, bỏ tên ca sĩ, hoặc viết không dấu.
            </Text>
          }
          renderItem={({ item }) => (
            <ResultRow
              candidate={item}
              songDuration={song.durationSec}
              onPress={() => choose(item)}
            />
          )}
        />
      ) : null}
    </View>
  );
}

function ResultRow({
  candidate,
  songDuration,
  onPress,
}: {
  candidate: LyricsCandidate;
  songDuration: number | null;
  onPress: () => void;
}) {
  const difference =
    songDuration && candidate.duration > 0 ? Math.round(candidate.duration - songDuration) : null;
  const farOff = difference !== null && Math.abs(difference) > LENGTH_WARNING_SEC;
  let lengthNote: string | null = null;
  if (difference !== null) {
    lengthNote =
      Math.abs(difference) <= 2
        ? 'Khớp độ dài bài của bạn'
        : `Lệch ${difference > 0 ? '+' : '−'}${formatTime(Math.abs(difference))} so với bài của bạn`;
  }
  const meta = [candidate.artistName, candidate.duration > 0 ? formatTime(candidate.duration) : '']
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${candidate.trackName}, ${meta}. Chọn lời này`}
      onPress={onPress}
      style={({ pressed }) => [styles.result, pressed && styles.resultPressed]}
    >
      <View style={styles.resultText}>
        <Text style={styles.resultTitle} numberOfLines={1}>
          {candidate.trackName}
        </Text>
        <Text style={styles.resultMeta} numberOfLines={1}>
          {meta}
        </Text>
        {lengthNote ? (
          <Text style={[styles.resultLength, farOff && styles.resultLengthWarning]}>{lengthNote}</Text>
        ) : null}
      </View>
      <View style={[styles.badge, candidate.syncedLyrics ? styles.badgeSynced : styles.badgePlain]}>
        <Text style={[styles.badgeLabel, candidate.syncedLyrics ? styles.badgeLabelSynced : null]}>
          {candidate.syncedLyrics ? 'Chạy theo nhạc' : 'Lời thường'}
        </Text>
      </View>
    </Pressable>
  );
}

// ---- Paste ----

/** The text with its times: its own tags, or the times of the lyrics it corrects. */
function timedLines(text: string, existing: LyricsState | undefined): LyricLine[] | null {
  const { lines } = parseLrc(text);
  if (lines.length > 0) {
    return lines;
  }
  return existing?.status === 'synced' ? replaceWords(existing.lines, text) : null;
}

/** Saves the text and closes the screen. Asks first if the lyrics would stop following the music. */
function savePasted(song: Song, text: string, existing: LyricsState | undefined): void {
  const timed = timedLines(text, existing);
  const save = async () => {
    try {
      await saveLyricsFor(song, {
        lrc: timed && serializeLrc(timed),
        plainText: timed ? timed.map((line) => line.text).join('\n') : text.trim(),
        source: 'manual',
      });
      successFeedback();
      router.back();
    } catch (error) {
      showError('Không lưu được lời', error);
    }
  };
  if (timed || existing?.status !== 'synced') {
    void save();
    return;
  }
  Alert.alert(
    'Lời sẽ không chạy theo nhạc nữa',
    'Số câu đã khác lời cũ nên mốc thời gian không còn khớp. Bạn có thể canh giờ lại ở mục Canh giờ.',
    [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Vẫn lưu', onPress: () => void save() },
    ],
  );
}

function PasteTab({
  draft,
  onChange,
  isTimed,
}: {
  draft: string;
  onChange: (text: string) => void;
  isTimed: boolean;
}) {
  return (
    <ScrollView
      style={styles.fill}
      contentContainerStyle={styles.pasteContent}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.notice}>
        {isTimed
          ? 'Lời này có mốc thời gian: lưu xong sẽ chạy theo nhạc.'
          : 'Bấm Lưu để xem lời, hoặc sang mục Canh giờ để lời chạy theo nhạc.'}
      </Text>
      <TextInput
        value={draft}
        onChangeText={onChange}
        multiline
        placeholder="Dán lời bài hát vào đây…"
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.primary}
        textAlignVertical="top"
        autoCorrect={false}
        style={styles.pasteInput}
      />
    </ScrollView>
  );
}

// ---- Tap to time ----

function SyncTab({ song, lines, onPaste }: { song: Song; lines: string[]; onPaste: () => void }) {
  const [session, setSession] = useState(() => createSyncSession(lines));
  const isCurrent = usePlayerStore((state) => selectCurrentSongId(state) === song.id);
  const isPlaying = usePlayerStore((state) => state.isPlaying);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const positions = useRef<number[]>([]);

  // Keep the next line to tap in view.
  useEffect(() => {
    const y = positions.current[Math.min(session.cursor, lines.length - 1)];
    if (y !== undefined) {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 120), animated: true });
    }
  }, [session.cursor, lines.length]);

  if (lines.length === 0) {
    return (
      <View style={styles.centered}>
        <Text style={styles.notice}>Chưa có lời để canh giờ. Hãy dán lời trước.</Text>
        <View style={styles.row}>
          <ActionButton label="Dán lời" icon="clipboard-outline" onPress={onPaste} />
        </View>
      </View>
    );
  }

  const complete = isSyncComplete(session);
  const canTap = isCurrent && isPlaying;

  function start() {
    tapFeedback();
    setSession(createSyncSession(lines));
    if (!isCurrent) {
      void withExplanation(playSongs([song], song.id));
      return;
    }
    seekTo(0);
    if (!isPlaying) {
      void withExplanation(togglePlay());
    }
  }

  function stamp() {
    tapFeedback();
    setSession((current) => stampLine(current, estimatePosition()));
  }

  function undo() {
    selectionFeedback();
    const result = undoStamp(session);
    setSession(result.session);
    if (result.seekTo !== null) {
      seekTo(result.seekTo);
    }
  }

  async function save() {
    try {
      await saveLyricsFor(song, {
        lrc: serializeLrc(syncedLines(session)),
        plainText: lines.join('\n'),
        source: 'manual',
      });
      successFeedback();
      router.back();
    } catch (error) {
      showError('Không lưu được lời', error);
    }
  }

  return (
    <View style={styles.fill}>
      <Text style={styles.notice}>
        {isCurrent
          ? 'Bấm Bắt đầu, rồi chạm nút xanh đúng lúc ca sĩ bắt đầu hát mỗi câu.'
          : 'Bấm Bắt đầu để phát bài này từ đầu và canh giờ.'}
      </Text>
      <ScrollView ref={scrollRef} style={styles.fill} contentContainerStyle={styles.syncList}>
        {lines.map((line, index) => {
          const time = session.stamps[index];
          const isNext = index === session.cursor;
          return (
            <View
              key={`${index}-${line}`}
              onLayout={(event) => {
                positions.current[index] = event.nativeEvent.layout.y;
              }}
              style={[styles.syncLine, isNext && styles.syncLineNext]}
            >
              <Text style={[styles.syncTime, time !== null && styles.syncTimeDone]}>
                {time === null ? '--:--' : formatTime(time)}
              </Text>
              <Text style={[styles.syncText, isNext && styles.syncTextNext]}>{line}</Text>
            </View>
          );
        })}
      </ScrollView>

      <View style={styles.syncControls}>
        {complete ? (
          <View style={styles.row}>
            <ActionButton label="Lưu lời đã canh giờ" icon="checkmark" onPress={() => void save()} />
          </View>
        ) : (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={`Chạm khi bắt đầu hát: ${lines[session.cursor]}`}
            accessibilityState={{ disabled: !canTap }}
            onPress={stamp}
            disabled={!canTap}
            pressedScale={0.97}
            style={[styles.stampButton, !canTap && styles.stampButtonDisabled]}
          >
            <Text style={styles.stampLabel}>Chạm khi bắt đầu hát</Text>
            <Text style={styles.stampLine} numberOfLines={1}>
              {lines[session.cursor]}
            </Text>
          </PressableScale>
        )}
        <View style={styles.row}>
          <ActionButton
            label={session.cursor === 0 ? 'Bắt đầu' : 'Làm lại'}
            icon={session.cursor === 0 ? 'play' : 'refresh'}
            variant="secondary"
            onPress={start}
          />
          <ActionButton
            label="Hoàn tác"
            icon="arrow-undo"
            variant="secondary"
            onPress={undo}
            disabled={session.cursor === 0}
          />
          <ActionButton
            label={isPlaying ? 'Dừng' : 'Tiếp'}
            icon={isPlaying ? 'pause' : 'play-forward'}
            variant="secondary"
            onPress={() => {
              tapFeedback();
              void withExplanation(togglePlay());
            }}
            disabled={!isCurrent}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: {
    marginHorizontal: 20,
    marginVertical: 12,
  },
  body: {
    flex: 1,
    paddingHorizontal: 20,
  },
  fill: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    gap: 16,
  },
  notice: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    paddingVertical: 8,
  },
  loading: {
    marginTop: 24,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 6,
  },
  searchButton: {
    height: 44, // as the field beside it
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
  },
  searchButtonLabel: {
    color: colors.onPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  results: {
    paddingBottom: 24,
  },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  resultPressed: {
    backgroundColor: colors.cardPressed,
  },
  resultText: {
    flex: 1,
    gap: 2,
  },
  resultTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  resultMeta: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  resultLength: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  resultLengthWarning: {
    color: colors.warning,
  },
  badge: {
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badgeSynced: {
    backgroundColor: colors.primary,
  },
  badgePlain: {
    backgroundColor: colors.primarySoft,
  },
  badgeLabel: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  badgeLabelSynced: {
    color: colors.onPrimary,
  },
  pasteContent: {
    gap: 8,
    paddingBottom: 24,
  },
  pasteInput: {
    minHeight: 260,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    padding: 14,
    color: colors.text,
    fontSize: 16,
    lineHeight: 24,
  },
  syncList: {
    paddingVertical: 8,
  },
  syncLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
  },
  syncLineNext: {
    backgroundColor: colors.primarySoft,
  },
  syncTime: {
    width: 48,
    color: colors.textMuted,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  syncTimeDone: {
    color: colors.primary,
    fontWeight: '700',
  },
  syncText: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: 16,
  },
  syncTextNext: {
    color: colors.text,
    fontWeight: '700',
  },
  syncControls: {
    gap: 10,
    paddingTop: 10,
    paddingBottom: 6,
  },
  stampButton: {
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    paddingVertical: 18,
    paddingHorizontal: 16,
  },
  stampButtonDisabled: {
    opacity: 0.45,
  },
  stampLabel: {
    color: colors.onPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  stampLine: {
    color: colors.onPrimary,
    fontSize: 14,
    opacity: 0.9,
  },
});
