import { usePlayerStore } from '@/stores/playerStore';

import { followLines } from './followLines';

const lines = [
  { time: 2, text: 'một' },
  { time: 5, text: 'hai' },
  { time: 30, text: 'ba' },
];
const heard: number[] = [];
let stop: () => void;

/** The player reports its position a few times per second. */
function playUntil(seconds: number): void {
  for (let at = usePlayerStore.getState().currentTime + 0.25; at <= seconds; at += 0.25) {
    jest.advanceTimersByTime(250);
    report(at);
  }
}
const report = (currentTime: number) =>
  usePlayerStore.setState({ currentTime, positionUpdatedAt: Date.now() });

beforeEach(() => {
  jest.useFakeTimers();
  heard.length = 0;
  usePlayerStore.setState({ isPlaying: true, isBuffering: false });
  report(0);
  stop = followLines(lines, (index) => heard.push(index));
});
afterEach(() => {
  stop();
  jest.useRealTimers();
});

test('tells the line at the start and each one when its time has come', () => {
  expect(heard).toEqual([-1]);
  playUntil(1.75);
  expect(heard).toEqual([-1]);
  jest.advanceTimersByTime(300); // between two reports of the player
  expect(heard).toEqual([-1, 0]);
  playUntil(31);
  expect(heard).toEqual([-1, 0, 1, 2]);
});

test('follows when the user chooses another place', () => {
  report(12);
  report(3);
  expect(heard).toEqual([-1, 1, 0]);
});

test('does not work on its own: in the background iOS would end the app for that', () => {
  const frame = jest.spyOn(globalThis, 'requestAnimationFrame');
  const timers = jest.spyOn(globalThis, 'setTimeout');
  playUntil(29);
  const reports = 29 * 4;
  expect(frame).not.toHaveBeenCalled();
  expect(timers.mock.calls.length).toBeLessThanOrEqual(reports + lines.length);
});

test('rests while the music is paused, and after the lyrics are closed', () => {
  usePlayerStore.setState({ isPlaying: false });
  expect(jest.getTimerCount()).toBe(0);
  usePlayerStore.setState({ isPlaying: true });
  expect(jest.getTimerCount()).toBe(1);
  stop();
  expect(jest.getTimerCount()).toBe(0);
  report(12);
  expect(heard).toEqual([-1]);
});
