import { findNewMusic, tidyInbox } from './inbox';

/** The phone's storage: file sizes by address. */
const mockFiles = new Map<string, number>();
const mockFolders = new Set<string>();
type MockPathPart = string | { uri: string };

jest.mock('expo-file-system', () => {
  const join = (parts: MockPathPart[]) =>
    parts.map((part) => (typeof part === 'string' ? part : part.uri)).join('');
  const nameOf = (uri: string) => uri.replace(/\/$/, '').split('/').at(-1) as string;
  const parentOf = (uri: string) => uri.replace(/[^/]+\/?$/, '');
  class Directory {
    uri: string;
    constructor(...parts: MockPathPart[]) {
      this.uri = join(parts).replace(/\/?$/, '/');
    }
    get exists() {
      return mockFolders.has(this.uri);
    }
    get parentDirectory() {
      return new Directory(parentOf(this.uri));
    }
    create() {
      mockFolders.add(this.uri);
    }
    delete() {
      mockFolders.delete(this.uri);
    }
    list() {
      const isHere = (uri: string) => parentOf(uri) === this.uri;
      return [
        ...[...mockFolders].filter(isHere).map((uri) => new Directory(uri)),
        ...[...mockFiles.keys()].filter(isHere).map((uri) => new File(uri)),
      ];
    }
  }
  class File {
    uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
    get name() {
      return nameOf(this.uri);
    }
    get size() {
      return mockFiles.get(this.uri) ?? 0;
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    get parentDirectory() {
      return new Directory(parentOf(this.uri));
    }
    delete() {
      mockFiles.delete(this.uri);
    }
    rename(name: string) {
      const target = parentOf(this.uri) + name;
      if (mockFiles.has(target)) {
        throw new Error('There is a file with this name');
      }
      mockFiles.set(target, this.size);
      mockFiles.delete(this.uri);
    }
  }
  return { Directory, File, Paths: { document: new Directory('docs/') } };
});

const INBOX = 'docs/Nhac moi/';
const names = async () => {
  const search = findNewMusic();
  await jest.advanceTimersByTimeAsync(20_000);
  return (await search).map(({ name }) => name).sort();
};

beforeEach(() => {
  jest.useFakeTimers();
  mockFiles.clear();
  mockFolders.clear();
  mockFolders.add('docs/').add('docs/.library/').add(INBOX);
});

it('finds music in the folder, in folders inside it and next to it, and nothing else', async () => {
  mockFolders.add(INBOX + 'Album/').add(INBOX + 'Album/CD 1/');
  for (const name of ['a.mp3', 'B.M4A', '._a.mp3', 'cover.jpg', 'c.mp3.loi', 'Album/CD 1/d.mp3']) {
    mockFiles.set(INBOX + name, 100);
  }
  mockFiles.set('docs/e.mp3', 100);
  mockFiles.set('docs/.library/f.mp3', 100); // a song of the library
  mockFiles.set(INBOX + 'empty.mp3', 0);
  expect(await names()).toEqual(['B.M4A', 'a.mp3', 'd.mp3', 'e.mp3']);
});

it('makes the folder again when it was deleted', async () => {
  mockFolders.delete(INBOX);
  expect(await names()).toEqual([]);
  expect(mockFolders.has(INBOX)).toBe(true);
});

it('waits until everything has been copied', async () => {
  mockFiles.set(INBOX + 'a.mp3', 100);
  const done = jest.fn();
  void findNewMusic().then(done);
  await jest.advanceTimersByTimeAsync(1000);
  mockFiles.set(INBOX + 'a.mp3', 200);
  await jest.advanceTimersByTimeAsync(1000);
  mockFiles.set(INBOX + 'b.mp3', 50);
  await jest.advanceTimersByTimeAsync(1500);
  expect(done).not.toHaveBeenCalled();
  await jest.advanceTimersByTimeAsync(3000);
  expect(done.mock.calls[0][0]).toMatchObject([
    { name: 'a.mp3', size: 200, isOriginal: true },
    { name: 'b.mp3', size: 50, isOriginal: true },
  ]);
});

it('marks files that could not be added and removes folders that are empty now', () => {
  mockFolders.add(INBOX + 'Ca si/').add(INBOX + 'Ca si/Album/').add(INBOX + 'Khac/');
  mockFiles.set(INBOX + 'hong.mp3', 100);
  mockFiles.set(INBOX + 'hong.mp3.loi', 90); // from the time before
  mockFiles.set(INBOX + 'Khac/anh.jpg', 100);
  const source = (path: string) => ({ uri: INBOX + path, name: path.split('/').at(-1) as string });
  // The import has moved these away, except for the first one.
  tidyInbox([source('hong.mp3'), source('Ca si/Album/a.mp3'), source('Khac/b.mp3')]);
  expect(mockFiles).toEqual(new Map([[INBOX + 'Khac/anh.jpg', 100], [INBOX + 'hong.mp3.loi', 100]]));
  expect([...mockFolders]).toEqual(['docs/', 'docs/.library/', INBOX, INBOX + 'Khac/']);
});
