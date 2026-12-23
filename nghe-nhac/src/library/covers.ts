// Pictures the user chooses for songs and albums.
import { randomUUID } from 'expo-crypto';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';

import { extractCoverColor } from '@/color/coverColor';
import type { ChosenCover } from '@/db/songsRepo';
import { findAlbum, useAlbumStore } from '@/stores/albumStore';
import { findSong, useLibraryStore } from '@/stores/libraryStore';
import { inTime } from '@/utils/inTime';

import { deleteLibraryFile, deleteQuietly } from './files';
import { libraryUri } from './paths';

/** Fills the width of a phone, and is still quick to send. */
const COVER_SIZE = 1000;

/**
 * Work on pictures takes an instant. But it has the lowest priority on the iPhone, which may put it
 * off for minutes, for example to save the battery. The user does not wait for that.
 */
const PATIENCE_MS = 3000;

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
  const coverPath = `covers/${randomUUID()}.jpg`;
  if (!(await pickSquarePicture(coverPath, COVER_SIZE))) {
    return false;
  }
  try {
    const color = await inTime(extractCoverColor(libraryUri(coverPath)), PATIENCE_MS);
    await save({ coverPath, color: color ?? null });
  } catch (error) {
    deleteLibraryFile(coverPath);
    throw error;
  }
  if (oldPath) {
    deleteLibraryFile(oldPath);
  }
  return true;
}

/** Lets the user choose a picture and keeps it as a square. False when the user cancels. */
export async function pickSquarePicture(path: string, largestSide: number): Promise<boolean> {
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
  try {
    const making = makeSquare(photo.uri, largestSide);
    const square = await inTime(making, PATIENCE_MS);
    if (square) {
      await new File(square).move(new File(libraryUri(path)));
    } else {
      // As the phone has cut it. That may not be a square, but only its middle is shown.
      await new File(photo.uri).copy(new File(libraryUri(path)));
      making.then((tooLate) => deleteQuietly(new File(tooLate))).catch(() => undefined);
    }
  } catch (error) {
    deleteLibraryFile(path);
    throw error;
  } finally {
    deleteQuietly(new File(photo.uri)); // a copy made for the app
  }
  return true;
}

/** Makes a file with the middle of a picture as a square. */
async function makeSquare(uri: string, largestSide: number): Promise<string> {
  const picture = await ImageManipulator.manipulate(uri).renderAsync();
  const side = Math.min(picture.width, picture.height);
  const square = ImageManipulator.manipulate(picture).crop({
    originX: Math.floor((picture.width - side) / 2),
    originY: Math.floor((picture.height - side) / 2),
    width: side,
    height: side,
  });
  if (side > largestSide) {
    square.resize({ width: largestSide, height: largestSide });
  }
  const image = await square.renderAsync();
  return (await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 })).uri;
}
