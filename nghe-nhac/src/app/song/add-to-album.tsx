// Tick the albums a song belongs in.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { AlbumCover } from '@/components/AlbumCover';
import { ModalScreen } from '@/components/ModalScreen';
import { ToggleRow } from '@/components/ToggleRow';
import { visibleAlbums } from '@/library/albumSongs';
import { toggleInAlbum, useAlbumStore } from '@/stores/albumStore';
import { useLibraryStore } from '@/stores/libraryStore';
import { colors } from '@/theme';
import { selectionFeedback } from '@/utils/haptics';
import { showError } from '@/utils/showError';

export default function AddToAlbumScreen() {
  const { songId } = useLocalSearchParams<{ songId: string }>();
  const albums = useAlbumStore((state) => state.albums);
  const songs = useLibraryStore((state) => state.songs);
  const shown = useMemo(() => visibleAlbums(albums, songs), [albums, songs]);
  const song = songs.find(({ id }) => id === songId);

  function toggle(albumId: string) {
    selectionFeedback();
    toggleInAlbum(albumId, songId).catch((error: unknown) =>
      showError('Chưa lưu được album', error),
    );
  }

  return (
    <ModalScreen title="Thêm vào album" subtitle={song?.title} isDone isList>
      <FlatList
        data={shown}
        keyExtractor={({ album }) => album.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={<NewAlbumRow songId={songId} />}
        renderItem={({ item }) => (
          <ToggleRow
            id={item.album.id}
            picture={<AlbumCover album={item.album} songs={item.songs} size={52} radius={12} />}
            title={item.album.name}
            subtitle={`${item.songs.length} bài`}
            selected={item.album.songIds.includes(songId)}
            onToggle={toggle}
          />
        )}
      />
    </ModalScreen>
  );
}

function NewAlbumRow({ songId }: { songId: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Tạo album mới"
      onPress={() => {
        selectionFeedback();
        router.navigate({ pathname: '/album/name', params: { songId } });
      }}
      style={({ pressed }) => [styles.newAlbum, pressed && styles.pressed]}
    >
      <View style={styles.plus}>
        <Ionicons name="add" size={28} color={colors.primary} />
      </View>
      <Text style={styles.newLabel}>Tạo album mới</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingTop: 8,
    paddingBottom: 40,
  },
  newAlbum: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginHorizontal: 12,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 14,
  },
  pressed: {
    backgroundColor: colors.cardPressed,
  },
  plus: {
    width: 52,
    height: 52,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newLabel: {
    flex: 1,
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
  },
});
