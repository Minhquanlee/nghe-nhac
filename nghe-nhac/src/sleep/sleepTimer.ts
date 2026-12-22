// Sleep timer rules: pure functions, tested with Jest.

export type SleepTimer =
  /** Stops at a fixed moment (Date.now() milliseconds). */
  | { kind: 'minutes'; endsAt: number }
  /** Stops when the current song ends. */
  | { kind: 'endOfTrack' }
  | null;

export interface TrackTime {
  /** Seconds. */
  currentTime: number;
  /** Seconds; 0 while unknown. */
  duration: number;
}

/** Minutes offered in the sleep timer sheet. */
export const SLEEP_PRESETS = [5, 10, 15, 30, 45, 60, 90] as const;
/** A minutes timer fades the music out over its last 30 seconds. */
export const FADE_MS = 30_000;
/** The end-of-song timer fades over the last 5 seconds of the song. */
export const END_OF_TRACK_FADE_SEC = 5;
/** Stop this close to the end so the next song never starts. */
const END_OF_TRACK_STOP_SEC = 0.6;

export function minutesTimer(minutes: number, now: number): SleepTimer {
  return { kind: 'minutes', endsAt: now + minutes * 60_000 };
}

function secondsLeftInTrack(track: TrackTime | undefined): number | null {
  if (!track || track.duration <= 0) {
    return null;
  }
  return Math.max(track.duration - track.currentTime, 0);
}

/** Time until the timer stops the music, or null when there is no timer or it cannot be known yet. */
export function remainingMs(timer: SleepTimer, now: number, track?: TrackTime): number | null {
  if (!timer) {
    return null;
  }
  if (timer.kind === 'minutes') {
    return Math.max(timer.endsAt - now, 0);
  }
  const seconds = secondsLeftInTrack(track);
  return seconds === null ? null : Math.round(seconds * 1000);
}

/** Volume between 1 (normal) and 0 (silent) for the fade-out. */
export function volumeFor(timer: SleepTimer, now: number, track?: TrackTime): number {
  if (!timer) {
    return 1;
  }
  if (timer.kind === 'minutes') {
    const left = timer.endsAt - now;
    return Math.min(Math.max(left / FADE_MS, 0), 1);
  }
  const seconds = secondsLeftInTrack(track);
  if (seconds === null) {
    return 1;
  }
  return Math.min(Math.max(seconds / END_OF_TRACK_FADE_SEC, 0), 1);
}

/** Whether the music should be paused now. */
export function shouldStop(timer: SleepTimer, now: number, track?: TrackTime): boolean {
  if (!timer) {
    return false;
  }
  if (timer.kind === 'minutes') {
    return now >= timer.endsAt;
  }
  const seconds = secondsLeftInTrack(track);
  return seconds !== null && seconds <= END_OF_TRACK_STOP_SEC;
}
