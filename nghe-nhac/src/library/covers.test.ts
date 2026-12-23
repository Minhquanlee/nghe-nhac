import { extractCoverColor } from '@/color/coverColor';
import { useLibraryStore } from '@/stores/libraryStore';

import { chooseSongCover, pickSquarePicture } from './covers';

/** Files on this phone, and what is in them. */
const mockFiles = new Map<string, string>();
const PICKED = 'cache/picked.jpg';
const SQUARE = 'cache/square.jpg';
let mockAssets: { uri: string }[] | null;
/** The phone's work on the picture under way: the test decides when it ends. */
let mockFinish: () => void;
let mockFail: (error: Error) => void;

jest.mock('expo-crypto', () => ({ randomUUID: () => 'new' }));
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: async () => ({ canceled: !mockAssets, assets: mockAssets }),
}));
jest.mock('expo-image-manipulator', () => {
  const picture = {
    width: 1203,
    height: 902,
    saveAsync: async () => {
      mockFiles.set('cache/square.jpg', 'square');
      return { uri: 'cache/square.jpg' };
    },
  };
  const context = {
    crop: jest.fn().mockReturnThis(),
    resize: jest.fn().mockReturnThis(),
    renderAsync: async () => picture,
  };
  return {
    SaveFormat: { JPEG: 'jpeg' },
    ImageManipulator: {
      context,
      // One object stands for the picture and everything done to it.
      manipulate: (source: unknown) =>
        source === picture
          ? context
          : {
              renderAsync: () =>
                new Promise((resolve, reject) => {
                  mockFinish = () => resolve(picture);
                  mockFail = reject;
                }),
            },
    },
  };
});
jest.mock('expo-file-system', () => ({
  File: class {
    uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    delete() {
      mockFiles.delete(this.uri);
    }
    async copy(target: { uri: string }) {
      mockFiles.set(target.uri, mockFiles.get(this.uri) ?? 'missing');
    }
    async move(target: { uri: string }) {
      await this.copy(target);
      this.delete();
    }
  },
}));
jest.mock('./paths', () => ({ libraryUri: (path: string) => path }));
jest.mock('@/color/coverColor', () => ({ extractCoverColor: jest.fn(async () => '#123456') }));
jest.mock('@/stores/albumStore', () => ({}));
jest.mock('@/stores/libraryStore', () => {
  const changeCover = jest.fn(async () => undefined);
  return {
    findSong: () => ({ coverPath: 'covers/old.jpg' }),
    useLibraryStore: { getState: () => ({ changeCover }) },
  };
});

const { context } = jest.requireMock('expo-image-manipulator').ImageManipulator;
const { changeCover } = useLibraryStore.getState();
/** Lets everything run that is not waiting for the phone. */
const settle = () => jest.advanceTimersByTimeAsync(0);

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  mockFiles.clear();
  mockFiles.set(PICKED, 'as the phone has cut it');
  mockAssets = [{ uri: PICKED }];
});
afterEach(() => jest.useRealTimers());

test('keeps the middle of the picture as a square', async () => {
  const picking = pickSquarePicture('covers/a.jpg', 512);
  await settle();
  mockFinish();
  await expect(picking).resolves.toBe(true);
  expect(context.crop).toHaveBeenCalledWith({ originX: 150, originY: 0, width: 902, height: 902 });
  expect(context.resize).toHaveBeenCalledWith({ width: 512, height: 512 });
  expect([...mockFiles]).toEqual([['covers/a.jpg', 'square']]);
});

test('does nothing when the user cancels', async () => {
  mockAssets = null;
  await expect(pickSquarePicture('covers/a.jpg', 512)).resolves.toBe(false);
  expect(mockFiles.has('covers/a.jpg')).toBe(false);
});

test('leaves nothing behind when the picture cannot be read', async () => {
  const picking = pickSquarePicture('covers/a.jpg', 512);
  const failed = expect(picking).rejects.toThrow('unreadable');
  await settle();
  mockFail(new Error('unreadable'));
  await failed;
  expect(mockFiles.size).toBe(0);
});

test('takes the picture as it is when the phone puts the work off, also when it ends later', async () => {
  const picking = pickSquarePicture('covers/a.jpg', 512);
  await jest.advanceTimersByTimeAsync(3000);
  await expect(picking).resolves.toBe(true);
  expect([...mockFiles]).toEqual([['covers/a.jpg', 'as the phone has cut it']]);

  mockFinish();
  await settle();
  expect(mockFiles.has(SQUARE)).toBe(false);
  expect(mockFiles.get('covers/a.jpg')).toBe('as the phone has cut it');
});

test('a song gets its new cover with the color, and the old picture goes', async () => {
  mockFiles.set('covers/old.jpg', 'old');
  const choosing = chooseSongCover('a');
  await settle();
  mockFinish();
  await expect(choosing).resolves.toBe(true);
  expect(changeCover).toHaveBeenCalledWith('a', { coverPath: 'covers/new.jpg', color: '#123456' });
  expect([...mockFiles.keys()]).toEqual(['covers/new.jpg']);
});

test('a song does not wait for the color either: it is filled in later', async () => {
  jest.mocked(extractCoverColor).mockReturnValueOnce(new Promise(() => undefined));
  const choosing = chooseSongCover('a');
  await settle();
  mockFinish();
  await jest.advanceTimersByTimeAsync(3000);
  await expect(choosing).resolves.toBe(true);
  expect(changeCover).toHaveBeenCalledWith('a', { coverPath: 'covers/new.jpg', color: null });
});
