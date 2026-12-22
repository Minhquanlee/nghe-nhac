import * as DocumentPicker from 'expo-document-picker';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { createMemoryDatabase } from '@/db/__fixtures__/memoryDatabase';
import { getAllAlbums } from '@/db/albumsRepo';
import { migrate } from '@/db/migrate';
import { getAllSongs } from '@/db/songsRepo';

import { apicFrameData, buildTag, concat, mpegFrame, textFrameData } from './__fixtures__/makeId3';
import { box, coverItem, FILE_TYPE, movieHeader, tagList, textItem } from './__fixtures__/makeMp4';
import { importFiles, pickMusicFiles } from './importer';

/** The phone's storage: file contents by address. */
const mockFiles = new Map<string, Uint8Array>();
let mockIds = 0;
/** How many bytes a copy may have: less than a file when the phone is full. */
let mockSpace = Infinity;
type MockPathPart = string | { uri: string };

jest.mock('expo-crypto', () => ({ randomUUID: () => `id-${++mockIds}` }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-file-system', () => {
  const join = (parts: MockPathPart[]) =>
    parts.map((part) => (typeof part === 'string' ? part : part.uri)).join('/');
  class Directory {
    uri: string;
    constructor(...parts: MockPathPart[]) {
      this.uri = join(parts);
    }
  }
  class File {
    uri: string;
    constructor(...parts: MockPathPart[]) {
      this.uri = join(parts);
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    get size() {
      return mockFiles.get(this.uri)?.length ?? 0;
    }
    create() {
      mockFiles.set(this.uri, new Uint8Array(0));
    }
    async write(data: Uint8Array) {
      mockFiles.set(this.uri, data);
    }
    delete() {
      mockFiles.delete(this.uri);
    }
    async copy(target: File) {
      const data = mockFiles.get(this.uri);
      mockFiles.set(target.uri, data?.slice(0, mockSpace) ?? new Uint8Array(0));
      if (!data || data.length > mockSpace) {
        throw new Error('Không chép được file');
      }
    }
    async move(target: File) {
      mockFiles.set(target.uri, mockFiles.get(this.uri) as Uint8Array);
      mockFiles.delete(this.uri);
      this.uri = target.uri;
    }
    open() {
      const data = mockFiles.get(this.uri) as Uint8Array;
      return {
        offset: 0,
        async readBytes(length: number) {
          const part = data.slice(this.offset, this.offset + length);
          this.offset += part.length;
          return part;
        },
        close() {},
      };
    }
  }
  return {
    Directory,
    File,
    FileMode: { ReadOnly: 'r' },
    Paths: { document: new Directory('docs'), cache: new Directory('cache') },
  };
});

const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const M4A = concat(
  FILE_TYPE,
  box('mdat', new Uint8Array(3000)),
  box('moov', movieHeader(1000, 200_000), tagList(textItem('©nam', 'Lạc Trôi'), coverItem(JPEG))),
);
const FRAMES = concat(...Array.from({ length: 8 }, () => mpegFrame({ version: 1, bitrateIndex: 9 })));
const MP3 = concat(
  buildTag({
    version: 3,
    frames: [
      { id: 'TIT2', data: textFrameData('Nơi Này Có Anh', 'utf16') },
      { id: 'TPE1', data: textFrameData('Sơn Tùng M-TP', 'utf16') },
      { id: 'APIC', data: apicFrameData({ mime: 'image/jpeg', pictureType: 3, image: JPEG }) },
    ],
  }),
  mpegFrame({ version: 1, bitrateIndex: 9, xingFrames: 10_000 }),
  FRAMES,
);

let database: SQLiteDatabase;

/** Puts a file where the Files picker leaves its copies. */
function pick(name: string, content: Uint8Array) {
  const uri = `cache/${name}`;
  mockFiles.set(uri, content);
  return { uri, name, size: content.length };
}

beforeEach(async () => {
  mockFiles.clear();
  mockIds = 0;
  mockSpace = Infinity;
  database = createMemoryDatabase();
  await migrate(database);
});

it('adds MP3 and M4A files with their own tags, pictures and lengths', async () => {
  const counts = await importFiles(database, [pick('1.mp3', MP3), pick('2.m4a', M4A)]);
  expect(counts).toEqual({ imported: 2, duplicates: 0, failed: [], albums: [] });

  const songs = await getAllSongs(database);
  expect(songs.find((song) => song.id === 'id-1')).toMatchObject({
    title: 'Nơi Này Có Anh',
    artist: 'Sơn Tùng M-TP',
    filePath: 'music/id-1.mp3',
    coverPath: 'covers/id-1.jpg',
    durationSec: expect.closeTo(261.2, 1),
    isDownloaded: true,
    inCloud: false,
  });
  expect(songs.find((song) => song.id === 'id-2')).toMatchObject({
    title: 'Lạc Trôi',
    artist: null,
    filePath: 'music/id-2.m4a',
    coverPath: 'covers/id-2.jpg',
    durationSec: 200,
  });
  expect(mockFiles).toEqual(
    new Map([
      ['docs/.library/music/id-1.mp3', MP3],
      ['docs/.library/covers/id-1.jpg', JPEG],
      ['docs/.library/music/id-2.m4a', M4A],
      ['docs/.library/covers/id-2.jpg', JPEG],
    ]),
  );
});

it('puts the songs of one album together', async () => {
  const withAlbum = (title: string) => {
    const frames = [
      { id: 'TIT2', data: textFrameData(title, 'utf16') },
      { id: 'TALB', data: textFrameData('Mây Trời', 'utf16') },
    ];
    return concat(buildTag({ version: 3, frames }), FRAMES);
  };
  const counts = await importFiles(database, [
    pick('1.mp3', withAlbum('Một')),
    pick('2.mp3', withAlbum('Hai Mươi')),
  ]);
  expect(counts).toMatchObject({ imported: 2, albums: ['Mây Trời'] });
  expect(await getAllAlbums(database)).toMatchObject([{ name: 'Mây Trời', songIds: ['id-1', 'id-2'] }]);
});

it('goes by the content when a file has the wrong name', async () => {
  await importFiles(database, [pick('Lac_Troi.mp3', M4A), pick('khong ten.m4a', FRAMES)]);
  const songs = await getAllSongs(database);
  expect(songs.map((song) => [song.title, song.filePath, song.durationSec])).toEqual(
    expect.arrayContaining([
      ['Lạc Trôi', 'music/id-1.m4a', 200],
      ['khong ten', 'music/id-2.mp3', expect.closeTo(0.21, 2)],
    ]),
  );
});

it('finds the music behind a second tag', async () => {
  const tag = buildTag({ version: 3, frames: [], padding: 200_000 });
  await importFiles(database, [pick('hai the.mp3', concat(tag, tag, FRAMES))]);
  expect(await getAllSongs(database)).toMatchObject([
    { title: 'hai the', durationSec: expect.closeTo(0.21, 2) },
  ]);
});

it('refuses files that are no MP3 or M4A, and leaves the user’s own files where they are', async () => {
  const flac = concat(Uint8Array.from([0x66, 0x4c, 0x61, 0x43]), new Uint8Array(500));
  const counts = await importFiles(database, [
    pick('a.flac', flac),
    { ...pick('b.mp3', flac), isOriginal: true },
  ]);
  expect(counts.failed).toEqual([
    { name: 'a.flac', reason: 'File này không phải nhạc MP3 hoặc M4A.' },
    { name: 'b.mp3', reason: 'File này không phải nhạc MP3 hoặc M4A.' },
  ]);
  expect(await getAllSongs(database)).toEqual([]);
  expect([...mockFiles.keys()]).toEqual(['cache/b.mp3']);
});

it('skips songs that are already there', async () => {
  await importFiles(database, [pick('a.mp3', MP3)]);
  const before = new Map(mockFiles);
  const counts = await importFiles(database, [pick('a.mp3', MP3)]);
  expect(counts).toEqual({ imported: 0, duplicates: 1, failed: [], albums: [] });
  expect(mockFiles).toEqual(before);
});

it('puts the user’s own file back when it cannot be saved', async () => {
  const runAsync = jest.spyOn(database, 'runAsync').mockRejectedValueOnce(new Error('Hết dung lượng'));
  const counts = await importFiles(database, [{ ...pick('a.mp3', MP3), isOriginal: true }]);
  runAsync.mockRestore();
  expect(counts.failed).toHaveLength(1);
  expect(mockFiles).toEqual(new Map([['cache/a.mp3', MP3]]));
});

describe('files that belong to another Android app', () => {
  const uri = 'content://com.android.providers.media.documents/document/audio%3A33';

  it('are copied and stay where they are', async () => {
    mockFiles.set(uri, MP3);
    const counts = await importFiles(database, [{ uri, name: 'a.mp3', size: MP3.length }]);
    expect(counts).toMatchObject({ imported: 1, failed: [] });
    const [song] = await getAllSongs(database);
    expect(song).toMatchObject({ title: 'Nơi Này Có Anh', originalName: 'a.mp3', fileSize: MP3.length });
    expect(mockFiles).toEqual(
      new Map([
        [uri, MP3],
        [`docs/.library/${song.filePath}`, MP3],
        [`docs/.library/${song.coverPath}`, JPEG],
      ]),
    );
  });

  it('are found again, whether or not the other app tells their size', async () => {
    await importFiles(database, [pick('a.mp3', MP3)]);
    mockFiles.set(uri, MP3);
    const before = new Map(mockFiles);
    const counts = await importFiles(database, [
      { uri, name: 'a.mp3', size: MP3.length },
      { uri, name: 'a.mp3' },
    ]);
    expect(counts).toMatchObject({ imported: 0, duplicates: 2, failed: [] });
    expect(mockFiles).toEqual(before);
  });

  it('are left alone when they are no music or cannot be copied', async () => {
    const noMusic = new Uint8Array(500);
    mockFiles.set(uri, noMusic);
    const refused = await importFiles(database, [{ uri, name: 'a.mp3', size: 500 }]);
    mockSpace = 100;
    const full = await importFiles(database, [{ uri, name: 'a.mp3', size: 500 }]);
    expect([refused.failed, full.failed]).toEqual([
      [{ name: 'a.mp3', reason: 'File này không phải nhạc MP3 hoặc M4A.' }],
      [{ name: 'a.mp3', reason: 'Không chép được file' }],
    ]);
    expect(mockFiles).toEqual(new Map([[uri, noMusic]]));
  });
});

it('goes on after a file that fails and leaves nothing of it behind', async () => {
  const runAsync = jest.spyOn(database, 'runAsync').mockRejectedValueOnce(new Error('Hết dung lượng'));
  const done: number[] = [];
  const counts = await importFiles(database, [pick('a.mp3', MP3), pick('b.m4a', M4A)], (count) =>
    done.push(count),
  );
  runAsync.mockRestore();
  expect(counts).toEqual({
    imported: 1,
    duplicates: 0,
    failed: [{ name: 'a.mp3', reason: 'Hết dung lượng' }],
    albums: [],
  });
  expect(done).toEqual([1, 2]);
  expect([...mockFiles.keys()]).toEqual(['docs/.library/music/id-2.m4a', 'docs/.library/covers/id-2.jpg']);
});

it('offers MP3 and M4A files in the picker', async () => {
  const getDocument = jest.mocked(DocumentPicker.getDocumentAsync);
  getDocument.mockResolvedValueOnce({ canceled: true, assets: null });
  await expect(pickMusicFiles()).resolves.toBeNull();
  expect(getDocument).toHaveBeenCalledWith(
    expect.objectContaining({
      type: ['audio/mpeg', 'audio/mp4', 'audio/x-m4a'],
      multiple: true,
      copyToCacheDirectory: true,
    }),
  );
});

it('does not let the Android picker copy the files, which would freeze the app', async () => {
  const platform = jest.replaceProperty(Platform, 'OS', 'android');
  const getDocument = jest.mocked(DocumentPicker.getDocumentAsync);
  getDocument.mockResolvedValueOnce({
    canceled: false,
    assets: [{ uri: 'content://drive/1', name: 'a.mp3', lastModified: 0 }],
  });
  await expect(pickMusicFiles()).resolves.toEqual([{ uri: 'content://drive/1', name: 'a.mp3' }]);
  expect(getDocument).toHaveBeenLastCalledWith(
    expect.objectContaining({ multiple: true, copyToCacheDirectory: false }),
  );
  platform.restore();
});
