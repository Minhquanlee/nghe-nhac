// Every song has a background color: taken from its cover once and stored, or derived from
// the name of its file when it has no cover.
import type { Song } from '@/db/songsRepo';
import { libraryUri } from '@/library/paths';
import { useLibraryStore } from '@/stores/libraryStore';

import { extractCoverColor } from './coverColor';
import { colorFromSeed } from './palette';

/** Colors are saved in groups so a big library does not redraw the list for every song. */
const BATCH_SIZE = 20;

/** Covers already tried since the app started, so an unreadable one is not retried in a loop. */
const attempted = new Set<string>();
let filling = false;

/** The file name never changes, so a song keeps its color when the user gives it another title. */
function seedColor(song: Song): string {
  return colorFromSeed(song.originalName);
}

export function songColor(song: Song): string {
  return song.color ?? seedColor(song);
}

/** Reads the cover color of every song that does not have one yet. */
async function fillMissingColors(): Promise<void> {
  if (filling) {
    return;
  }
  filling = true;
  try {
    for (;;) {
      const batch = useLibraryStore
        .getState()
        .songs.filter(({ color, coverPath }) => !color && coverPath && !attempted.has(coverPath))
        .slice(0, BATCH_SIZE);
      if (batch.length === 0) {
        return;
      }
      const colors = new Map<string, string>();
      for (const song of batch) {
        if (!song.coverPath) {
          continue;
        }
        attempted.add(song.coverPath);
        try {
          const color = await extractCoverColor(libraryUri(song.coverPath));
          colors.set(song.id, color ?? seedColor(song));
        } catch {
          // Unreadable cover: the color of the file name is used, and it is tried again next launch.
        }
      }
      await useLibraryStore.getState().saveColors(colors);
    }
  } finally {
    filling = false;
  }
}

function fillInBackground(): void {
  fillMissingColors().catch(() => {
    // Nothing is lost: songs keep the color of their file name until the next launch.
  });
}

/** Fills colors now and whenever songs or covers have arrived. Call once at startup. */
export function startColorFill(): void {
  fillInBackground();
  useLibraryStore.subscribe((state, previous) => {
    if (state.songs !== previous.songs) {
      fillInBackground();
    }
  });
}
