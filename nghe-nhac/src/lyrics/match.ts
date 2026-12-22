// Turns a song's (often messy) title into an LRCLIB search and picks the right result.
import { normalizeVi } from '@/utils/vi';

/** A lyrics record as returned by https://lrclib.net/api/search. */
export interface LyricsCandidate {
  id: number;
  trackName: string;
  artistName: string;
  albumName: string;
  /** Seconds. */
  duration: number;
  instrumental: boolean;
  plainLyrics: string | null;
  syncedLyrics: string | null;
}

export interface SongForLyrics {
  title: string;
  artist: string | null;
  durationSec?: number | null;
}

/** Names of download sites that end up in file names. */
const SITE_NOISE =
  /\b(?:snapvideo|snaptik(?:\.vn)?|ssstik(?:\.io)?|y2mate(?:\.com)?|ytmp3(?:\.cc)?|savefrom(?:\.net)?|tiktok)\b[\s._-]*/gi;
/** Bracketed video labels such as "(Official MV)" or "[Lyrics]". */
const VIDEO_LABEL =
  /\s*[([][^)\]]*\b(?:official|mv|m\/v|lyrics?|video|audio|visuali[sz]er|hd|4k)\b[^)\]]*[)\]]/gi;
/** A number glued to the end with a dash, like "-3888". */
const TRAILING_NUMBER = /[_-]+\d{3,}\s*$/;
/** Long ID numbers, like "7615857287512526088". */
const LONG_NUMBER = /\b\d{6,}\b/g;
const PUNCTUATION = /[()[\]{}|/\\,;:!?"“”'’_\-–—&+.]+/g;
const FEATURING = /\b(?:ft|feat|featuring|x)\b/gi;

const MAX_DURATION_DIFF_SEC = 10;
const MIN_TITLE_OVERLAP = 0.6;

/** Removes download-site names, video labels and ID numbers from a title. */
export function cleanTitle(title: string): string {
  return title
    .replace(SITE_NOISE, '')
    .replace(VIDEO_LABEL, '')
    .replace(TRAILING_NUMBER, '')
    .replace(LONG_NUMBER, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s._|-]+|[\s._|-]+$/g, '');
}

function words(text: string): string[] {
  return text.replace(PUNCTUATION, ' ').replace(FEATURING, ' ').split(/\s+/).filter(Boolean);
}

function normalizedWords(text: string): string[] {
  return words(text)
    .map((word) => normalizeVi(word))
    .filter(Boolean);
}

/** The words of `text` without punctuation, each word once (ignoring accents and case). */
function uniqueWords(text: string): string | null {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const word of words(text)) {
    const key = normalizeVi(word);
    if (key && !seen.has(key)) {
      seen.add(key);
      unique.push(word);
    }
  }
  return unique.length > 0 ? unique.join(' ') : null;
}

/** "Bóng Phù Hoa - TVS" → "Bóng Phù Hoa"; also drops bracketed parts like "( TVS )". */
function titleWithoutArtist(title: string): string {
  const [firstPart] = title.split(/\s+[-–—]\s+/);
  return firstPart.replace(/\s*[([][^)\]]*[)\]]\s*/g, ' ').trim();
}

/**
 * Searches to try on LRCLIB, best first: title plus artist, then the title alone
 * (file names often carry a wrong or extra artist). Empty when the title is only noise.
 */
export function buildSearchQueries(song: SongForLyrics): string[] {
  const title = cleanTitle(song.title);
  if (!title) {
    return [];
  }
  const queries = [uniqueWords(`${title} ${song.artist ?? ''}`), uniqueWords(titleWithoutArtist(title))];
  return [...new Set(queries.filter((query): query is string => query !== null))];
}

/**
 * The record that best fits the song, or null. A record must have lyrics, a track name whose
 * words appear in the song's title or artist, and (when both lengths are known) about the same length.
 */
export function pickBestLyrics(
  candidates: readonly LyricsCandidate[],
  song: SongForLyrics,
): LyricsCandidate | null {
  const songWords = new Set(normalizedWords(`${cleanTitle(song.title)} ${song.artist ?? ''}`));
  let best: LyricsCandidate | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;

  for (const candidate of candidates) {
    if (candidate.instrumental || (!candidate.syncedLyrics && !candidate.plainLyrics)) {
      continue;
    }
    const trackWords = normalizedWords(candidate.trackName);
    if (trackWords.length === 0) {
      continue;
    }
    const overlap = trackWords.filter((word) => songWords.has(word)).length / trackWords.length;
    if (overlap < MIN_TITLE_OVERLAP) {
      continue;
    }

    let score = overlap * 100;
    if (song.durationSec && candidate.duration > 0) {
      const difference = Math.abs(song.durationSec - candidate.duration);
      if (difference > MAX_DURATION_DIFF_SEC) {
        continue;
      }
      score -= difference * 2;
    }
    if (candidate.syncedLyrics) {
      score += 30;
    }
    if (normalizedWords(candidate.artistName).some((word) => songWords.has(word))) {
      score += 10;
    }
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return best;
}
