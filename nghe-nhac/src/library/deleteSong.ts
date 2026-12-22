import { noteChange } from '@/cloud/changes';
import { cancelDownload } from '@/cloud/downloads';
import { getDatabase } from '@/db/database';
import { addDeletion } from '@/db/deletionsRepo';
import { deleteSongsForGood, type Song } from '@/db/songsRepo';
import { inTransaction } from '@/db/transaction';
import { dropSongs } from '@/player/engine';
import { useAccountStore } from '@/stores/accountStore';

import { deleteLibraryFile } from './files';
import { loadLibrary } from './loadLibrary';

/** Makes the player and the downloads let go of songs that are about to be deleted. */
export function releaseSongs(songIds: ReadonlySet<string>): void {
  dropSongs(songIds);
  songIds.forEach(cancelDownload);
}

/** Tells what the user is about to lose. */
export function deletionWarning({ inCloud }: Song, isSignedIn: boolean): string {
  if (!inCloud) {
    return 'Bài hát và lời của bài sẽ bị xóa khỏi app.';
  }
  return isSignedIn
    ? 'Bài hát sẽ mất khỏi máy này, khỏi kho online và khỏi các máy khác của bạn.'
    : 'Bài hát sẽ mất khỏi máy này. Bài vẫn còn trên kho online và sẽ hiện lại khi bạn đăng nhập.';
}

/**
 * Deletes a song with its files, its lyrics and its place in albums. When somebody is signed in,
 * it goes from the online library and from the other phones as well.
 */
export async function deleteSong(song: Song): Promise<void> {
  const songIds = new Set([song.id]);
  releaseSongs(songIds);
  const database = await getDatabase();
  const isSignedIn = useAccountStore.getState().account !== null;
  await inTransaction(database, async () => {
    await deleteSongsForGood(database, songIds);
    if (isSignedIn) {
      await addDeletion(database, song.id);
    }
  });
  deleteLibraryFile(song.filePath);
  if (song.coverPath) {
    deleteLibraryFile(song.coverPath);
  }
  await loadLibrary();
  noteChange();
}
