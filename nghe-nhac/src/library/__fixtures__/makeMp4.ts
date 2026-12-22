// Builders for M4A files used by the mp4 and importer tests.
import { be32, concat, latin1 } from './makeId3';

type Bytes = Uint8Array | number[];

const NO_FLAGS = be32(0);
const UTF8 = 1;
const UTF16 = 2;
const JPEG = 13;

export function box(type: string, ...content: Bytes[]): Uint8Array {
  const body = concat(...content);
  return concat(be32(body.length + 8), latin1(type), body);
}

/** A box whose size is written with 64 bits, as for very large files. */
export function largeBox(type: string, ...content: Bytes[]): Uint8Array {
  const body = concat(...content);
  return concat(be32(1), latin1(type), be32(0), be32(body.length + 16), body);
}

/** The header of the whole recording, with its length. */
export function movieHeader(timescale: number, duration: number, version: 0 | 1 = 0): Uint8Array {
  const times = version === 0 ? new Uint8Array(8) : new Uint8Array(16);
  const length = version === 0 ? be32(duration) : [...be32(0), ...be32(duration)];
  const rest = new Uint8Array(80); // speed, volume, picture matrix…
  return box('mvhd', [version, 0, 0, 0], times, be32(timescale), length, rest);
}

function item(type: string, kind: number, value: Uint8Array): Uint8Array {
  return box(type, box('data', be32(kind), be32(0), value));
}

export function textItem(type: string, text: string): Uint8Array {
  return item(type, UTF8, new TextEncoder().encode(text));
}

export function utf16Item(type: string, text: string): Uint8Array {
  const units = Array.from({ length: text.length }, (_, i) => text.charCodeAt(i));
  return item(type, UTF16, concat(...units.map((unit) => [unit >> 8, unit & 0xff])));
}

export function coverItem(image: Uint8Array): Uint8Array {
  return item('covr', JPEG, image);
}

/** The tag list where iTunes and most other programs put it. */
export function tagList(...items: Uint8Array[]): Uint8Array {
  const handler = box('hdlr', NO_FLAGS, NO_FLAGS, latin1('mdirappl'), new Uint8Array(9));
  return box('udta', box('meta', NO_FLAGS, handler, box('ilst', ...items)));
}

export const FILE_TYPE = box('ftyp', latin1('M4A '), be32(0), latin1('M4A mp42isom'));
