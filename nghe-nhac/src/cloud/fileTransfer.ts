// Sends and fetches files of the library folder.
import { File, UploadType } from 'expo-file-system';

import { deleteLibraryFile } from '@/library/files';
import { libraryUri } from '@/library/paths';

import { CloudError, cloudError } from './messages';

export interface TransferOptions {
  headers: Record<string, string>;
  signal?: AbortSignal;
  /** Reports the part done so far, from 0 to 1. */
  onProgress?: (fraction: number) => void;
}

/** Songs keep going when the user leaves the app; small pictures are quicker without that. */
function sessionType(path: string): 'background' | 'foreground' {
  return path.startsWith('music/') ? 'background' : 'foreground';
}

/** In whole percents, so that the screen is not redrawn for every packet. */
const share = (done: number, total: number) =>
  total > 0 ? Math.min(Math.floor((done / total) * 100) / 100, 1) : 0;

export async function uploadLibraryFile(
  path: string,
  url: string,
  { headers, signal, onProgress }: TransferOptions,
): Promise<void> {
  const file = new File(libraryUri(path));
  if (!file.exists) {
    throw new CloudError('other', 'Không tìm thấy file nhạc trong máy.');
  }
  let result;
  try {
    result = await file.upload(url, {
      uploadType: UploadType.BINARY_CONTENT,
      headers,
      signal,
      sessionType: sessionType(path),
      onProgress: ({ bytesSent, totalBytes }) => onProgress?.(share(bytesSent, totalBytes)),
    });
  } catch {
    throw cloudError({ status: 0 }); // any answer of the server, even a refusal, ends up below
  }
  if (result.status < 200 || result.status >= 300) {
    throw cloudError(readRefusal(result.status, result.body));
  }
}

/** Fetches a file that is not in the library folder yet. */
export async function downloadLibraryFile(
  path: string,
  url: string,
  { headers, signal, onProgress }: TransferOptions,
): Promise<void> {
  const task = File.createDownloadTask(url, new File(libraryUri(path)), {
    headers,
    signal,
    sessionType: sessionType(path),
    onProgress: ({ bytesWritten, totalBytes }) => onProgress?.(share(bytesWritten, totalBytes)),
  });
  try {
    await orAborted(task.downloadAsync(), signal);
  } catch (error) {
    deleteLibraryFile(path); // Android writes into the file from the start, and leaves it cut off
    const status = Number(/HTTP (\d{3})/.exec(String(error))?.[1] ?? 0);
    if (status === 400 || status === 404) {
      throw new CloudError('other', 'Không tìm thấy bài này trên kho nhạc.');
    }
    throw cloudError({ status });
  }
}

/** Does not wait for work that was cancelled: on Android it may never answer. */
function orAborted<T>(work: Promise<T>, signal: AbortSignal | undefined): Promise<T> {
  return new Promise((resolve, reject) => {
    signal?.addEventListener('abort', () => reject(new Error('Aborted')), { once: true });
    work.then(resolve, reject);
  });
}

/** Supabase Storage puts the real status and reason in the body of its answer. */
function readRefusal(status: number, body: string): { status: number; message: string } {
  try {
    const { statusCode, message } = JSON.parse(body) as { statusCode?: string; message?: string };
    return { status: Number(statusCode) || status, message: message ?? '' };
  } catch {
    return { status, message: '' };
  }
}
