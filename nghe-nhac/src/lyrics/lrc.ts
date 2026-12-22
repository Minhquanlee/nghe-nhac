// LRC lyrics: "[mm:ss.xx]line" per line. Pure TypeScript, tested with Jest.

export interface LyricLine {
  /** Seconds from the start of the song. */
  time: number;
  text: string;
}

export interface ParsedLrc {
  lines: LyricLine[];
  offsetMs: number;
}

const TIME_TAG = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
const OFFSET_TAG = /\[offset:\s*([+-]?\d+)\s*\]/i;

function toSeconds(match: RegExpExecArray): number {
  const minutes = Number(match[1]);
  const seconds = Number(match[2]);
  const fraction = match[3] ? Number(match[3]) / 10 ** match[3].length : 0;
  return minutes * 60 + seconds + fraction;
}

function roundMs(seconds: number): number {
  return Math.round(seconds * 1000) / 1000;
}

/** Parses LRC text into timed lines sorted by time, with the [offset:] tag applied. */
export function parseLrc(text: string): ParsedLrc {
  let offsetMs = 0;
  const lines: LyricLine[] = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trimStart();
    const offset = OFFSET_TAG.exec(line);
    if (offset) {
      offsetMs = Number(offset[1]);
      continue;
    }

    // Time tags sit at the start of the line, one after another.
    const times: number[] = [];
    let textStart = 0;
    TIME_TAG.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = TIME_TAG.exec(line)) !== null && match.index === textStart) {
      times.push(toSeconds(match));
      textStart = TIME_TAG.lastIndex;
    }
    const lineText = line.slice(textStart).trim();
    for (const time of times) {
      lines.push({ time, text: lineText });
    }
  }

  // A positive offset makes the lyrics appear sooner.
  const shift = offsetMs / 1000;
  return {
    offsetMs,
    lines: lines
      .map((line) => ({ time: Math.max(0, roundMs(line.time - shift)), text: line.text }))
      .sort((a, b) => a.time - b.time),
  };
}

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

/** Writes timed lines as LRC text: "[mm:ss.xx]line" per line. */
export function serializeLrc(lines: readonly LyricLine[]): string {
  return lines
    .map((line) => {
      const hundredths = Math.round(Math.max(line.time, 0) * 100);
      const minutes = Math.floor(hundredths / 6000);
      const seconds = Math.floor((hundredths % 6000) / 100);
      return `[${twoDigits(minutes)}:${twoDigits(seconds)}.${twoDigits(hundredths % 100)}]${line.text}`;
    })
    .join('\n');
}

/** Pasted lyrics as a list of non-empty, trimmed lines. */
export function splitLyricLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * Timed lines with other words: the first line of the text takes the place of the first one, and
 * so on. Null when there are more or fewer lines than before, for then the times no longer fit.
 */
export function replaceWords(lines: readonly LyricLine[], text: string): LyricLine[] | null {
  const words = splitLyricLines(text);
  if (words.length !== lines.filter((line) => line.text).length) {
    return null;
  }
  let next = 0;
  return lines.map((line) => (line.text ? { time: line.time, text: words[next++] } : line));
}

/** Index of the line being sung at `time` seconds, or -1 before the first line. */
export function findActiveLine(lines: readonly LyricLine[], time: number): number {
  let low = 0;
  let high = lines.length - 1;
  let result = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (lines[middle].time <= time) {
      result = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return result;
}
