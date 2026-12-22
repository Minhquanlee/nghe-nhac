// What an album shows: its songs that are here, its picture and its color.
import { songColor } from '@/color/songColor';
import type { Album } from '@/db/albumsRepo';
import type { Song } from '@/db/songsRepo';

export interface AlbumWithSongs {
  album: Album;
  /** In album order, without songs that have not reached this phone. */
  songs: Song[];
}

/** A picture made of covers needs this many different ones. */
const MOSAIC_TILES = 4;

export function songsOfAlbum(album: Album, songs: readonly Song[]): Song[] {
  return pick(album.songIds, byId(songs));
}

/** Puts the songs in `order` into that order. Songs that are not in it keep their places. */
export function withOrder(songIds: readonly string[], order: readonly string[]): string[] {
  const moved = order.filter((id) => songIds.includes(id));
  const places = new Set(moved);
  let next = 0;
  return songIds.map((id) => (places.has(id) ? moved[next++] : id));
}

/** The albums to show. One whose songs are all missing would only look broken. */
export function visibleAlbums(albums: readonly Album[], songs: readonly Song[]): AlbumWithSongs[] {
  const library = byId(songs);
  return albums
    .map((album) => ({ album, songs: pick(album.songIds, library) }))
    .filter((item) => item.songs.length > 0 || item.album.songIds.length === 0);
}

/** The picture of an album: the chosen one, four covers of its songs, the first cover, or none. */
export function albumCovers(album: Album, songs: readonly Song[]): string[] {
  if (album.coverPath) {
    return [album.coverPath];
  }
  const covers = new Set(songs.map((song) => song.coverPath).filter((path) => path !== null));
  return [...covers].slice(0, covers.size < MOSAIC_TILES ? 1 : MOSAIC_TILES);
}

/** Null for an album without songs or a picture. */
export function albumColor(album: Album, songs: readonly Song[]): string | null {
  const song = songs.find(({ coverPath }) => coverPath) ?? songs.at(0);
  return album.color ?? (song ? songColor(song) : null);
}

function byId(songs: readonly Song[]): Map<string, Song> {
  return new Map(songs.map((song) => [song.id, song]));
}

function pick(ids: readonly string[], library: ReadonlyMap<string, Song>): Song[] {
  return ids.map((id) => library.get(id)).filter((song) => song !== undefined);
}
