import { estimatePosition } from '@/player/position';
import { usePlayerStore } from '@/stores/playerStore';

import { findActiveLine, type LyricLine } from './lrc';

/** Timers may ring a moment early, and nobody sees this delay. */
const MARGIN_MS = 40;

/**
 * Tells which line is sung, now and whenever that changes, until the returned function is called.
 *
 * It waits for the next line instead of looking at every frame. An iPhone does not slow frames
 * down while the app is in the background: they came without a pause, and after a minute of that
 * iOS ended the app, and the music with it.
 */
export function followLines(
  lines: readonly LyricLine[],
  onLine: (index: number) => void,
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let sungLine: number | undefined;

  function look(): void {
    clearTimeout(timer);
    const position = estimatePosition();
    const index = findActiveLine(lines, position);
    if (index !== sungLine) {
      sungLine = index;
      onLine(index);
    }
    const next = lines[index + 1];
    if (next && usePlayerStore.getState().isPlaying) {
      timer = setTimeout(look, (next.time - position) * 1000 + MARGIN_MS);
    }
  }

  look();
  const stop = usePlayerStore.subscribe(look); // the music was paused, or another place chosen
  return () => {
    clearTimeout(timer);
    stop();
  };
}
