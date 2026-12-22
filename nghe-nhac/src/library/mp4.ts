// Reads the parts of an M4A file the app needs: title, artist, album, cover and duration.
// Pure TypeScript with no Expo imports, so it runs the same on the phone and in Jest.
//
// The file is made of boxes, some of which contain more boxes:
//   moov > mvhd                          length of the recording
//   moov > udta > meta > ilst > ©nam > data   title, and the same for the other tags
import { decodeLatin1, decodeUtf16, decodeUtf8, matchesAscii, uint32 } from './binary';
import type { CoverPicture, SongTags } from './tags';

/** Reads bytes from a place in the file; fewer than asked for at its end. */
export type ReadBytes = (offset: number, length: number) => Promise<Uint8Array>;

export interface Mp4Result extends SongTags {
  /** Null when the file does not tell. */
  durationSec: number | null;
}

/** The content of a box: where it is in the file. */
interface Box {
  type: string;
  start: number;
  end: number;
}

const HEADER_SIZE = 8;
/** The size of a very large box takes another 8 bytes. */
const LARGE_HEADER_SIZE = 16;
/** Kind of text and language, in front of each value. */
const VALUE_HEADER_SIZE = 8;
const UTF16_TEXT = 2;
const UNKNOWN_DURATION = 0xffffffff;
/** Larger pictures are left out. */
const MAX_VALUE_BYTES = 16 * 1024 * 1024;

/** Recognises MP4 and M4A files by their first 8 bytes. */
export function isMp4(header: Uint8Array): boolean {
  return matchesAscii(header, 4, 'ftyp');
}

export async function readMp4(read: ReadBytes, fileSize: number): Promise<Mp4Result> {
  const movie = await findBox(read, { type: 'file', start: 0, end: fileSize }, 'moov');
  const result: Mp4Result = { durationSec: await readDuration(read, movie) };

  const items = await findTagItems(read, movie);
  const readText = async (type: string) => textOf(await readValue(read, items, type));
  const title = await readText('©nam');
  const artist = (await readText('©ART')) ?? (await readText('aART'));
  const album = await readText('©alb');
  const cover = pictureOf(await readValue(read, items, 'covr'));
  if (title) result.title = title;
  if (artist) result.artist = artist;
  if (album) result.album = album;
  if (cover) result.cover = cover;
  return result;
}

// ---- Boxes ----

/** The boxes inside a box, up to the first one of the type `last`. */
async function boxesIn(read: ReadBytes, parent: Box, last?: string): Promise<Box[]> {
  const boxes: Box[] = [];
  let position = parent.start;
  while (position + HEADER_SIZE <= parent.end) {
    const header = await read(position, LARGE_HEADER_SIZE);
    if (header.length < HEADER_SIZE) {
      break;
    }
    let headerSize = HEADER_SIZE;
    let size = uint32(header, 0);
    if (size === 1 && header.length === LARGE_HEADER_SIZE) {
      headerSize = LARGE_HEADER_SIZE;
      size = uint32(header, 8) * 0x100000000 + uint32(header, 12);
    } else if (size === 0) {
      size = parent.end - position; // up to the end
    }
    if (size < headerSize) {
      break; // broken
    }
    const type = decodeLatin1(header, 4, 8);
    const end = Math.min(position + size, parent.end);
    boxes.push({ type, start: position + headerSize, end });
    if (type === last) {
      break;
    }
    position = end;
  }
  return boxes;
}

async function findBox(read: ReadBytes, parent: Box | undefined, type: string): Promise<Box | undefined> {
  return parent && (await boxesIn(read, parent, type)).find((box) => box.type === type);
}

// ---- Tags ----

async function findTagItems(read: ReadBytes, movie: Box | undefined): Promise<Box[]> {
  const meta =
    (await findBox(read, await findBox(read, movie, 'udta'), 'meta')) ??
    (await findBox(read, movie, 'meta'));
  if (!meta) {
    return [];
  }
  // A version comes first, except in files made by QuickTime.
  const hasVersion = !matchesAscii(await read(meta.start, HEADER_SIZE), 4, 'hdlr');
  const list = await findBox(read, { ...meta, start: meta.start + (hasVersion ? 4 : 0) }, 'ilst');
  return list ? boxesIn(read, list) : [];
}

/** The first value of a tag, with its small header. */
async function readValue(
  read: ReadBytes,
  items: readonly Box[],
  type: string,
): Promise<Uint8Array | undefined> {
  const data = await findBox(
    read,
    items.find((item) => item.type === type),
    'data',
  );
  const size = data ? data.end - data.start : 0;
  return data && size > VALUE_HEADER_SIZE && size <= MAX_VALUE_BYTES
    ? read(data.start, size)
    : undefined;
}

function textOf(value: Uint8Array | undefined): string | undefined {
  if (!value) {
    return undefined;
  }
  const isUtf16 = uint32(value, 0) === UTF16_TEXT;
  const text = isUtf16
    ? decodeUtf16(value, VALUE_HEADER_SIZE, value.length, false)
    : decodeUtf8(value, VALUE_HEADER_SIZE, value.length);
  return text.trim() || undefined;
}

function pictureOf(value: Uint8Array | undefined): CoverPicture | undefined {
  if (!value) {
    return undefined;
  }
  const data = value.slice(VALUE_HEADER_SIZE);
  return { mime: matchesAscii(data, 1, 'PNG') ? 'image/png' : 'image/jpeg', data };
}

// ---- Duration ----

async function readDuration(read: ReadBytes, movie: Box | undefined): Promise<number | null> {
  const header = await findBox(read, movie, 'mvhd');
  if (!header) {
    return null;
  }
  // Version and flags, two dates, ticks per second, length in ticks. Version 1 has 64-bit
  // dates and length.
  const bytes = await read(header.start, 32);
  const isLong = bytes[0] === 1;
  if (bytes.length < (isLong ? 32 : 20)) {
    return null;
  }
  const ticksPerSecond = uint32(bytes, isLong ? 20 : 12);
  const ticks = isLong
    ? uint32(bytes, 24) * 0x100000000 + uint32(bytes, 28)
    : uint32(bytes, 16);
  const isKnown = ticks > 0 && ticksPerSecond > 0 && uint32(bytes, isLong ? 24 : 16) !== UNKNOWN_DURATION;
  return isKnown ? ticks / ticksPerSecond : null;
}
