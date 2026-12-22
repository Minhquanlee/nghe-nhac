import { makeAlbum } from '@/db/__fixtures__/makeAlbum';
import { makeSong } from '@/db/__fixtures__/makeSong';

import { albumColor, albumCovers, songsOfAlbum, visibleAlbums, withOrder } from './albumSongs';

jest.mock('@/cloud/changes', () => ({}));
jest.mock('@/color/songColor', () => ({
  songColor: ({ color, id }: { color: string | null; id: string }) => color ?? `color of ${id}`,
}));

const songs = ['a', 'b', 'c', 'd', 'e'].map((id) => makeSong(id));
const withCovers = (covers: (string | null)[]) =>
  covers.map((coverPath, i) => makeSong(String(i), { coverPath, color: `#${i}` }));

it('lists the songs in the order of the album, without those that are not here', () => {
  const album = makeAlbum('x', { songIds: ['c', 'elsewhere', 'a'] });
  expect(songsOfAlbum(album, songs)).toEqual([songs[2], songs[0]]);
});

it('changes the order of the songs that are here, and leaves the others in their places', () => {
  expect(withOrder(['a', 'b', 'c'], ['c', 'a', 'b'])).toEqual(['c', 'a', 'b']);
  expect(withOrder(['a', 'elsewhere', 'b', 'c'], ['c', 'a', 'b'])).toEqual(['c', 'elsewhere', 'a', 'b']);
  // Another phone has taken a song out and put one in.
  expect(withOrder(['a', 'c', 'new'], ['c', 'b', 'a'])).toEqual(['c', 'a', 'new']);
  expect(withOrder(['a', 'b'], [])).toEqual(['a', 'b']);
});

it('hides albums whose songs are all missing, but not empty ones', () => {
  const albums = [
    makeAlbum('full', { songIds: ['b', 'a'] }),
    makeAlbum('gone', { songIds: ['elsewhere'] }),
    makeAlbum('new'),
  ];
  expect(visibleAlbums(albums, songs)).toEqual([
    { album: albums[0], songs: [songs[1], songs[0]] },
    { album: albums[2], songs: [] },
  ]);
});

it('takes the chosen picture, four different covers of its songs, or one', () => {
  const chosen = makeAlbum('x', { coverPath: 'covers/x.jpg' });
  const plain = makeAlbum('x');
  expect(albumCovers(chosen, withCovers(['1', '2', '3', '4']))).toEqual(['covers/x.jpg']);
  expect(albumCovers(plain, withCovers(['1', null, '1', '2', '3', '4', '5']))).toEqual(['1', '2', '3', '4']);
  expect(albumCovers(plain, withCovers([null, '2', '3', '4']))).toEqual(['2']);
  expect(albumCovers(plain, withCovers([null]))).toEqual([]);
});

it('has the color of its picture, or of the song whose cover it shows', () => {
  expect(albumColor(makeAlbum('x', { color: '#abc' }), withCovers(['1']))).toBe('#abc');
  expect(albumColor(makeAlbum('x'), withCovers([null, '1']))).toBe('#1');
  expect(albumColor(makeAlbum('x'), withCovers([null, null]))).toBe('#0');
  expect(albumColor(makeAlbum('x'), [])).toBeNull();
});
