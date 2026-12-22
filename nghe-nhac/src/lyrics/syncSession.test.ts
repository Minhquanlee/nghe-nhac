import {
  createSyncSession,
  isSyncComplete,
  stampLine,
  syncedLines,
  undoStamp,
} from './syncSession';

const LINES = ['một', 'hai', 'ba'];

describe('sync session', () => {
  it('starts at the first line with no times', () => {
    const session = createSyncSession(LINES);
    expect(session.cursor).toBe(0);
    expect(session.stamps).toEqual([null, null, null]);
    expect(isSyncComplete(session)).toBe(false);
  });

  it('stamps lines in order', () => {
    const session = stampLine(stampLine(createSyncSession(LINES), 1.2), 4.5);
    expect(session.cursor).toBe(2);
    expect(session.stamps).toEqual([1.2, 4.5, null]);
  });

  it('never gives a line an earlier time than the line before it', () => {
    const session = stampLine(stampLine(createSyncSession(LINES), 5), 3);
    expect(session.stamps[1]).toBe(5);
  });

  it('is complete after the last line and ignores extra taps', () => {
    let session = createSyncSession(LINES);
    for (const time of [1, 2, 3, 4]) {
      session = stampLine(session, time);
    }
    expect(isSyncComplete(session)).toBe(true);
    expect(session.stamps).toEqual([1, 2, 3]);
  });

  it('undo clears the last time and rewinds 3 seconds before it', () => {
    const stamped = stampLine(stampLine(createSyncSession(LINES), 1), 10);
    const { session, seekTo } = undoStamp(stamped);
    expect(session.cursor).toBe(1);
    expect(session.stamps).toEqual([1, null, null]);
    expect(seekTo).toBe(7);
  });

  it('undo does nothing before the first tap', () => {
    const session = createSyncSession(LINES);
    expect(undoStamp(session)).toEqual({ session, seekTo: null });
  });

  it('turns the stamped lines into timed lyrics', () => {
    const session = stampLine(stampLine(createSyncSession(LINES), 1), 2);
    expect(syncedLines(session)).toEqual([
      { time: 1, text: 'một' },
      { time: 2, text: 'hai' },
    ]);
  });
});
