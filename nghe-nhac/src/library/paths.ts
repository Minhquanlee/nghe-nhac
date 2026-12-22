// Where the app keeps its own files. Everything lives in Documents/.library so the
// folder stays hidden when the app later shares Documents with the Files app and 3uTools.
import { Directory, Paths } from 'expo-file-system';

export const LIBRARY_DIR = new Directory(Paths.document, '.library');
export const MUSIC_DIR = new Directory(LIBRARY_DIR, 'music');
export const COVERS_DIR = new Directory(LIBRARY_DIR, 'covers');

const LIBRARY_BASE_URI = LIBRARY_DIR.uri.endsWith('/') ? LIBRARY_DIR.uri : `${LIBRARY_DIR.uri}/`;

export function ensureLibraryDirs(): void {
  for (const directory of [LIBRARY_DIR, MUSIC_DIR, COVERS_DIR]) {
    directory.create({ intermediates: true, idempotent: true });
  }
}

/**
 * Turns a path stored in the database (relative to the library folder) into a file URI.
 * Paths are stored relative because iOS can move the app's folder when it is reinstalled.
 */
export function libraryUri(relativePath: string): string {
  return LIBRARY_BASE_URI + relativePath;
}
