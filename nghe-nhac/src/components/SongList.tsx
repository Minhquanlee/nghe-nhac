import { router } from 'expo-router';
import { useCallback, type ComponentProps, type ReactElement } from 'react';
import { Animated, StyleSheet, type ListRenderItemInfo } from 'react-native';

import type { Song } from '@/db/songsRepo';
import { playFromList } from '@/player/engine';
import { withExplanation } from '@/player/explain';
import { useAccountStore } from '@/stores/accountStore';
import { useNetworkStore } from '@/stores/networkStore';
import { selectCurrentSongId, usePlayerStore } from '@/stores/playerStore';
import { tapFeedback } from '@/utils/haptics';

import { SongRow } from './SongRow';
import { useLibraryRefresh } from './useLibraryRefresh';

interface SongListProps {
  songs: Song[];
  /** What plays on after a tap, when that is more than the songs shown. */
  playFrom?: Song[];
  /** The album the songs are shown in, if any. */
  albumId?: string;
  /** Title area that scrolls with the list. */
  header: ReactElement;
  empty: ReactElement;
  onScroll?: ComponentProps<typeof Animated.FlatList>['onScroll'];
}

/**
 * A list of songs; tapping one plays this list from that song and opens Now Playing. Pulling it
 * down looks for changes made on other phones.
 */
export function SongList(props: SongListProps) {
  const { songs, playFrom = songs, albumId, header, empty, onScroll } = props;
  const currentId = usePlayerStore(selectCurrentSongId);
  const preparingId = usePlayerStore((state) => state.preparingId);
  const isSignedIn = useAccountStore((state) => state.account !== null);
  const isOnline = useNetworkStore((state) => state.isOnline);
  const refreshControl = useLibraryRefresh();
  const canStream = isSignedIn && isOnline;

  const handlePress = useCallback(
    async (song: Song) => {
      tapFeedback();
      if (await withExplanation(playFromList(playFrom, song.id))) {
        router.navigate('/player');
      }
    },
    [playFrom],
  );
  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<Song>) => (
      <SongRow
        song={item}
        active={item.id === currentId}
        loading={item.id === preparingId}
        available={item.isDownloaded || canStream}
        showDownloaded={isSignedIn && item.inCloud && item.isDownloaded}
        albumId={albumId}
        onPress={handlePress}
      />
    ),
    [albumId, canStream, currentId, handlePress, isSignedIn, preparingId],
  );

  return (
    <Animated.FlatList
      style={styles.list}
      data={songs}
      keyExtractor={(song) => song.id}
      renderItem={renderItem}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      contentContainerStyle={songs.length === 0 ? styles.emptyContent : styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      onScroll={onScroll}
      refreshControl={refreshControl}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  content: {
    paddingBottom: 16,
  },
  emptyContent: {
    flexGrow: 1,
  },
});
