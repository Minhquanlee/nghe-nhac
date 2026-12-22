import { usePlayerStore } from '@/stores/playerStore';

/**
 * Best guess of the playing position right now. The player reports the position a few
 * times per second; in between, add the time that has passed while the music is heard.
 */
export function estimatePosition(): number {
  const { currentTime, isBuffering, isPlaying, positionUpdatedAt } = usePlayerStore.getState();
  const isMoving = isPlaying && !isBuffering;
  const elapsed = isMoving ? Math.min((Date.now() - positionUpdatedAt) / 1000, 1) : 0;
  return currentTime + elapsed;
}
