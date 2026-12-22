// Runs the sleep timer: every second (and on every player update) it fades the volume
// and pauses the music when the time is up. It uses the clock, not a countdown,
// so it stays right even when the app runs in the background.
import { pausePlayback, setPlayerVolume } from '@/player/engine';
import { selectCurrentSongId, usePlayerStore, type PlayerState } from '@/stores/playerStore';
import { useSleepStore } from '@/stores/sleepStore';

import { remainingMs, shouldStop, volumeFor } from './sleepTimer';

const TICK_MS = 1000;
/** A song that changed this close to its end finished on its own (not skipped by the user). */
const NATURAL_END_WINDOW_SEC = 1.5;

let interval: ReturnType<typeof setInterval> | null = null;
let stopWatchingPlayer: (() => void) | null = null;
let finishing = false;

/** Starts watching the sleep timer store. Call once at startup. */
export function startSleepTimerRunner(): () => void {
  return useSleepStore.subscribe((state, previous) => {
    if (state.timer && !previous.timer) {
      begin();
    } else if (!state.timer && previous.timer) {
      end();
    } else if (state.timer !== previous.timer) {
      tick(); // a new timer replaced the old one
    }
  });
}

function begin(): void {
  interval ??= setInterval(tick, TICK_MS);
  stopWatchingPlayer ??= usePlayerStore.subscribe(onPlayerChange);
  tick();
}

function end(): void {
  if (interval) {
    clearInterval(interval);
    interval = null;
  }
  stopWatchingPlayer?.();
  stopWatchingPlayer = null;
  setPlayerVolume(1); // ready for the next time the user presses play
}

function onPlayerChange(state: PlayerState, previous: PlayerState): void {
  const { timer } = useSleepStore.getState();
  const songChanged = selectCurrentSongId(state) !== selectCurrentSongId(previous);
  if (timer?.kind === 'endOfTrack' && songChanged) {
    const endedOnItsOwn =
      previous.duration > 0 && previous.duration - previous.currentTime <= NATURAL_END_WINDOW_SEC;
    if (endedOnItsOwn) {
      finish();
      return;
    }
  }
  tick();
}

function tick(): void {
  const { timer, remainingMs: shown } = useSleepStore.getState();
  if (!timer) {
    return;
  }
  const { currentTime, duration } = usePlayerStore.getState();
  const now = Date.now();
  const track = { currentTime, duration };
  if (shouldStop(timer, now, track)) {
    finish();
    return;
  }
  setPlayerVolume(volumeFor(timer, now, track));
  const left = remainingMs(timer, now, track);
  if (wholeSeconds(left) !== wholeSeconds(shown)) {
    useSleepStore.setState({ remainingMs: left });
  }
}

function finish(): void {
  if (finishing) {
    return;
  }
  finishing = true;
  try {
    pausePlayback(); // stop while the volume is still faded
    useSleepStore.getState().cancel(); // end() then puts the volume back
  } finally {
    finishing = false;
  }
}

function wholeSeconds(ms: number | null): number | null {
  return ms === null ? null : Math.ceil(ms / 1000);
}
