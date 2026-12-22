import { concat, latin1 } from './__fixtures__/makeId3';
import {
  box,
  coverItem,
  FILE_TYPE,
  largeBox,
  movieHeader,
  tagList,
  textItem,
  utf16Item,
} from './__fixtures__/makeMp4';
import { isMp4, readMp4 } from './mp4';

const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 4, 5, 6]);
const MUSIC = box('mdat', new Uint8Array(5000).fill(7));

/** Reads a file in memory and counts the bytes that were asked for. */
function open(file: Uint8Array) {
  const reader = {
    bytesRead: 0,
    read: async (offset: number, length: number) => {
      const part = file.subarray(offset, offset + length);
      reader.bytesRead += part.length;
      return part;
    },
  };
  return reader;
}

const readTags = (...boxes: Uint8Array[]) => {
  const file = concat(...boxes);
  return readMp4(open(file).read, file.length);
};

describe('isMp4', () => {
  it('goes by the content, not by the name', () => {
    expect(isMp4(FILE_TYPE)).toBe(true);
    expect(isMp4(latin1('ID3\u0003\u0000\u0000\u0000\u0000\u0000\u0000'))).toBe(false);
    expect(isMp4(Uint8Array.from([0xff, 0xfb, 0x90, 0]))).toBe(false);
    expect(isMp4(new Uint8Array(0))).toBe(false);
  });
});

describe('readMp4', () => {
  const tags = tagList(
    textItem('©nam', 'Lạc Trôi'),
    textItem('©ART', 'Sơn Tùng M-TP'),
    textItem('aART', 'Nhiều ca sĩ'),
    textItem('©alb', 'Tuyển Tập'),
    coverItem(JPEG),
  );
  const everything = {
    title: 'Lạc Trôi',
    artist: 'Sơn Tùng M-TP',
    album: 'Tuyển Tập',
    cover: { mime: 'image/jpeg', data: JPEG },
    durationSec: 233.5,
  };

  it('reads a file as sold by the iTunes Store', async () => {
    const track = box('trak', new Uint8Array(400));
    const movie = box('moov', movieHeader(1000, 233_500), track, tags);
    await expect(readTags(FILE_TYPE, movie, box('free', new Uint8Array(20)), MUSIC)).resolves.toEqual(
      everything,
    );
  });

  it('finds the tags behind the music without reading the music', async () => {
    const movie = box('moov', movieHeader(44_100, 233.5 * 44_100), tags);
    const file = concat(FILE_TYPE, largeBox('mdat', new Uint8Array(2_000_000)), movie);
    const reader = open(file);
    await expect(readMp4(reader.read, file.length)).resolves.toEqual(everything);
    expect(reader.bytesRead).toBeLessThan(2000);
  });

  it('understands long recordings and leaves an unknown length open', async () => {
    const lengthOf = async (header: Uint8Array) =>
      (await readTags(FILE_TYPE, box('moov', header), MUSIC)).durationSec;
    await expect(lengthOf(movieHeader(600, 600 * 7200, 1))).resolves.toBe(7200);
    await expect(lengthOf(movieHeader(1000, 0))).resolves.toBeNull();
    await expect(lengthOf(movieHeader(1000, 0xffffffff))).resolves.toBeNull();
    await expect(lengthOf(movieHeader(0, 5000))).resolves.toBeNull();
  });

  it('copes with the ways other programs write tags', async () => {
    const list = box(
      'ilst',
      utf16Item('©nam', 'Đường Về'),
      textItem('©ART', '  '),
      textItem('aART', ' Nhiều ca sĩ '),
      coverItem(PNG),
    );
    // QuickTime writes 'meta' without a version, and some programs put it right into 'moov'.
    const meta = box('meta', box('hdlr', new Uint8Array(25)), list);
    const expected = {
      title: 'Đường Về',
      artist: 'Nhiều ca sĩ',
      cover: { mime: 'image/png', data: PNG },
      durationSec: null,
    };
    await expect(readTags(FILE_TYPE, box('moov', box('udta', meta)))).resolves.toEqual(expected);
    await expect(readTags(FILE_TYPE, box('moov', meta))).resolves.toEqual(expected);
  });

  it('gives up on broken files without failing', async () => {
    const nothing = { durationSec: null };
    await expect(readTags()).resolves.toEqual(nothing);
    await expect(readTags(FILE_TYPE, MUSIC)).resolves.toEqual(nothing);
    await expect(readTags(FILE_TYPE, new Uint8Array(100))).resolves.toEqual(nothing);

    const whole = concat(FILE_TYPE, box('moov', movieHeader(1000, 5000), tags));
    for (let length = 0; length < whole.length; length += 1) {
      const cut = whole.subarray(0, length);
      await expect(readMp4(open(cut).read, length)).resolves.toBeDefined();
    }
  });
});
