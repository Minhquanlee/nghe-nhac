// Reads the parts of an MP3's ID3v2 tag the app needs (title, artist, album, cover)
// and estimates the duration from the first MPEG audio frame.
// Pure TypeScript with no Expo imports, so it runs the same on the phone and in Jest.

import { decodeLatin1, decodeUtf16, decodeUtf8, matchesAscii, uint32 } from './binary';
import type { CoverPicture, SongTags } from './tags';

export interface Id3Result extends SongTags {
  /** Size in bytes of the whole ID3v2 tag at the start of the file, or 0 when there is none. */
  tagSize: number;
}

const HEADER_SIZE = 10;
const FRONT_COVER = 3;

type TextField = 'title' | 'artist' | 'albumArtist' | 'album';

const TEXT_FRAMES: Record<string, TextField> = {
  TIT2: 'title',
  TPE1: 'artist',
  TPE2: 'albumArtist',
  TALB: 'album',
  TT2: 'title',
  TP1: 'artist',
  TP2: 'albumArtist',
  TAL: 'album',
};

function syncsafe(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] & 0x7f) << 21) |
    ((bytes[offset + 1] & 0x7f) << 14) |
    ((bytes[offset + 2] & 0x7f) << 7) |
    (bytes[offset + 3] & 0x7f)
  );
}

function uint24(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 16) | (bytes[offset + 1] << 8) | bytes[offset + 2];
}

function hasId3Header(bytes: Uint8Array): boolean {
  return (
    bytes.length >= HEADER_SIZE &&
    matchesAscii(bytes, 0, 'ID3') &&
    bytes[3] >= 2 &&
    bytes[3] <= 4 &&
    bytes[6] < 0x80 &&
    bytes[7] < 0x80 &&
    bytes[8] < 0x80 &&
    bytes[9] < 0x80
  );
}

/** Size of the ID3v2 tag described by the first 10 bytes of a file, or 0 when there is none. */
export function readTagSize(header: Uint8Array): number {
  if (!hasId3Header(header)) {
    return 0;
  }
  const hasFooter = header[3] === 4 && (header[5] & 0x10) !== 0;
  return HEADER_SIZE + syncsafe(header, 6) + (hasFooter ? HEADER_SIZE : 0);
}

// ---- Text ----

function isUtf16(encoding: number): boolean {
  return encoding === 1 || encoding === 2;
}

function decodeString(bytes: Uint8Array, start: number, end: number, encoding: number): string {
  switch (encoding) {
    case 0:
      return decodeLatin1(bytes, start, end);
    case 1:
      if (end - start >= 2 && bytes[start] === 0xfe && bytes[start + 1] === 0xff) {
        return decodeUtf16(bytes, start + 2, end, false);
      }
      if (end - start >= 2 && bytes[start] === 0xff && bytes[start + 1] === 0xfe) {
        return decodeUtf16(bytes, start + 2, end, true);
      }
      return decodeUtf16(bytes, start, end, true);
    case 2:
      return decodeUtf16(bytes, start, end, false);
    case 3:
      return decodeUtf8(bytes, start, end);
    default:
      return '';
  }
}

/** Index of the NUL terminator (two NUL bytes for UTF-16) from start, or end when there is none. */
function findTerminator(bytes: Uint8Array, start: number, end: number, encoding: number): number {
  if (isUtf16(encoding)) {
    for (let i = start; i + 1 < end; i += 2) {
      if (bytes[i] === 0 && bytes[i + 1] === 0) {
        return i;
      }
    }
    return end;
  }
  for (let i = start; i < end; i++) {
    if (bytes[i] === 0) {
      return i;
    }
  }
  return end;
}

/** Text frame: an encoding byte, then strings separated by NUL. Returns the first one. */
function readTextFrame(data: Uint8Array): string | undefined {
  if (data.length < 2) {
    return undefined;
  }
  const encoding = data[0];
  const end = findTerminator(data, 1, data.length, encoding);
  const text = decodeString(data, 1, end, encoding).trim();
  return text || undefined;
}

// ---- Pictures ----

interface Picture {
  pictureType: number;
  cover: CoverPicture;
}

function normaliseMime(mime: string): string {
  return mime.trim().toLowerCase().includes('png') ? 'image/png' : 'image/jpeg';
}

/** Reads the description and image data that follow the picture type byte at descriptionStart. */
function readPictureData(
  data: Uint8Array,
  encoding: number,
  descriptionStart: number,
  pictureType: number,
  mime: string,
): Picture | undefined {
  const descriptionEnd = findTerminator(data, descriptionStart, data.length, encoding);
  const imageStart = descriptionEnd + (isUtf16(encoding) ? 2 : 1);
  if (imageStart >= data.length) {
    return undefined;
  }
  return { pictureType, cover: { mime: normaliseMime(mime), data: data.slice(imageStart) } };
}

/** ID3v2.3/2.4 APIC: encoding, MIME type, picture type, description, image. */
function readApic(data: Uint8Array): Picture | undefined {
  if (data.length < 4) {
    return undefined;
  }
  const mimeEnd = findTerminator(data, 1, data.length, 0);
  if (mimeEnd + 2 > data.length) {
    return undefined;
  }
  return readPictureData(data, data[0], mimeEnd + 2, data[mimeEnd + 1], decodeLatin1(data, 1, mimeEnd));
}

