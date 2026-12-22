// Tick the songs that belong in an album.
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View, type ListRenderItemInfo } from 'react-native';

import { Cover } from '@/components/Cover';
import { EmptyState } from '@/components/EmptyState';
import { ModalScreen } from '@/components/ModalScreen';
import { SearchField } from '@/components/SearchField';
import { ToggleRow } from '@/components/ToggleRow';
import type { Song } from '@/db/songsRepo';
import { searchSongs } from '@/library/search';
import { toggleInAlbum, useAlbumStore } from '@/stores/albumStore';
import { useLibraryStore } from '@/stores/libraryStore';
import { selectionFeedback } from '@/utils/haptics';
import { UNKNOWN_ARTIST } from '@/utils/names';
import { showError } from '@/utils/showError';

export default function AddSongsScreen() {
  const { albumId } = useLocalSearchParams<{ albumId: string }>();
  const album = useAlbumStore((state) => state.albums.find(({ id }) => id === albumId));
  const songs = useLibraryStore((state) => state.songs);
  const [query, setQuery] = useState('');
  const found = useMemo(() => searchSongs(songs, query), [songs, query]);
  const chosen = useMemo(() => new Set(album?.songIds), [album]);

  const toggle = useCallback(
    (songId: string) => {
      selectionFeedback();
      toggleInAlbum(albumId, songId).catch((error: unknown) =>
        showError('Chưa lưu được album', error),
      );
    },
    [albumId],
  );
  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<Song>) => (
      <SongChoice song={item} selected={chosen.has(item.id)} onToggle={toggle} />
    ),
    [chosen, toggle],
  );

  return (
    <ModalScreen
      title="Thêm bài hát"
      subtitle={album ? `Vào album ${album.name}` : undefined}
      isDone
      isList
    >
      <View style={styles.search}>
        <SearchField value={query} onChangeText={setQuery} placeholder="Tìm bài hát, ca sĩ" />
      </View>
      <FlatList
        data={found}
        keyExtractor={(song) => song.id}
        renderItem={renderItem}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          songs.length === 0 ? (
            <EmptyState
              icon="musical-notes"
              title="Chưa có bài nào"
              text="Hãy thêm nhạc ở mục Bài hát trước, rồi quay lại đây."
            />
          ) : (
            <EmptyState
              icon="search"
              title="Không tìm thấy"
              text={`Không có bài nào khớp với “${query.trim()}”.`}
            />
          )
        }
      />
    </ModalScreen>
  );
}

interface SongChoiceProps {
  song: Song;
  selected: boolean;
  onToggle: (songId: string) => void;
}

function SongChoice({ song, selected, onToggle }: SongChoiceProps) {
  const { coverPath } = song;
  const picture = useMemo(() => <Cover coverPath={coverPath} size={48} radius={10} />, [coverPath]);
  return (
    <ToggleRow
      id={song.id}
      picture={picture}
      title={song.title}
      subtitle={song.artist ?? UNKNOWN_ARTIST}
      selected={selected}
      onToggle={onToggle}
    />
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 10,
  },
  list: {
    flexGrow: 1,
    paddingBottom: 40,
  },
});
