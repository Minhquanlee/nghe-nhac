// Timing lyrics by hand: the user taps once at the start of each line while the song plays.
import type { LyricLine } from './lrc';

export interface SyncSession {
  lines: string[];
  /** Start time in seconds for each line, null until tapped. */
  stamps: (number | null)[];
  /** Index of the next line to tap. */
  cursor: number;
}

/** Seconds to rewind before an undone line, so it can be tapped again in time. */
const UNDO_REWIND_SEC = 3;

export function createSyncSession(lines: string[]): SyncSession {
  return { lines, stamps: lines.map(() => null), cursor: 0 };
}

export function isSyncComplete(session: SyncSession): boolean {
  return session.cursor >= session.lines.length;
}

/** Gives the next line the time `time`; never earlier than the line before it. */
export function stampLine(session: SyncSession, time: number): SyncSession {
  if (isSyncComplete(session)) {
    return session;
  }
  const previous = session.cursor > 0 ? (session.stamps[session.cursor - 1] ?? 0) : 0;
  const stamps = [...session.stamps];
  stamps[session.cursor] = Math.max(time, previous);
  return { ...session, stamps, cursor: session.cursor + 1 };
}

/** Removes the last tap. Returns where to rewind the song to tap that line again. */
export function undoStamp(session: SyncSession): { session: SyncSession; seekTo: number | null } {
  if (session.cursor === 0) {
    return { session, seekTo: null };
  }
  const index = session.cursor - 1;
  const removed = session.stamps[index] ?? 0;
  const stamps = [...session.stamps];
  stamps[index] = null;
  return {
    session: { ...session, stamps, cursor: index },
    seekTo: Math.max(0, removed - UNDO_REWIND_SEC),
  };
}

/** The lines tapped so far, with their times. */
export function syncedLines(session: SyncSession): LyricLine[] {
  return session.lines.flatMap((text, index) => {
    const time = session.stamps[index];
    return time === null ? [] : [{ time, text }];
  });
}