/** ID3v2.2 PIC: encoding, 3-letter image format, picture type, description, image. */
function readPic(data: Uint8Array): Picture | undefined {
  if (data.length < 6) {
    return undefined;
  }
  return readPictureData(data, data[0], 5, data[4], decodeLatin1(data, 1, 4));
}

// ---- Frames ----

function removeUnsynchronisation(bytes: Uint8Array): Uint8Array {
  const out = new Uint8Array(bytes.length);
  let length = 0;
  for (let i = 0; i < bytes.length; i++) {
    out[length++] = bytes[i];
    if (bytes[i] === 0xff && bytes[i + 1] === 0x00) {
      i += 1;
    }
  }
  return out.subarray(0, length);
}

function isFrameId(bytes: Uint8Array, offset: number, length: number): boolean {
  if (offset + length > bytes.length) {
    return false;
  }
  for (let i = 0; i < length; i++) {
    const char = bytes[offset + i];
    const isUpper = char >= 0x41 && char <= 0x5a;
    const isDigit = char >= 0x30 && char <= 0x39;
    if (!isUpper && !isDigit) {
      return false;
    }
  }
  return true;
}

/**
 * ID3v2.4 frame sizes should be syncsafe, but some taggers write plain integers.
 * Use whichever reading lands on the next frame, padding or the end of the tag.
 */
function readV24FrameSize(body: Uint8Array, frameStart: number): number {
  const sizeOffset = frameStart + 4;
  const syncsafeSize = syncsafe(body, sizeOffset);
  const plainSize = uint32(body, sizeOffset);
  if (syncsafeSize === plainSize) {
    return syncsafeSize;
  }
  for (let i = 0; i < 4; i++) {
    if (body[sizeOffset + i] >= 0x80) {
      return plainSize;
    }
  }
  const landsWell = (size: number) => {
    const next = frameStart + 10 + size;
    if (next > body.length) {
      return false;
    }
    return next + 10 > body.length || body[next] === 0 || isFrameId(body, next, 4);
  };
  return !landsWell(syncsafeSize) && landsWell(plainSize) ? plainSize : syncsafeSize;
}

/** Strips per-frame extras; returns null for compressed or encrypted frames, which are skipped. */
function frameContent(
  raw: Uint8Array,
  version: number,
  formatFlags: number,
  tagUnsynchronised: boolean,
): Uint8Array | null {
  if (version === 3) {
    if (formatFlags & 0xc0) {
      return null;
    }
    return formatFlags & 0x20 ? raw.subarray(1) : raw;
  }
  if (version === 4) {
    if (formatFlags & 0x0c) {
      return null;
    }
    let data = raw;
    if (formatFlags & 0x40) {
      data = data.subarray(1);
    }
    if (formatFlags & 0x01) {
      data = data.subarray(4);
    }
    if (formatFlags & 0x02 || tagUnsynchronised) {
      data = removeUnsynchronisation(data);
    }
    return data;
  }
  return raw;
}

/** Parses the ID3v2 tag at the start of the given bytes (the whole tag must be included). */
export function parseId3(bytes: Uint8Array): Id3Result {
  const tagSize = readTagSize(bytes);
  if (tagSize === 0) {
    return { tagSize: 0 };
  }

  const version = bytes[3];
  const flags = bytes[5];
  const tagUnsynchronised = (flags & 0x80) !== 0;
  let body = bytes.subarray(HEADER_SIZE, Math.min(HEADER_SIZE + syncsafe(bytes, 6), bytes.length));
  if (version < 4 && tagUnsynchronised) {
    body = removeUnsynchronisation(body);
  }

  let position = 0;
  if (flags & 0x40 && body.length >= 4) {
    position = version === 3 ? 4 + uint32(body, 0) : version === 4 ? syncsafe(body, 0) : 0;
  }

  const idLength = version === 2 ? 3 : 4;
  const headerLength = version === 2 ? 6 : 10;
  const text: Partial<Record<TextField, string>> = {};
  let picture: Picture | undefined;

  while (position + headerLength <= body.length && isFrameId(body, position, idLength)) {
    const id = decodeLatin1(body, position, position + idLength);
    let size: number;
    let formatFlags = 0;
    if (version === 2) {
      size = uint24(body, position + 3);
    } else if (version === 3) {
      size = uint32(body, position + 4);
      formatFlags = body[position + 9];
    } else {
      size = readV24FrameSize(body, position);
      formatFlags = body[position + 9];
    }

    const dataStart = position + headerLength;
    const dataEnd = dataStart + size;
    if (dataEnd > body.length) {
      break;
    }
    const data = frameContent(body.subarray(dataStart, dataEnd), version, formatFlags, tagUnsynchronised);

    if (data) {
      const field = TEXT_FRAMES[id];
      if (field && text[field] === undefined) {
        text[field] = readTextFrame(data);
      } else if (id === 'APIC' || id === 'PIC') {
        const found = id === 'APIC' ? readApic(data) : readPic(data);
        if (found && (!picture || (picture.pictureType !== FRONT_COVER && found.pictureType === FRONT_COVER))) {
          picture = found;
        }
      }
    }
    position = dataEnd;
  }

  const result: Id3Result = { tagSize };
  const artist = text.artist ?? text.albumArtist;
  if (text.title) result.title = text.title;
  if (artist) result.artist = artist;
  if (text.album) result.album = text.album;
  if (picture) result.cover = picture.cover;
  return result;
}

