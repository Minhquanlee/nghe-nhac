// Client for LRCLIB (https://lrclib.net), a free lyrics database with timed (LRC) lyrics.
// LRCLIB asks clients to identify themselves and not to send requests in bursts.
import type { LyricsCandidate } from './match';

const SEARCH_URL = 'https://lrclib.net/api/search';
const CLIENT_NAME = 'LSR MUSIC v1.0.0 (personal music player app)';
const TIMEOUT_MS = 12_000;
/** Gap kept between two requests. */
const MIN_GAP_MS = 500;

export class LyricsLookupError extends Error {}

let queue: Promise<unknown> = Promise.resolve();
let lastRequestAt = 0;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Searches LRCLIB; requests run one at a time with a short gap between them. */
export function searchLrclib(query: string): Promise<LyricsCandidate[]> {
  const run = async () => {
    const wait = lastRequestAt + MIN_GAP_MS - Date.now();
    if (wait > 0) {
      await delay(wait);
    }
    lastRequestAt = Date.now();
    return request(query);
  };
  const result = queue.then(run, run);
  queue = result.catch(() => undefined);
  return result;
}

async function request(query: string): Promise<LyricsCandidate[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${SEARCH_URL}?q=${encodeURIComponent(query)}`, {
      headers: {
        Accept: 'application/json',
        'User-Agent': CLIENT_NAME,
        'Lrclib-Client': CLIENT_NAME,
      },
      signal: controller.signal,
    });
    if (response.status === 429) {
      throw new LyricsLookupError('Máy chủ lời bài hát đang bận, thử lại sau ít phút.');
    }
    if (!response.ok) {
      throw new LyricsLookupError(`Máy chủ lời bài hát báo lỗi ${response.status}.`);
    }
    const data: unknown = await response.json();
    return Array.isArray(data) ? data.flatMap(toCandidate) : [];
  } catch (error) {
    if (error instanceof LyricsLookupError) {
      throw error;
    }
    throw new LyricsLookupError('Không kết nối được máy chủ lời bài hát. Kiểm tra mạng.');
  } finally {
    clearTimeout(timer);
  }
}

/** Keeps only well-formed records (as a one-item array) so bad data never reaches the app. */
function toCandidate(value: unknown): LyricsCandidate[] {
  if (typeof value !== 'object' || value === null) {
    return [];
  }
  const record = value as Record<string, unknown>;
  if (typeof record.id !== 'number' || typeof record.trackName !== 'string') {
    return [];
  }
  return [
    {
      id: record.id,
      trackName: record.trackName,
      artistName: typeof record.artistName === 'string' ? record.artistName : '',
      albumName: typeof record.albumName === 'string' ? record.albumName : '',
      duration: typeof record.duration === 'number' ? record.duration : 0,
      instrumental: record.instrumental === true,
      plainLyrics: typeof record.plainLyrics === 'string' ? record.plainLyrics : null,
      syncedLyrics: typeof record.syncedLyrics === 'string' ? record.syncedLyrics : null,
    },
  ];
}
