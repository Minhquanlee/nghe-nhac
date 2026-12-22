import { create } from 'zustand';

import { minutesTimer, type SleepTimer } from '@/sleep/sleepTimer';

interface SleepState {
  timer: SleepTimer;
  /** Time left; refreshed every second by the sleep timer runner. Null when unknown. */
  remainingMs: number | null;
  setMinutes: (minutes: number) => void;
  setEndOfTrack: () => void;
  cancel: () => void;
}

export const useSleepStore = create<SleepState>()((set) => ({
  timer: null,
  remainingMs: null,
  setMinutes: (minutes) =>
    set({ timer: minutesTimer(minutes, Date.now()), remainingMs: minutes * 60_000 }),
  setEndOfTrack: () => set({ timer: { kind: 'endOfTrack' }, remainingMs: null }),
  cancel: () => set({ timer: null, remainingMs: null }),
}));
