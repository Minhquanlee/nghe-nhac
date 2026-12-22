import { describeSongs, formatClock, formatTime, formatTotalDuration } from './time';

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

describe('formatClock', () => {
  it('shows the time of day with two digits each', () => {
    expect(formatClock(new Date(2026, 11, 22, 7, 5).getTime())).toBe('07:05');
    expect(formatClock(new Date(2026, 11, 22, 23, 59).getTime())).toBe('23:59');
  });
});

describe('formatTotalDuration', () => {
  it('rounds to whole minutes', () => {
    expect(formatTotalDuration(1380)).toBe('23 phút');
    expect(formatTotalDuration(1409)).toBe('23 phút');
    expect(formatTotalDuration(1411)).toBe('24 phút');
  });

  it('shows at least one minute for short lists', () => {
    expect(formatTotalDuration(49)).toBe('1 phút');
  });

  it('uses hours for long lists', () => {
    expect(formatTotalDuration(3600)).toBe('1 giờ');
    expect(formatTotalDuration(3900)).toBe('1 giờ 5 phút');
  });

  it('treats nothing as zero minutes', () => {
    expect(formatTotalDuration(0)).toBe('0 phút');
    expect(formatTotalDuration(Number.NaN)).toBe('0 phút');
  });
});

describe('describeSongs', () => {
  it('counts the songs and adds up their lengths', () => {
    const songs = [{ durationSec: 200 }, { durationSec: 220 }, { durationSec: null }];
    expect(describeSongs(songs)).toBe('3 bài · 7 phút');
  });

  it('leaves out a length that is not known', () => {
    expect(describeSongs([{ durationSec: null }])).toBe('1 bài');
  });
});
