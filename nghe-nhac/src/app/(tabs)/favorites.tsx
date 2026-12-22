import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { PlayAllButtons } from '@/components/PlayAllButtons';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SongList } from '@/components/SongList';
import { useLibraryStore } from '@/stores/libraryStore';
import { describeSongs } from '@/utils/time';

export default function FavoritesScreen() {
  const songs = useLibraryStore((state) => state.songs);
  const favorites = useMemo(() => songs.filter((song) => song.isFavorite), [songs]);
  const hasFavorites = favorites.length > 0;

  return (
    <View style={styles.screen}>
      <SongList
        songs={favorites}
        header={
          <ScreenHeader
            title="Yêu thích"
            subtitle={hasFavorites ? describeSongs(favorites) : undefined}
          >
            {hasFavorites ? <PlayAllButtons songs={favorites} /> : null}
          </ScreenHeader>
        }
        empty={
          <EmptyState
            icon="heart"
            title="Chưa có bài yêu thích"
            text="Bấm vào trái tim ở một bài hát để thêm bài đó vào đây."
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
});
