// Small helpers for files in the library folder. Paths are relative, as in the database.
import { File } from 'expo-file-system';

import { libraryUri } from './paths';

/** Deletes a file if it is there. Leaving a stray file behind is better than failing. */
export function deleteQuietly(file: File): void {
  try {
    if (file.exists) {
      file.delete();
    }
  } catch {
    // It only takes up some space.
  }
}

export function deleteLibraryFile(path: string): void {
  deleteQuietly(new File(libraryUri(path)));
}

export async function copyLibraryFile(from: string, to: string): Promise<void> {
  const target = new File(libraryUri(to));
  deleteQuietly(target);
  await new File(libraryUri(from)).copy(target);
}

export function libraryFileExists(path: string): boolean {
  return new File(libraryUri(path)).exists;
}

/** Size in bytes, 0 when the file is not there. */
export function libraryFileSize(path: string): number {
  const file = new File(libraryUri(path));
  return file.exists ? file.size : 0;
}
