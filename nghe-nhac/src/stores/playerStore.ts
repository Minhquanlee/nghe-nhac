import { create } from 'zustand';

import type { Queue, RepeatMode } from '@/player/queue';

export interface PlayerState {
  queue: Queue;
  repeat: RepeatMode;
  /** The user wants music. It may still be loading. */
  isPlaying: boolean;
  /** Nothing is heard yet because the song is still loading. */
  isBuffering: boolean;
  /** A song that was tapped and is waiting for its link; the music before it still plays. */
  preparingId: string | null;
  /** Seconds into the current song. */
  currentTime: number;
  /** When currentTime was last set (Date.now()), to estimate the position between updates. */
  positionUpdatedAt: number;
  /** Length of the current song in seconds, 0 while unknown. */
  duration: number;
}

export const EMPTY_QUEUE: Queue = { original: [], order: [], index: 0, shuffle: false };

export const usePlayerStore = create<PlayerState>()(() => ({
  queue: EMPTY_QUEUE,
  repeat: 'off',
  isPlaying: false,
  isBuffering: false,
  preparingId: null,
  currentTime: 0,
  positionUpdatedAt: 0,
  duration: 0,
}));

export function selectCurrentSongId(state: PlayerState): string | undefined {
  return state.queue.order[state.queue.index];
}

/** True for songs of the list being played, whose files must stay in place. */
export function isInQueue(songId: string): boolean {
  return usePlayerStore.getState().queue.original.includes(songId);
}
