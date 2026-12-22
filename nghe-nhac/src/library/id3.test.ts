import {
  apicFrameData,
  buildTag,
  concat,
  mpegFrame,
  picFrameData,
  textFrameData,
} from './__fixtures__/makeId3';
import { estimateDurationSec, isMp3, parseId3, readTagSize } from './id3';

const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 4, 5, 6]);

describe('readTagSize', () => {
  it('returns 0 when the data does not start with an ID3v2 header', () => {
    expect(readTagSize(Uint8Array.from([0xff, 0xfb, 0x90, 0, 0, 0, 0, 0, 0, 0]))).toBe(0);
    expect(readTagSize(new Uint8Array(3))).toBe(0);
  });

  it('adds the 10-byte header to the syncsafe tag size', () => {
    const tag = buildTag({
      version: 3,
      frames: [{ id: 'TIT2', data: textFrameData('abc', 'latin1') }],
      padding: 200,
    });
    expect(readTagSize(tag)).toBe(tag.length);
  });

  it('counts the ID3v2.4 footer', () => {
    const tag = buildTag({
      version: 4,
      frames: [{ id: 'TIT2', data: textFrameData('abc', 'utf8') }],
      footer: true,
    });
    expect(readTagSize(tag)).toBe(tag.length);
  });
});

describe('parseId3', () => {
  it('returns tagSize 0 and nothing else when there is no tag', () => {
    expect(parseId3(Uint8Array.from([0xff, 0xfb, 0x90, 0x00]))).toEqual({ tagSize: 0 });
  });

  it('reads UTF-16 text frames from an ID3v2.3 tag', () => {
    const tag = buildTag({
      version: 3,
      frames: [
        { id: 'TIT2', data: textFrameData('Bài Hát Thử', 'utf16') },
        { id: 'TPE1', data: textFrameData('Ca Sĩ Ẩn Danh', 'utf16') },
        { id: 'TALB', data: textFrameData('Album Việt', 'utf16') },
      ],
      padding: 64,
    });
    expect(parseId3(tag)).toEqual({
      tagSize: tag.length,
      title: 'Bài Hát Thử',
      artist: 'Ca Sĩ Ẩn Danh',
      album: 'Album Việt',
    });
  });

  it('reads Latin-1 text frames', () => {
    const tag = buildTag({
      version: 3,
      frames: [
        { id: 'TIT2', data: textFrameData('Song', 'latin1') },
        { id: 'TPE1', data: textFrameData('Band', 'latin1') },
      ],
    });
    expect(parseId3(tag)).toMatchObject({ title: 'Song', artist: 'Band' });
  });

  it('reads UTF-8 and UTF-16BE text from an ID3v2.4 tag', () => {
    const tag = buildTag({
      version: 4,
      frames: [
        { id: 'TIT2', data: textFrameData('Đêm Trăng', 'utf8') },
        { id: 'TPE1', data: textFrameData('Nhóm Nhạc', 'utf16be') },
      ],
    });
    expect(parseId3(tag)).toMatchObject({ title: 'Đêm Trăng', artist: 'Nhóm Nhạc' });
  });

  it('reads ID3v2.4 frames whose sizes were written without syncsafe encoding', () => {
    const longTitle = 'x'.repeat(199); // 200-byte frame: plain size byte 0xC8 is not syncsafe
    const tag = buildTag({
      version: 4,
      plainFrameSizes: true,
      frames: [
        { id: 'TIT2', data: textFrameData(longTitle, 'latin1') },
        { id: 'TPE1', data: textFrameData('Artist', 'latin1') },
      ],
    });
    expect(parseId3(tag)).toMatchObject({ title: longTitle, artist: 'Artist' });
  });

  it('cuts text at the first NUL and trims trailing spaces', () => {
    const tag = buildTag({
      version: 3,
      frames: [
        { id: 'TIT2', data: textFrameData('Title\u0000Second value', 'latin1') },
        { id: 'TPE1', data: textFrameData('Artist  \u0000', 'utf16') },
      ],
    });
    expect(parseId3(tag)).toMatchObject({ title: 'Title', artist: 'Artist' });
  });

  it('uses the album artist when there is no lead artist', () => {
    const tag = buildTag({
      version: 3,
      frames: [{ id: 'TPE2', data: textFrameData('Album Artist', 'latin1') }],
    });
    expect(parseId3(tag)).toMatchObject({ artist: 'Album Artist' });
  });

  it('prefers the front cover picture', () => {
    const tag = buildTag({
      version: 3,
      frames: [
        { id: 'APIC', data: apicFrameData({ mime: 'image/png', pictureType: 0, image: PNG }) },
        { id: 'APIC', data: apicFrameData({ mime: 'image/jpeg', pictureType: 3, image: JPEG }) },
      ],
    });
    expect(parseId3(tag).cover).toEqual({ mime: 'image/jpeg', data: JPEG });
  });

  it('reads a picture that has a UTF-16 description', () => {
    const tag = buildTag({
      version: 3,
      frames: [
        {
          id: 'APIC',
          data: apicFrameData({
            mime: 'image/png',
            pictureType: 3,
            description: 'Bìa trước',
            descriptionEncoding: 'utf16',
            image: PNG,
          }),
        },
      ],
    });
    expect(parseId3(tag).cover).toEqual({ mime: 'image/png', data: PNG });
  });

  it('turns short picture formats into MIME types', () => {
    const png = buildTag({
      version: 3,
      frames: [{ id: 'APIC', data: apicFrameData({ mime: 'PNG', pictureType: 3, image: PNG }) }],
    });
    const jpg = buildTag({
      version: 3,
      frames: [{ id: 'APIC', data: apicFrameData({ mime: 'jpg', pictureType: 3, image: JPEG }) }],
    });
    expect(parseId3(png).cover?.mime).toBe('image/png');
    expect(parseId3(jpg).cover?.mime).toBe('image/jpeg');
  });

  it('reads ID3v2.2 tags', () => {
    const tag = buildTag({
      version: 2,
      frames: [
        { id: 'TT2', data: textFrameData('Old Song', 'latin1') },
        { id: 'TP1', data: textFrameData('Old Artist', 'utf16') },
        { id: 'TAL', data: textFrameData('Old Album', 'latin1') },
        { id: 'PIC', data: picFrameData('JPG', 3, JPEG) },
      ],
    });
    expect(parseId3(tag)).toEqual({
      tagSize: tag.length,
      title: 'Old Song',
      artist: 'Old Artist',
      album: 'Old Album',
      cover: { mime: 'image/jpeg', data: JPEG },
    });
  });

  it('undoes unsynchronisation in an ID3v2.3 tag', () => {
    const tag = buildTag({
      version: 3,
      unsync: true,
      frames: [
        { id: 'TIT2', data: textFrameData('Sync', 'latin1') },
        { id: 'APIC', data: apicFrameData({ mime: 'image/jpeg', pictureType: 3, image: JPEG }) },
      ],
    });
    expect(parseId3(tag)).toMatchObject({ title: 'Sync', cover: { mime: 'image/jpeg', data: JPEG } });
  });

  it('skips the ID3v2.3 extended header', () => {
    const tag = buildTag({
      version: 3,
      extendedHeader: true,
      frames: [{ id: 'TIT2', data: textFrameData('After Header', 'latin1') }],
    });
    expect(parseId3(tag)).toMatchObject({ title: 'After Header' });
  });

  it('keeps earlier frames when a later frame runs past the end of the data', () => {
    const tag = buildTag({
      version: 3,
      frames: [
        { id: 'TIT2', data: textFrameData('Good', 'latin1') },
        { id: 'TPE1', data: textFrameData('Cut off', 'latin1') },
      ],
    });
    const result = parseId3(tag.subarray(0, tag.length - 3));
    expect(result.title).toBe('Good');
    expect(result.artist).toBeUndefined();
  });
});

