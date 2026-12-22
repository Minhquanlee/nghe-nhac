import { downloadLibraryFile, uploadLibraryFile } from './fileTransfer';

/** Files on this phone. */
const mockFiles = new Set<string>();
/** The transfer under way: the test decides how it ends. */
let mockTask: {
  url: string;
  options: unknown;
  resolve: (value?: unknown) => void;
  reject: (error: Error) => void;
};

jest.mock('@/library/paths', () => ({ libraryUri: (path: string) => path }));
jest.mock('expo-file-system', () => {
  const start = (url: string, options: unknown) =>
    new Promise((resolve, reject) => {
      mockTask = { url, options, resolve, reject };
    });
  class File {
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
    upload(url: string, options: unknown) {
      return start(url, options);
    }
    static createDownloadTask(url: string, target: File, options: unknown) {
      return {
        downloadAsync: () => {
          mockFiles.add(target.uri); // as on Android: from the start, not only when complete
          return start(url, options);
        },
      };
    }
  }
  return { File, UploadType: { BINARY_CONTENT: 0 } };
});

const headers = { Authorization: 'Bearer t' };
const download = (signal?: AbortSignal) =>
  downloadLibraryFile('music/a.mp3', 'https://kho/a', { headers, signal });
const upload = () => uploadLibraryFile('music/a.mp3', 'https://kho/a', { headers });

beforeEach(() => mockFiles.clear());

describe('downloadLibraryFile', () => {
  it('fetches a file', async () => {
    const done = download();
    expect(mockTask).toMatchObject({ url: 'https://kho/a', options: { headers } });
    mockTask.resolve();
    await done;
    expect(mockFiles).toEqual(new Set(['music/a.mp3']));
  });

  it.each([
    ['Unable to download a file: HTTP 404', 'Không tìm thấy bài này'],
    ['Unable to download a file: timeout', 'mạng'],
  ])('leaves nothing behind when it fails (%s)', async (reason, message) => {
    const done = download();
    mockTask.reject(new Error(reason));
    await expect(done).rejects.toThrow(message);
    expect(mockFiles.size).toBe(0);
  });

  it('ends at once when it is cancelled, also when the phone never answers', async () => {
    const controller = new AbortController();
    const done = download(controller.signal);
    controller.abort();
    await expect(done).rejects.toThrow();
    expect(mockFiles.size).toBe(0);
  });
});

describe('uploadLibraryFile', () => {
  it('reads the reason for a refusal from the answer', async () => {
    mockFiles.add('music/a.mp3');
    const done = upload();
    mockTask.resolve({
      status: 400,
      body: JSON.stringify({ statusCode: '413', message: 'The object exceeded the maximum allowed size' }),
    });
    await expect(done).rejects.toThrow('MB');
  });

  it('accepts a file that arrived', async () => {
    mockFiles.add('music/a.mp3');
    const done = upload();
    mockTask.resolve({ status: 200, body: '{}' });
    await expect(done).resolves.toBeUndefined();
  });

  it('says so when the file is not on this phone', async () => {
    await expect(upload()).rejects.toThrow('Không tìm thấy file nhạc');
  });
});
