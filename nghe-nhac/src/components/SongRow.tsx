import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import type { Song } from '@/db/songsRepo';
import { colors } from '@/theme';
import { UNKNOWN_ARTIST } from '@/utils/names';
import { formatTime } from '@/utils/time';

import { Cover } from './Cover';
import { DownloadButton } from './DownloadButton';
import { FavoriteButton } from './FavoriteButton';
import { SongMenuButton } from './SongMenuButton';

interface SongRowProps {
  song: Song;
  /** True for the song that is playing now. */
  active: boolean;
  /** True while the song waits for its link after a tap. */
  loading: boolean;
  /** False for online songs without a connection: they are shown pale. */
  available: boolean;
  /** Marks songs of the online library that are also on this phone. */
  showDownloaded: boolean;
  /** The album the row is shown in, if any. */
  albumId?: string;
  onPress: (song: Song) => void;
}

function SongRowView(props: SongRowProps) {
  const { song, active, loading, available, showDownloaded, albumId, onPress } = props;
  const details = [song.artist ?? UNKNOWN_ARTIST];
  if (song.durationSec) {
    details.push(formatTime(song.durationSec));
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${song.title}, ${details.join(', ')}`}
      accessibilityState={{ selected: active }}
      onPress={() => onPress(song)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={!available && styles.unavailable}>
        <Cover coverPath={song.coverPath} size={52} radius={12} />
        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : null}
      </View>
      <View style={[styles.text, !available && styles.unavailable]}>
        <Text style={styles.title} numberOfLines={1}>
          {song.title}
        </Text>
        <View style={styles.detailsRow}>
          {active ? <Ionicons name="stats-chart" size={12} color={colors.primary} /> : null}
          {showDownloaded ? (
            <Ionicons
              name="arrow-down-circle"
              size={14}
              color={colors.primary}
              accessibilityLabel="Đã tải về máy"
            />
          ) : null}
          <Text style={styles.details} numberOfLines={1}>
            {details.join(' · ')}
          </Text>
        </View>
      </View>
      <View style={styles.buttons}>
        {song.isDownloaded ? null : <DownloadButton song={song} />}
        <FavoriteButton song={song} />
        <SongMenuButton song={song} albumId={albumId} />
      </View>
    </Pressable>
  );
}

export const SongRow = memo(SongRowView);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginHorizontal: 10,
    marginBottom: 6,
    paddingLeft: 10,
    paddingRight: 6,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: colors.card,
  },
  pressed: {
    backgroundColor: colors.cardPressed,
  },
  unavailable: {
    opacity: 0.45,
  },
  loading: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  text: {
    flex: 1,
    gap: 3,
  },
  buttons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  detailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  details: {
    flexShrink: 1,
    color: colors.textSecondary,
    fontSize: 13,
  },
});
