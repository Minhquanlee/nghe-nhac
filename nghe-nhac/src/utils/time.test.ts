import { formatTime } from './time';

describe('formatTime', () => {
  it('formats seconds as m:ss', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(5)).toBe('0:05');
    expect(formatTime(125)).toBe('2:05');
  });

  it('rounds partial seconds down', () => {
    expect(formatTime(59.9)).toBe('0:59');
  });

  it('adds hours when needed', () => {
    expect(formatTime(3725)).toBe('1:02:05');
  });

  it('treats invalid values as zero', () => {
    expect(formatTime(-3)).toBe('0:00');
    expect(formatTime(Number.NaN)).toBe('0:00');
    expect(formatTime(Number.POSITIVE_INFINITY)).toBe('0:00');
  });
});
