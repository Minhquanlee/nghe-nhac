import { router } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { ActionButton } from '@/components/ActionButton';
import { AlbumCover } from '@/components/AlbumCover';
import { EmptyState } from '@/components/EmptyState';
import { PressableScale } from '@/components/PressableScale';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useLibraryRefresh } from '@/components/useLibraryRefresh';
import { visibleAlbums, type AlbumWithSongs } from '@/library/albumSongs';
import { useAlbumStore } from '@/stores/albumStore';
import { useLibraryStore } from '@/stores/libraryStore';
import { colors } from '@/theme';
import { selectionFeedback } from '@/utils/haptics';

const SIDE = 20;
const GAP = 16;
const TABLET_WIDTH = 600;

export default function AlbumsScreen() {
  const albums = useAlbumStore((state) => state.albums);
  const songs = useLibraryStore((state) => state.songs);
  const shown = useMemo(() => visibleAlbums(albums, songs), [albums, songs]);
  const refreshControl = useLibraryRefresh();
  const { width } = useWindowDimensions();
  const columns = width < TABLET_WIDTH ? 2 : 4;
  const size = (width - 2 * SIDE - (columns - 1) * GAP) / columns;

  return (
    <FlatList
      key={columns}
      style={styles.list}
      numColumns={columns}
      data={shown}
      keyExtractor={({ album }) => album.id}
      renderItem={({ item }) => <AlbumTile item={item} size={size} />}
      columnWrapperStyle={styles.row}
      contentContainerStyle={shown.length === 0 ? styles.emptyContent : styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl}
      ListHeaderComponent={
        <ScreenHeader
          title="Album"
          subtitle={shown.length > 0 ? `${shown.length} album` : undefined}
        >
          <ActionButton
            label="Tạo album"
            icon="add"
            onPress={() => {
              selectionFeedback();
              router.navigate('/album/name');
            }}
          />
        </ScreenHeader>
      }
      ListEmptyComponent={
        <EmptyState
          icon="albums"
          title="Chưa có album nào"
          text="Bấm Tạo album để gom những bài bạn thích vào một chỗ. Bài nào trong file có ghi tên album sẽ được tự xếp."
        />
      }
    />
  );
}

function AlbumTile({ item, size }: { item: AlbumWithSongs; size: number }) {
  const { album, songs } = item;
  const count = `${songs.length} bài`;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`Album ${album.name}, ${count}`}
      onPress={() => {
        selectionFeedback();
        router.navigate({ pathname: '/albums/[albumId]', params: { albumId: album.id } });
      }}
      pressedScale={0.97}
      style={{ width: size }}
    >
      <AlbumCover album={album} songs={songs} size={size} radius={16} />
      <View style={styles.tileText}>
        <Text style={styles.name} numberOfLines={1}>
          {album.name}
        </Text>
        <Text style={styles.count}>{count}</Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  content: {
    paddingBottom: 20,
    gap: GAP,
  },
  emptyContent: {
    flexGrow: 1,
  },
  row: {
    gap: GAP,
    paddingHorizontal: SIDE,
  },
  tileText: {
    gap: 2,
    paddingTop: 10,
    paddingHorizontal: 2,
  },
  name: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  count: {
    color: colors.textSecondary,
    fontSize: 13,
  },
});
