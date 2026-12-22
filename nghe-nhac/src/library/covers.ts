// Pictures the user chooses for songs and albums.
import { randomUUID } from 'expo-crypto';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';

import { extractCoverColor } from '@/color/coverColor';
import type { ChosenCover } from '@/db/songsRepo';
import { findAlbum, useAlbumStore } from '@/stores/albumStore';
import { findSong, useLibraryStore } from '@/stores/libraryStore';

import { deleteLibraryFile, deleteQuietly } from './files';
import { libraryUri } from './paths';

/** Fills the width of a phone, and is still quick to send. */
const COVER_SIZE = 1000;

/** Lets the user choose another picture for a song. False when the user cancels. */
export function chooseSongCover(songId: string): Promise<boolean> {
  return chooseCover(findSong(songId)?.coverPath, (cover) =>
    useLibraryStore.getState().changeCover(songId, cover),
  );
}

/** Lets the user choose a picture for an album. False when the user cancels. */
export function chooseAlbumCover(albumId: string): Promise<boolean> {
  return chooseCover(findAlbum(albumId)?.coverPath, (cover) =>
    useAlbumStore.getState().changeCover(albumId, cover),
  );
}

async function chooseCover(
  oldPath: string | null | undefined,
  save: (cover: ChosenCover) => Promise<void>,
): Promise<boolean> {
  const picked = await launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true, // the phone's own square crop
    aspect: [1, 1],
    quality: 1,
  });
  const photo = picked.assets?.[0];
  if (!photo) {
    return false;
  }
  const coverPath = `covers/${randomUUID()}.jpg`;
  try {
    await saveSquare(photo.uri, coverPath);
    await save({ coverPath, color: await extractCoverColor(libraryUri(coverPath)) });
  } catch (error) {
    deleteLibraryFile(coverPath);
    throw error;
  } finally {
    deleteQuietly(new File(photo.uri)); // a copy made for the app
  }
  if (oldPath) {
    deleteLibraryFile(oldPath);
  }
  return true;
}

/** Saves the middle of a picture as a square cover. */
async function saveSquare(uri: string, coverPath: string): Promise<void> {
  const picture = await ImageManipulator.manipulate(uri).renderAsync();
  const side = Math.min(picture.width, picture.height);
  const square = ImageManipulator.manipulate(picture).crop({
    originX: Math.floor((picture.width - side) / 2),
    originY: Math.floor((picture.height - side) / 2),
    width: side,
    height: side,
  });
  if (side > COVER_SIZE) {
    square.resize({ width: COVER_SIZE, height: COVER_SIZE });
  }
  const image = await square.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
  await new File(saved.uri).move(new File(libraryUri(coverPath)));
}
