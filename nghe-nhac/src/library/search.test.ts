import { makeSong } from '@/db/__fixtures__/makeSong';

import { searchSongs } from './search';

jest.mock('@/cloud/changes', () => ({}));

const songs = [
  makeSong('a', { title: 'Lạc Trôi', artist: 'Sơn Tùng M-TP' }),
  makeSong('b', { title: 'Nơi Này Có Anh', artist: 'Sơn Tùng M-TP', albumTag: 'm-tp M-TP' }),
  makeSong('c', { title: 'Đi Để Trở Về', artist: null, albumTag: 'Biến Thật' }),
];
const find = (query: string) => searchSongs(songs, query).map((song) => song.id);

it('finds songs by title, artist and album, with or without accents', () => {
  expect(find('lac troi')).toEqual(['a']);
  expect(find('LẠC')).toEqual(['a']);
  expect(find('son tung')).toEqual(['a', 'b']);
  expect(find('biến thật')).toEqual(['c']);
  expect(find('đi để')).toEqual(['c']);
});

it('needs every word, in any order and from any of the names', () => {
  expect(find('tùng   nơi')).toEqual(['b']);
  expect(find('tùng về')).toEqual([]);
});

it('gives the whole list back when nothing is typed', () => {
  expect(searchSongs(songs, '  ')).toBe(songs);
});
