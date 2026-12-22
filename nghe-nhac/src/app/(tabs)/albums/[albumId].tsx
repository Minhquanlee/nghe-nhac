import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { shade } from '@/color/palette';
import { ActionButton } from '@/components/ActionButton';
import { AlbumCover } from '@/components/AlbumCover';
import { AlbumMenuButton } from '@/components/AlbumMenuButton';
import { EmptyState } from '@/components/EmptyState';
import { IconButton } from '@/components/IconButton';
import { PlayAllButtons } from '@/components/PlayAllButtons';
import { SongList } from '@/components/SongList';
import { albumColor, songsOfAlbum, type AlbumWithSongs } from '@/library/albumSongs';
import { useAlbumStore } from '@/stores/albumStore';
import { useLibraryStore } from '@/stores/libraryStore';
import { colors, onColor, shadows } from '@/theme';
import { selectionFeedback } from '@/utils/haptics';
import { describeSongs } from '@/utils/time';

const COVER_SIZE = 200;
const TOP_BAR_HEIGHT = 48;
/** The bar at the top gets its color and the name while this part of the page scrolls by. */
const NAME_SCROLLS_AWAY = [COVER_SIZE - 20, COVER_SIZE + 40];
/** Color above the page, seen when the list is pulled down. */
const PULL_ROOM = 600;

export default function AlbumScreen() {
  const { albumId } = useLocalSearchParams<{ albumId: string }>();
  const album = useAlbumStore((state) => state.albums.find(({ id }) => id === albumId));
  const library = useLibraryStore((state) => state.songs);
  const songs = useMemo(() => (album ? songsOfAlbum(album, library) : []), [album, library]);

  useFocusEffect(
    useCallback(() => {
      if (!album) {
        router.back(); // it was deleted, here or on another phone
      }
    }, [album]),
  );

  return album ? <AlbumPage album={album} songs={songs} /> : null;
}

function AlbumPage({ album, songs }: AlbumWithSongs) {
  const color = albumColor(album, songs) ?? colors.primarySoft;
  const insets = useSafeAreaInsets();
  const [{ scrolled, onScroll }] = useState(() => {
    const y = new Animated.Value(0);
    return {
      scrolled: y.interpolate({
        inputRange: NAME_SCROLLS_AWAY,
        outputRange: [0, 1],
        extrapolate: 'clamp',
      }),
      onScroll: Animated.event([{ nativeEvent: { contentOffset: { y } } }], { useNativeDriver: true }),
    };
  });

  return (
    <View style={styles.screen}>
      <SongList
        songs={songs}
        albumId={album.id}
        onScroll={onScroll}
        header={
          <AlbumHeader album={album} songs={songs} color={color} top={insets.top + TOP_BAR_HEIGHT} />
        }
        empty={
          <EmptyState
            icon="musical-notes"
            title="Album chưa có bài nào"
            text="Bấm Thêm bài hát rồi chọn những bài bạn muốn."
          />
        }
      />
      <View style={[styles.topBar, { paddingTop: insets.top }]}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: shade(color, 0.35), opacity: scrolled },
          ]}
        />
        <View style={styles.topRow}>
          <IconButton
            name="chevron-back"
            label="Quay lại danh sách album"
            color={onColor.text}
            size={28}
            onPress={() => router.back()}
            isAtEdge
          />
          <Animated.Text style={[styles.topTitle, { opacity: scrolled }]} numberOfLines={1}>
            {album.name}
          </Animated.Text>
          <AlbumMenuButton album={album} songs={songs} />
        </View>
      </View>
    </View>
  );
}

interface AlbumHeaderProps extends AlbumWithSongs {
  color: string;
  /** Room for the bar that floats over the page. */
  top: number;
}

function AlbumHeader({ album, songs, color, top }: AlbumHeaderProps) {
  const hasSongs = songs.length > 0;
  return (
    <View style={[styles.header, { paddingTop: top }]}>
      <View style={[styles.pullRoom, { backgroundColor: color }]} />
      <LinearGradient
        colors={[color, shade(color, 0.45), colors.background]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.cover}>
        <AlbumCover album={album} songs={songs} size={COVER_SIZE} radius={18} />
      </View>
      <Text style={styles.name} accessibilityRole="header" numberOfLines={2}>
        {album.name}
      </Text>
      {hasSongs ? (
        <>
          <Text style={styles.details}>{describeSongs(songs)}</Text>
          <View style={styles.buttons}>
            <PlayAllButtons songs={songs} />
          </View>
        </>
      ) : null}
      <View style={styles.buttons}>
        <ActionButton
          label="Thêm bài hát"
          icon="add"
          variant={hasSongs ? 'secondary' : 'primary'}
          onPress={() => {
            selectionFeedback();
            router.navigate({ pathname: '/album/add-songs', params: { albumId: album.id } });
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: TOP_BAR_HEIGHT,
    paddingHorizontal: 10,
  },
  topTitle: {
    flex: 1,
    color: onColor.text,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  header: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 18,
  },
  pullRoom: {
    position: 'absolute',
    top: -PULL_ROOM,
    left: 0,
    right: 0,
    height: PULL_ROOM,
  },
  cover: {
    marginTop: 4,
    borderRadius: 18,
    backgroundColor: '#000000', // solid, so iOS can draw the shadow cheaply
    ...shadows.cover,
  },
  name: {
    marginTop: 20,
    color: onColor.text,
    fontSize: 26,
    fontWeight: '800',
    textAlign: 'center',
  },
  details: {
    marginTop: 4,
    color: onColor.textSecondary,
    fontSize: 15,
  },
  buttons: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: 12,
    marginTop: 14,
  },
});
