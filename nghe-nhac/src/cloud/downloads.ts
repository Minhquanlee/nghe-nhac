// Brings online songs onto this phone, one at a time, and takes them off again.
import type { Song } from '@/db/songsRepo';
import { deleteLibraryFile, libraryFileSize } from '@/library/files';
import { NO_DOWNLOADS, useDownloadStore } from '@/stores/downloadStore';
import { findSong, useLibraryStore } from '@/stores/libraryStore';
import { isInQueue } from '@/stores/playerStore';

import { openCloud } from './currentCloud';
import { CloudError, cloudError } from './messages';

let controller: AbortController | null = null;
let isWorking = false;

/** Adds songs to the end of the download queue. */
export function downloadSongs(songs: readonly Song[]): void {
  const { queue, failed } = useDownloadStore.getState();
  const added = songs
    .filter((song) => !song.isDownloaded && !queue.includes(song.id))
    .map((song) => song.id);
  useDownloadStore.setState({
    queue: [...queue, ...added],
    failed: Object.fromEntries(Object.entries(failed).filter(([id]) => !added.includes(id))),
  });
  void work();
}

export function cancelDownload(songId: string): void {
  if (useDownloadStore.getState().queue[0] === songId) {
    controller?.abort(); // work() takes it off the queue
  } else {
    leaveQueue(songId);
  }
}

export function cancelAllDownloads(): void {
  useDownloadStore.setState(({ queue }) => ({ queue: queue.slice(0, 1) }));
  controller?.abort();
}

/** Forgets every download, for signing out. */
export function resetDownloads(): void {
  cancelAllDownloads();
  useDownloadStore.setState(NO_DOWNLOADS);
}

/** Deletes the file from this phone; the song stays listed and plays online. */
export async function removeDownload(song: Song): Promise<void> {
  const released = await useLibraryStore.getState().releaseDownload(song.id);
  if (!released) {
    throw new CloudError('other', 'Bài này chưa có trên kho online nên chưa gỡ được.');
  }
  if (!isInQueue(song.id)) {
    deleteLibraryFile(song.filePath);
  } // otherwise the player still needs it: deleteLeftoverFiles() takes care of it later
}

/** Deletes files of removed downloads that the player was still using at the time. */
export function deleteLeftoverFiles(): void {
  for (const song of useLibraryStore.getState().songs) {
    if (!song.isDownloaded && song.inCloud) {
      deleteLibraryFile(song.filePath);
    }
  }
}

async function work(): Promise<void> {
  if (isWorking) {
    return;
  }
  isWorking = true;
  try {
    for (;;) {
      const songId = useDownloadStore.getState().queue[0];
      if (songId === undefined) {
        return;
      }
      controller = new AbortController();
      const { signal } = controller;
      useDownloadStore.setState({ fraction: 0 });
      try {
        await downloadOne(findSong(songId), signal);
      } catch (error) {
        if (!signal.aborted) {
          const { message } = cloudError(error);
          useDownloadStore.setState(({ failed }) => ({ failed: { ...failed, [songId]: message } }));
        }
      }
      leaveQueue(songId);
    }
  } finally {
    isWorking = false;
  }
}

async function downloadOne(song: Song | undefined, signal: AbortSignal): Promise<void> {
  if (!song || song.isDownloaded) {
    return;
  }
  const isHere = () => libraryFileSize(song.filePath) === song.fileSize;
  // It still is when the player kept it from an earlier download.
  if (!isHere()) {
    await openCloud(signal).downloadFile(song.filePath, (fraction) =>
      useDownloadStore.setState({ fraction }),
    );
    if (!isHere()) {
      deleteLibraryFile(song.filePath);
      throw new CloudError('other', 'File tải về bị thiếu. Hãy thử lại.');
    }
  }
  await useLibraryStore.getState().markDownloaded(song.id);
}

function leaveQueue(songId: string): void {
  useDownloadStore.setState(({ queue }) => ({ queue: queue.filter((id) => id !== songId) }));
}
