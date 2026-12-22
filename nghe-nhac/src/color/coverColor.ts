import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { decode } from 'jpeg-js';

import { backgroundFor, pickDominantColor } from './palette';

/** Covers are shrunk natively to this many pixels a side, so reading them in JS is instant. */
const SAMPLE_SIZE = 32;

/** Background color for a cover picture, or null when it is only black, white or transparent. */
export async function extractCoverColor(coverUri: string): Promise<string | null> {
  const image = await ImageManipulator.manipulate(coverUri)
    .resize({ width: SAMPLE_SIZE, height: SAMPLE_SIZE })
    .renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 1 });
  const sample = new File(saved.uri);
  try {
    const { data } = decode(await sample.bytes(), { useTArray: true });
    const color = pickDominantColor(data);
    return color ? backgroundFor(color) : null;
  } finally {
    sample.delete();
  }
}
