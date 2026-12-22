import { findActiveLine, parseLrc, replaceWords, serializeLrc, splitLyricLines } from './lrc';

describe('serializeLrc', () => {
  it('writes one [mm:ss.xx] line per lyric line', () => {
    expect(
      serializeLrc([
        { time: 62.5, text: 'Câu hát' },
        { time: 5, text: '' },
      ]),
    ).toBe('[01:02.50]Câu hát\n[00:05.00]');
  });

  it('rounds to hundredths and carries into the next minute', () => {
    expect(serializeLrc([{ time: 59.999, text: 'a' }])).toBe('[01:00.00]a');
  });

  it('reads back to the same lines', () => {
    const lines = [
      { time: 1.25, text: 'một' },
      { time: 75.5, text: 'hai' },
    ];
    expect(parseLrc(serializeLrc(lines)).lines).toEqual(lines);
  });
});

describe('replaceWords', () => {
  const lines = [
    { time: 1, text: 'Câu môt' },
    { time: 5, text: '' },
    { time: 9, text: 'Câu hai' },
  ];

  it('keeps the times when only words change, whatever happens to the empty lines', () => {
    const corrected = [{ time: 1, text: 'Câu một' }, lines[1], lines[2]];
    expect(replaceWords(lines, 'Câu một\n\nCâu hai')).toEqual(corrected);
    expect(replaceWords(lines, 'Câu một\nCâu hai\n\n')).toEqual(corrected);
  });

  it('gives up when a line was added or removed', () => {
    expect(replaceWords(lines, 'Câu một')).toBeNull();
    expect(replaceWords(lines, 'Câu một\nCâu mới\nCâu hai')).toBeNull();
  });
});

describe('splitLyricLines', () => {
  it('trims lines and drops empty ones', () => {
    expect(splitLyricLines('  Câu 1 \r\n\n Câu 2\n   \n')).toEqual(['Câu 1', 'Câu 2']);
  });
});

describe('parseLrc', () => {
  it('finds no timed lines in plain text', () => {
    expect(parseLrc('Lời thường\nhát lúc [00:12.30] này\n[ti:Bài hát]').lines).toEqual([]);
  });

  it('reads a timed line', () => {
    expect(parseLrc('[01:02.50]Câu hát').lines).toEqual([{ time: 62.5, text: 'Câu hát' }]);
  });

  it('accepts minutes and seconds with 0 to 3 fraction digits', () => {
    const { lines } = parseLrc('[00:01]a\n[00:02.5]b\n[00:03.25]c\n[00:04.125]d\n[00:05:50]e');
    expect(lines.map((line) => line.time)).toEqual([1, 2.5, 3.25, 4.125, 5.5]);
  });

  it('splits a line with several time tags', () => {
    expect(parseLrc('[00:10.00][00:50.00]Điệp khúc').lines).toEqual([
      { time: 10, text: 'Điệp khúc' },
      { time: 50, text: 'Điệp khúc' },
    ]);
  });

  it('applies the offset tag and ignores other tags', () => {
    const { lines, offsetMs } = parseLrc('[ti:Bài hát]\n[ar:Ca sĩ]\n[offset:+500]\n[00:10.00]a');
    expect(offsetMs).toBe(500);
    expect(lines).toEqual([{ time: 9.5, text: 'a' }]);
  });

  it('sorts lines by time and keeps empty lines as pauses', () => {
    const { lines } = parseLrc('[00:20.00]second\r\n[00:05.00]\n[00:10.00]first');
    expect(lines).toEqual([
      { time: 5, text: '' },
      { time: 10, text: 'first' },
      { time: 20, text: 'second' },
    ]);
  });

  it('ignores lines without a time tag', () => {
    expect(parseLrc('no tag here\n[00:01.00]ok').lines).toEqual([{ time: 1, text: 'ok' }]);
  });
});

describe('findActiveLine', () => {
  const lines = [
    { time: 5, text: 'a' },
    { time: 10, text: 'b' },
    { time: 15, text: 'c' },
  ];

  it('returns -1 before the first line', () => {
    expect(findActiveLine(lines, 4.99)).toBe(-1);
  });

  it('returns the line whose time has been reached', () => {
    expect(findActiveLine(lines, 5)).toBe(0);
    expect(findActiveLine(lines, 12)).toBe(1);
    expect(findActiveLine(lines, 15)).toBe(2);
  });

  it('stays on the last line after the end', () => {
    expect(findActiveLine(lines, 999)).toBe(2);
  });

  it('handles no lines', () => {
    expect(findActiveLine([], 10)).toBe(-1);
  });
});
