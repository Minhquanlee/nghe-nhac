// Cover pictures of songs and albums during a sync.
import type { SyncOptions } from './sync';

/** Covers fetched at the same time; the list is redrawn after each group. */
const COVER_BATCH = 8;

export interface MissingCover {
  coverPath: string;
  /** Notes that the picture is here now. False when nothing needs it any more. */
  keep: () => Promise<boolean>;
}

export async function fetchCovers(
  { cloud, files, onLibraryChanged }: SyncOptions,
  covers: readonly MissingCover[],
): Promise<void> {
  const fetchOne = async ({ coverPath, keep }: MissingCover): Promise<boolean> => {
    try {
      await cloud.downloadFile(coverPath);
    } catch {
      return false; // The song works without its picture; the next sync tries again.
    }
    if (!(await keep())) {
      files.remove(coverPath);
    }
    return true;
  };
  for (let start = 0; start < covers.length; start += COVER_BATCH) {
    const fetched = await Promise.all(covers.slice(start, start + COVER_BATCH).map(fetchOne));
    if (!fetched.includes(true)) {
      return; // no connection: trying the rest would only take time
    }
    await onLibraryChanged();
  }
}

/**
 * Saves a song or an album online together with its picture. The new picture goes first and the
 * old one last, so the entry never names a picture that is not there.
 */
export async function saveWithCover<T extends { coverPath: string | null }>(
  { cloud, files }: SyncOptions,
  item: T,
  onlineCover: string | null,
  save: (item: T) => Promise<void>,
): Promise<void> {
  const { coverPath } = item;
  if (coverPath === null || coverPath === onlineCover || !files.exists(coverPath)) {
    await save({ ...item, coverPath: onlineCover });
    return;
  }
  await cloud.uploadFile(coverPath);
  await save(item);
  if (onlineCover) {
    await cloud.removeFiles([onlineCover]);
  }
}