describe('estimateDurationSec', () => {
  it('uses the Xing frame count of a VBR file', () => {
    const frame = mpegFrame({ version: 1, bitrateIndex: 9, xingFrames: 1000 });
    expect(estimateDurationSec(frame, 5_000_000)).toBeCloseTo((1000 * 1152) / 44100, 3);
  });

  it('uses the Info header that LAME writes in CBR files', () => {
    const frame = mpegFrame({ version: 1, bitrateIndex: 9, xingFrames: 2000, xingTag: 'Info' });
    expect(estimateDurationSec(frame, 5_000_000)).toBeCloseTo((2000 * 1152) / 44100, 3);
  });

  it('finds the Xing header of a mono file', () => {
    const frame = mpegFrame({ version: 1, bitrateIndex: 9, mono: true, xingFrames: 500 });
    expect(estimateDurationSec(frame, 5_000_000)).toBeCloseTo((500 * 1152) / 44100, 3);
  });

  it('uses the VBRI frame count', () => {
    const frame = mpegFrame({ version: 1, bitrateIndex: 9, vbriFrames: 2000 });
    expect(estimateDurationSec(frame, 5_000_000)).toBeCloseTo((2000 * 1152) / 44100, 3);
  });

  it('handles MPEG-2 Layer III', () => {
    const frame = mpegFrame({ version: 2, bitrateIndex: 8, xingFrames: 1000 });
    expect(estimateDurationSec(frame, 5_000_000)).toBeCloseTo((1000 * 576) / 22050, 3);
  });

  it('falls back to the bitrate for CBR files without a header', () => {
    const frame = mpegFrame({ version: 1, bitrateIndex: 9 }); // 128 kbps
    expect(estimateDurationSec(frame, 4_000_000)).toBeCloseTo(250, 3);
  });

  it('skips junk bytes before the first frame', () => {
    const data = concat(new Uint8Array(100), mpegFrame({ version: 1, bitrateIndex: 9 }));
    expect(estimateDurationSec(data, 4_000_000)).toBeCloseTo(250, 3);
  });

  it('is not fooled by data that looks like a frame', () => {
    const lookalike = mpegFrame({ version: 1, bitrateIndex: 1 }).slice(0, 60); // 32 kbps
    const frame = mpegFrame({ version: 1, bitrateIndex: 9 });
    expect(estimateDurationSec(concat(lookalike, frame, frame), 4_000_000)).toBeCloseTo(250, 3);
  });

  it('returns null when there is no valid frame header', () => {
    expect(estimateDurationSec(new Uint8Array(500), 4_000_000)).toBeNull();
    expect(estimateDurationSec(Uint8Array.from([0xff, 0xff, 0xff, 0xff, 0xff]), 4_000_000)).toBeNull();
  });
});

describe('isMp3', () => {
  const frame = mpegFrame({ version: 1, bitrateIndex: 9 });

  it('knows MP3 music, also after some junk', () => {
    expect(isMp3(concat(frame, frame, frame))).toBe(true);
    expect(isMp3(concat(new Uint8Array(5000), frame, frame))).toBe(true);
    expect(isMp3(frame)).toBe(true); // nothing more to look at
  });

  it('refuses other data', () => {
    const lookalike = concat(frame.slice(0, 100), new Uint8Array(2000));
    expect(isMp3(lookalike)).toBe(false);
    expect(isMp3(new Uint8Array(2000))).toBe(false);
    expect(isMp3(new Uint8Array(0))).toBe(false);
  });
});
