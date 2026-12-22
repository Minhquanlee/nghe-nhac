// Builders for ID3 tags and MPEG frames used by the id3 tests.
export type Encoding = 'latin1' | 'utf16' | 'utf16be' | 'utf8';

const ENCODING_BYTE: Record<Encoding, number> = { latin1: 0, utf16: 1, utf16be: 2, utf8: 3 };

export function concat(...parts: (Uint8Array | number[])[]): Uint8Array {
  const arrays = parts.map((part) => (part instanceof Uint8Array ? part : Uint8Array.from(part)));
  const out = new Uint8Array(arrays.reduce((total, array) => total + array.length, 0));
  let offset = 0;
  for (const array of arrays) {
    out.set(array, offset);
    offset += array.length;
  }
  return out;
}

export function latin1(text: string): Uint8Array {
  return Uint8Array.from(text, (char) => char.charCodeAt(0) & 0xff);
}

function utf16(text: string, littleEndian: boolean): Uint8Array {
  const out = new Uint8Array(text.length * 2);
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    out[i * 2] = littleEndian ? unit & 0xff : unit >> 8;
    out[i * 2 + 1] = littleEndian ? unit >> 8 : unit & 0xff;
  }
  return out;
}

function encodeText(text: string, encoding: Encoding): Uint8Array {
  switch (encoding) {
    case 'latin1':
      return latin1(text);
    case 'utf16':
      return concat([0xff, 0xfe], utf16(text, true));
    case 'utf16be':
      return utf16(text, false);
    case 'utf8':
      return new TextEncoder().encode(text);
  }
}

function terminator(encoding: Encoding): number[] {
  return encoding === 'utf16' || encoding === 'utf16be' ? [0, 0] : [0];
}

export function textFrameData(text: string, encoding: Encoding): Uint8Array {
  return concat([ENCODING_BYTE[encoding]], encodeText(text, encoding));
}

export function apicFrameData(options: {
  mime: string;
  pictureType: number;
  image: Uint8Array;
  description?: string;
  descriptionEncoding?: Encoding;
}): Uint8Array {
  const encoding = options.descriptionEncoding ?? 'latin1';
  return concat(
    [ENCODING_BYTE[encoding]],
    latin1(options.mime),
    [0],
    [options.pictureType],
    encodeText(options.description ?? '', encoding),
    terminator(encoding),
    options.image,
  );
}

/** ID3v2.2 PIC frame: 3-letter image format instead of a MIME type. */
export function picFrameData(format: string, pictureType: number, image: Uint8Array): Uint8Array {
  return concat([0], latin1(format), [pictureType], [0], image);
}

export interface Frame {
  id: string;
  data: Uint8Array;
}

function syncsafe(value: number): number[] {
  return [(value >> 21) & 0x7f, (value >> 14) & 0x7f, (value >> 7) & 0x7f, value & 0x7f];
}

export function be32(value: number): number[] {
  return [(value >>> 24) & 0xff, (value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

function be24(value: number): number[] {
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

/** Inserts a 0x00 after every 0xFF, which is valid ID3 unsynchronisation. */
function unsynchronise(bytes: Uint8Array): Uint8Array {
  const out: number[] = [];
  for (const byte of bytes) {
    out.push(byte);
    if (byte === 0xff) {
      out.push(0);
    }
  }
  return Uint8Array.from(out);
}

export function buildTag(options: {
  version: 2 | 3 | 4;
  frames: Frame[];
  padding?: number;
  unsync?: boolean;
  plainFrameSizes?: boolean;
  footer?: boolean;
  extendedHeader?: boolean;
}): Uint8Array {
  const { version } = options;
  const frames = options.frames.map((frame) => {
    if (version === 2) {
      return concat(latin1(frame.id), be24(frame.data.length), frame.data);
    }
    const size =
      version === 4 && !options.plainFrameSizes ? syncsafe(frame.data.length) : be32(frame.data.length);
    return concat(latin1(frame.id), size, [0, 0], frame.data);
  });

  // ID3v2.3 extended header: 4-byte size (excluding itself), 2 flag bytes, 4-byte padding size.
  const extended = options.extendedHeader ? [0, 0, 0, 6, 0, 0, 0, 0, 0, 0] : [];
  let body = concat(extended, ...frames, new Uint8Array(options.padding ?? 0));
  if (options.unsync) {
    body = unsynchronise(body);
  }

  let flags = 0;
  if (options.unsync) flags |= 0x80;
  if (options.extendedHeader) flags |= 0x40;
  if (options.footer) flags |= 0x10;

  const footer = options.footer ? concat(latin1('3DI'), [version, 0, flags], syncsafe(body.length)) : [];
  return concat(latin1('ID3'), [version, 0, flags], syncsafe(body.length), body, footer);
}

/**
 * One MPEG Layer III frame, optionally carrying a Xing/Info or VBRI header. It is as long as
 * frames of 128 kbps (index 9 of version 1) or 64 kbps (index 8 of version 2) are.
 */
export function mpegFrame(options: {
  version: 1 | 2;
  bitrateIndex: number;
  sampleRateIndex?: number;
  mono?: boolean;
  xingFrames?: number;
  xingTag?: 'Xing' | 'Info';
  vbriFrames?: number;
}): Uint8Array {
  const frame = new Uint8Array(options.version === 1 ? 417 : 208);
  const versionBits = options.version === 1 ? 0xfb : 0xf3; // sync, version, Layer III, no CRC
  frame.set(
    [
      0xff,
      versionBits,
      (options.bitrateIndex << 4) | ((options.sampleRateIndex ?? 0) << 2),
      options.mono ? 0xc0 : 0x00,
    ],
    0,
  );

  const sideInfo = options.version === 1 ? (options.mono ? 17 : 32) : options.mono ? 9 : 17;
  if (options.xingFrames !== undefined) {
    frame.set(latin1(options.xingTag ?? 'Xing'), 4 + sideInfo);
    frame.set(be32(1), 8 + sideInfo); // flags: frame count present
    frame.set(be32(options.xingFrames), 12 + sideInfo);
  }
  if (options.vbriFrames !== undefined) {
    frame.set(latin1('VBRI'), 36);
    frame.set(be32(options.vbriFrames), 50);
  }
  return frame;
}
