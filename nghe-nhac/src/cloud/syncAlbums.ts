// The albums in a round of sync.
import {
  applyAlbumDetails,
  deleteAlbum,
  getAlbum,
  getAllAlbums,
  saveAlbum,
  setFetchedAlbumCover,
  type Album,
} from '@/db/albumsRepo';
import { getDeletions } from '@/db/deletionsRepo';
import { inTransaction } from '@/db/transaction';

import { findSameAlbums, planAlbums, type SameAlbum } from './merge';
import type { SyncOptions } from './sync';
import { saveWithCover, type MissingCover } from './syncCovers';

/**
 * Brings the albums of this phone and of the online library to the same state. Returns the
 * pictures that still have to be fetched.
 */
export async function syncAlbums(
  options: SyncOptions,
  onlineAlbums: readonly Album[],
  deleted: ReadonlySet<string>,
): Promise<MissingCover[]> {
  const { database, cloud, files, onLibraryChanged } = options;
  // An album nobody has changed since may still name songs that were deleted.
  const online = onlineAlbums.map((album) => ({
    ...album,
    songIds: album.songIds.filter((id) => !deleted.has(id)),
  }));
  const joined = await joinSameAlbums(options, online);

  const { addLocal, updateLocal, push, covers } = planAlbums(await getAllAlbums(database), online);
  const unneeded: string[] = [];
  if (addLocal.length + updateLocal.length > 0) {
    await inTransaction(database, async () => {
      const deletedHere = new Set((await getDeletions(database)).map(({ id }) => id));
      for (const album of addLocal) {
        if (!deletedHere.has(album.id)) {
          await saveAlbum(database, { ...album, coverPath: null });
        }
      }
      for (const album of updateLocal) {
        const oldCover = await applyAlbumDetails(database, album);
        unneeded.push(...(oldCover ? [oldCover] : []));
      }
    });
  }
  unneeded.forEach(files.remove);
  if (joined + addLocal.length + updateLocal.length > 0) {
    await onLibraryChanged();
  }

  const onlineCovers = new Map(online.map(({ id, coverPath }) => [id, coverPath]));
  for (const { id } of push) {
    const latest = await getAlbum(database, id);
    if (latest) {
      await saveWithCover(options, latest, onlineCovers.get(id) ?? null, cloud.saveAlbum);
    }
  }
  return covers.map(({ id, coverPath }) => ({
    coverPath,
    keep: () => setFetchedAlbumCover(database, id, coverPath),
  }));
}

/** Albums that got the same name on two phones become one, using the online id. */
async function joinSameAlbums(
  { database, files }: SyncOptions,
  online: readonly Album[],
): Promise<number> {
  const same = findSameAlbums(await getAllAlbums(database), online);
  for (const pair of same) {
    await inTransaction(database, async () => {
      await saveAlbum(database, joinedAlbum(pair));
      await deleteAlbum(database, pair.here.id);
    });
    if (pair.here.coverPath && pair.online.coverPath) {
      files.remove(pair.here.coverPath);
    }
  }
  return same.length;
}

function joinedAlbum({ here, online }: SameAlbum): Album {
  const songIds = [...new Set([...online.songIds, ...here.songIds])];
  const takesOnlineCover = online.coverPath !== null;
  const isNews =
    songIds.length > online.songIds.length || (!takesOnlineCover && here.coverPath !== null);
  return {
    ...online,
    songIds,
    coverPath: takesOnlineCover ? null : here.coverPath, // the online one still has to be fetched
    color: takesOnlineCover ? online.color : here.color,
    // One step newer than the online version, so what was added on this phone is sent.
    updatedAt: isNews ? online.updatedAt + 1 : online.updatedAt,
  };
}
