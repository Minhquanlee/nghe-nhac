import { FADE_MS, minutesTimer, remainingMs, shouldStop, volumeFor } from './sleepTimer';

describe('minutes timer', () => {
  const now = 1_000_000;
  const endsAt = now + 10 * 60_000;
  const timer = minutesTimer(10, now);

  it('ends after the chosen number of minutes', () => {
    expect(timer).toEqual({ kind: 'minutes', endsAt });
  });

  it('keeps full volume until the last 30 seconds', () => {
    expect(volumeFor(timer, now)).toBe(1);
    expect(volumeFor(timer, endsAt - FADE_MS)).toBe(1);
  });

  it('fades out during the last 30 seconds', () => {
    expect(volumeFor(timer, endsAt - 15_000)).toBeCloseTo(0.5);
  });

  it('stops when the time is up', () => {
    expect(shouldStop(timer, endsAt - 1)).toBe(false);
    expect(shouldStop(timer, endsAt)).toBe(true);
    expect(volumeFor(timer, endsAt)).toBe(0);
  });

  it('reports the time left, never below zero', () => {
    expect(remainingMs(timer, now + 60_000)).toBe(9 * 60_000);
    expect(remainingMs(timer, endsAt + 5_000)).toBe(0);
  });
});

describe('end-of-song timer', () => {
  const timer = { kind: 'endOfTrack' } as const;
  const at = (currentTime: number) => ({ currentTime, duration: 200 });

  it('keeps full volume until the last 5 seconds', () => {
    expect(volumeFor(timer, 0, at(100))).toBe(1);
    expect(volumeFor(timer, 0, at(195))).toBe(1);
  });

  it('fades out over the last 5 seconds', () => {
    expect(volumeFor(timer, 0, at(197.5))).toBeCloseTo(0.5);
  });

  it('stops just before the song ends', () => {
    expect(shouldStop(timer, 0, at(199))).toBe(false);
    expect(shouldStop(timer, 0, at(199.5))).toBe(true);
  });

  it('waits while the song length is unknown', () => {
    const unknown = { currentTime: 0, duration: 0 };
    expect(shouldStop(timer, 0, unknown)).toBe(false);
    expect(volumeFor(timer, 0, unknown)).toBe(1);
    expect(remainingMs(timer, 0, unknown)).toBeNull();
  });

  it('reports the time left in the song', () => {
    expect(remainingMs(timer, 0, at(150))).toBe(50_000);
  });
});

describe('no timer', () => {
  it('never changes the volume or stops', () => {
    expect(volumeFor(null, 0)).toBe(1);
    expect(shouldStop(null, 0)).toBe(false);
    expect(remainingMs(null, 0)).toBeNull();
  });
});
