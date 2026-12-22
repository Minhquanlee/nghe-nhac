import { StyleSheet, View } from 'react-native';

import { albumCovers, type AlbumWithSongs } from '@/library/albumSongs';

import { Cover } from './Cover';

interface AlbumCoverProps extends AlbumWithSongs {
  size: number;
  radius: number;
}

/** The picture of an album: its own, or made of the covers of its songs. */
export function AlbumCover({ album, songs, size, radius }: AlbumCoverProps) {
  const covers = albumCovers(album, songs);
  if (covers.length < 2) {
    return <Cover coverPath={covers.at(0) ?? null} size={size} radius={radius} icon="albums" />;
  }
  return (
    <View style={[styles.mosaic, { width: size, height: size, borderRadius: radius }]}>
      {covers.map((coverPath) => (
        <Cover key={coverPath} coverPath={coverPath} size={size / 2} radius={0} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  mosaic: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    overflow: 'hidden',
  },
});
