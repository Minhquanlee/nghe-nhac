// Change the order of the songs in an album.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, LayoutAnimation, StyleSheet, Text, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { IconButton } from '@/components/IconButton';
import { ModalScreen } from '@/components/ModalScreen';
import type { Song } from '@/db/songsRepo';
import { songsOfAlbum, withOrder } from '@/library/albumSongs';
import { useAlbumStore } from '@/stores/albumStore';
import { useLibraryStore } from '@/stores/libraryStore';
import { colors } from '@/theme';
import { selectionFeedback } from '@/utils/haptics';
import { UNKNOWN_ARTIST } from '@/utils/names';
import { showError } from '@/utils/showError';

const SLIDE = LayoutAnimation.create(180, 'easeInEaseOut', 'opacity');

export default function AlbumOrderScreen() {
  const { albumId } = useLocalSearchParams<{ albumId: string }>();
  const album = useAlbumStore((state) => state.albums.find(({ id }) => id === albumId));
  const library = useLibraryStore((state) => state.songs);
  /** Shown at once, while it is being saved. */
  const [order, setOrder] = useState<string[]>([]);
  const songs = album
    ? songsOfAlbum({ ...album, songIds: withOrder(album.songIds, order) }, library)
    : [];
  const last = songs.length - 1;

  function move(from: number, to: number) {
    const next = songs.map(({ id }) => id);
    next.splice(to, 0, ...next.splice(from, 1));
    selectionFeedback();
    LayoutAnimation.configureNext(SLIDE);
    setOrder(next);
    useAlbumStore
      .getState()
      .changeSongs(albumId, (songIds) => withOrder(songIds, next))
      .catch((error: unknown) => showError('Chưa lưu được album', error));
  }

  return (
    <ModalScreen
      title="Sắp xếp bài hát"
      subtitle={album ? `Trong album ${album.name}` : undefined}
      isDone
      isList
    >
      <FlatList
        data={songs}
        keyExtractor={(song) => song.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <Text style={styles.hint}>
            Bấm mũi tên để đổi chỗ. Giữ mũi tên để đưa bài lên đầu hoặc xuống cuối.
          </Text>
        }
        renderItem={({ item, index }) => (
          <SongPlace
            song={item}
            isFirst={index === 0}
            isLast={index === last}
            onUp={() => move(index, index - 1)}
            onDown={() => move(index, index + 1)}
            onTop={() => move(index, 0)}
            onBottom={() => move(index, last)}
          />
        )}
      />
    </ModalScreen>
  );
}

interface SongPlaceProps {
  song: Song;
  isFirst: boolean;
  isLast: boolean;
  onUp: () => void;
  onDown: () => void;
  onTop: () => void;
  onBottom: () => void;
}

function SongPlace({ song, isFirst, isLast, onUp, onDown, onTop, onBottom }: SongPlaceProps) {
  return (
    <View style={styles.row}>
      <Cover coverPath={song.coverPath} size={48} radius={10} />
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {song.title}
        </Text>
        <Text style={styles.artist} numberOfLines={1}>
          {song.artist ?? UNKNOWN_ARTIST}
        </Text>
      </View>
      <View style={styles.buttons}>
        <IconButton
          name="chevron-up"
          label={`Đưa ${song.title} lên trên`}
          color={colors.primary}
          disabled={isFirst}
          onPress={onUp}
          onLongPress={onTop}
        />
        <IconButton
          name="chevron-down"
          label={`Đưa ${song.title} xuống dưới`}
          color={colors.primary}
          disabled={isLast}
          onPress={onDown}
          onLongPress={onBottom}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingBottom: 40,
  },
  hint: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginHorizontal: 12,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  text: {
    flex: 1,
    gap: 3,
  },
  title: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  artist: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  buttons: {
    flexDirection: 'row',
    gap: 8,
  },
});