// ---- Duration ----

const BITRATES_MPEG1_LAYER3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const BITRATES_MPEG2_LAYER3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];

interface FrameHeader {
  sampleRate: number;
  samplesPerFrame: number;
  bitrateKbps: number;
  sideInfoSize: number;
  /** Bytes from this frame to the next one. */
  length: number;
}

function readFrameHeader(bytes: Uint8Array, offset: number): FrameHeader | null {
  if (offset + 4 > bytes.length || bytes[offset] !== 0xff || (bytes[offset + 1] & 0xe0) !== 0xe0) {
    return null;
  }
  const versionBits = (bytes[offset + 1] >> 3) & 0x03; // 3 = MPEG-1, 2 = MPEG-2, 0 = MPEG-2.5
  const layerBits = (bytes[offset + 1] >> 1) & 0x03; // 1 = Layer III
  const bitrateIndex = bytes[offset + 2] >> 4;
  const sampleRateIndex = (bytes[offset + 2] >> 2) & 0x03;
  if (versionBits === 1 || layerBits !== 1 || bitrateIndex === 15 || sampleRateIndex === 3) {
    return null;
  }

  const isMpeg1 = versionBits === 3;
  const sampleRates =
    versionBits === 3 ? [44100, 48000, 32000] : versionBits === 2 ? [22050, 24000, 16000] : [11025, 12000, 8000];
  const sampleRate = sampleRates[sampleRateIndex];
  const samplesPerFrame = isMpeg1 ? 1152 : 576;
  const bitrateKbps = (isMpeg1 ? BITRATES_MPEG1_LAYER3 : BITRATES_MPEG2_LAYER3)[bitrateIndex];
  const isPadded = (bytes[offset + 2] & 0x02) !== 0;
  const isMono = bytes[offset + 3] >> 6 === 3;
  return {
    sampleRate,
    samplesPerFrame,
    bitrateKbps,
    sideInfoSize: isMpeg1 ? (isMono ? 17 : 32) : isMono ? 9 : 17,
    length: Math.floor((samplesPerFrame * bitrateKbps * 125) / sampleRate) + (isPadded ? 1 : 0),
  };
}

/** Finds the first MP3 frame. The next one has to follow it: single matches occur in any data. */
function findFirstFrame(audio: Uint8Array): { header: FrameHeader; offset: number } | null {
  for (let offset = 0; offset + 4 <= audio.length; offset++) {
    const header = readFrameHeader(audio, offset);
    if (!header || header.length === 0) {
      continue;
    }
    const next = offset + header.length;
    const isCutOff = next + 4 > audio.length;
    if (isCutOff || readFrameHeader(audio, next)?.sampleRate === header.sampleRate) {
      return { header, offset };
    }
  }
  return null;
}

/** Whether MP3 music starts in the bytes after the tag. Other kinds of music cannot be played. */
export function isMp3(audio: Uint8Array): boolean {
  return findFirstFrame(audio) !== null;
}

/** Frame count from a Xing/Info header (VBR files, and CBR files made by LAME). */
function readXingFrames(bytes: Uint8Array, offset: number): number | null {
  if (offset + 12 > bytes.length) {
    return null;
  }
  if (!matchesAscii(bytes, offset, 'Xing') && !matchesAscii(bytes, offset, 'Info')) {
    return null;
  }
  return uint32(bytes, offset + 4) & 0x01 ? uint32(bytes, offset + 8) : null;
}

/** Frame count from a Fraunhofer VBRI header, 32 bytes after the frame header. */
function readVbriFrames(bytes: Uint8Array, frameStart: number): number | null {
  const offset = frameStart + 36;
  if (offset + 18 > bytes.length || !matchesAscii(bytes, offset, 'VBRI')) {
    return null;
  }
  return uint32(bytes, offset + 14);
}

/**
 * Estimates an MP3's duration in seconds from the bytes right after its ID3 tag.
 * `audioBytes` is the size of the audio data (file size minus the tag), used for CBR files.
 */
export function estimateDurationSec(audio: Uint8Array, audioBytes: number): number | null {
  const first = findFirstFrame(audio);
  if (!first) {
    return null;
  }
  const { header, offset } = first;
  const frames =
    readXingFrames(audio, offset + 4 + header.sideInfoSize) ?? readVbriFrames(audio, offset);
  if (frames !== null && frames > 0) {
    return (frames * header.samplesPerFrame) / header.sampleRate;
  }
  return audioBytes > 0 ? (audioBytes * 8) / (header.bitrateKbps * 1000) : null;
}
