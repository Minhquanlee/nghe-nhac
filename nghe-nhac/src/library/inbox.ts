// The folder "Nhac moi", which the app shares with the Files app and with 3uTools on a computer:
// music copied there is added to the library. Only on the iPhone: Android hides the folders of
// apps, and in Expo Go this app has no folder of its own.
import { isRunningInExpoGo } from 'expo';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { deleteQuietly } from './files';
import type { ImportSource } from './importer';

export const HAS_INBOX = Platform.OS === 'ios' && !isRunningInExpoGo();
export const INBOX_NAME = 'Nhac moi';

const INBOX = new Directory(Paths.document, INBOX_NAME);
const MUSIC_NAME = /^[^.].*\.(mp3|m4a)$/i;
/** Added to the name of a file that could not be imported, so that it is tried only once. */
const FAILED_SUFFIX = '.loi';
/** Files that stay the same for this long have been copied completely. */
const SETTLE_MS = 1500;

export function ensureInbox(): void {
  INBOX.create({ intermediates: true, idempotent: true });
}

/** Lists the music that waits to be added. Files that are still being copied are waited for. */
export async function findNewMusic(): Promise<ImportSource[]> {
  let found = listMusic();
  while (found.length > 0) {
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
    const now = listMusic();
    if (isSame(found, now)) {
      return now.filter(({ size }) => size > 0);
    }
    found = now;
  }
  return [];
}

/** Marks the files that could not be added, and removes folders that are empty now. */
export function tidyInbox(sources: readonly ImportSource[]): void {
  for (const { uri, name } of sources) {
    const file = new File(uri);
    if (file.exists) {
      deleteQuietly(new File(uri + FAILED_SUFFIX));
      file.rename(name + FAILED_SUFFIX);
    }
    let folder = file.parentDirectory;
    while (isInsideInbox(folder) && folder.exists && folder.list().length === 0) {
      folder.delete();
      folder = folder.parentDirectory;
    }
  }
}

function listMusic(): Required<ImportSource>[] {
  ensureInbox(); // the user may have deleted it
  const inDocuments = Paths.document.list().filter((entry) => entry instanceof File);
  return [...inDocuments, ...filesIn(INBOX)]
    .filter(({ name }) => MUSIC_NAME.test(name))
    .map(({ uri, name, size }) => ({ uri, name, size, isOriginal: true }));
}

function filesIn(folder: Directory): File[] {
  return folder.list().flatMap((entry) => (entry instanceof Directory ? filesIn(entry) : [entry]));
}

function isInsideInbox({ uri }: Directory): boolean {
  return uri.startsWith(INBOX.uri) && uri.length > INBOX.uri.length;
}

function isSame(some: readonly ImportSource[], others: readonly ImportSource[]): boolean {
  const describe = (files: readonly ImportSource[]) =>
    files.map(({ uri, size }) => `${uri} ${size}`).join('\n');
  return describe(some) === describe(others);
}
