// Picks a song's background color from its cover. Pure functions, tested with Jest.
import { SECONDARY_TEXT_OPACITY } from '@/theme';

export interface Rgb {
  /** 0–255 */
  r: number;
  g: number;
  b: number;
}

export interface Hsl {
  /** 0–360 */
  h: number;
  /** 0–1 */
  s: number;
  l: number;
}

/** WCAG AA contrast for normal text. */
const MIN_CONTRAST = 4.5;
const HUE_BUCKETS = 36;
/** Below this saturation a pixel counts as gray. */
const GRAY_SATURATION = 0.12;
/** A cover with less color than this share of its pixels is treated as black and white. */
const MIN_COLORFUL_SHARE = 0.1;

export function hexToRgb(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return { r: (value >> 16) & 0xff, g: (value >> 8) & 0xff, b: value & 0xff };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  return `#${[r, g, b].map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`;
}

export function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const range = max - min;
  const l = (max + min) / 2;
  if (range === 0) {
    return { h: 0, s: 0, l };
  }
  const s = range / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === red) {
    h = ((green - blue) / range + 6) % 6;
  } else if (max === green) {
    h = (blue - red) / range + 2;
  } else {
    h = (red - green) / range + 4;
  }
  return { h: h * 60, s: Math.min(s, 1), l };
}

export function hslToRgb({ h, s, l }: Hsl): Rgb {
  const chroma = (1 - Math.abs(2 * l - 1)) * s;
  const sector = (((h % 360) + 360) % 360) / 60;
  const second = chroma * (1 - Math.abs((sector % 2) - 1));
  const base = l - chroma / 2;
  const [red, green, blue] = [
    [chroma, second, 0],
    [second, chroma, 0],
    [0, chroma, second],
    [0, second, chroma],
    [second, 0, chroma],
    [chroma, 0, second],
  ][Math.floor(sector)];
  return {
    r: Math.round((red + base) * 255),
    g: Math.round((green + base) * 255),
    b: Math.round((blue + base) * 255),
  };
}

function linearChannel(value: number): number {
  const channel = value / 255;
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

/** WCAG contrast ratio between this color and white: 1 (white) to 21 (black). */
export function contrastWithWhite({ r, g, b }: Rgb): number {
  const luminance =
    0.2126 * linearChannel(r) + 0.7152 * linearChannel(g) + 0.0722 * linearChannel(b);
  return 1.05 / (luminance + 0.05);
}

/** Contrast of see-through white text (artist, times, dimmed lyric lines) on this background. */
export function whiteTextContrast(background: Rgb, opacity: number): number {
  const mix = (channel: number) => 255 * opacity + channel * (1 - opacity);
  const text = { r: mix(background.r), g: mix(background.g), b: mix(background.b) };
  return contrastWithWhite(background) / contrastWithWhite(text);
}

interface Bucket {
  count: number;
  weight: number;
  r: number;
  g: number;
  b: number;
}

function emptyBucket(): Bucket {
  return { count: 0, weight: 0, r: 0, g: 0, b: 0 };
}

function addPixel(bucket: Bucket, color: Rgb, weight: number): void {
  bucket.count += 1;
  bucket.weight += weight;
  bucket.r += color.r;
  bucket.g += color.g;
  bucket.b += color.b;
}

function averageColor(bucket: Bucket): Rgb {
  return {
    r: Math.round(bucket.r / bucket.count),
    g: Math.round(bucket.g / bucket.count),
    b: Math.round(bucket.b / bucket.count),
  };
}

/**
 * The color a cover is remembered by: the hue with the most vivid pixels, or gray for a
 * black-and-white cover. Null when the picture is only white, black or transparent.
 */
export function pickDominantColor(rgba: Uint8Array): Rgb | null {
  const hues = Array.from({ length: HUE_BUCKETS }, emptyBucket);
  const gray = emptyBucket();
  let colorful = 0;

  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3] < 125) {
      continue;
    }
    const color = { r: rgba[i], g: rgba[i + 1], b: rgba[i + 2] };
    const { h, s, l } = rgbToHsl(color);
    if (l > 0.94 || l < 0.05) {
      continue;
    }
    if (s < GRAY_SATURATION) {
      addPixel(gray, color, 1);
      continue;
    }
    // Vivid, medium-bright pixels say more about a cover than pale or murky ones.
    const weight = s * (1 - Math.abs(2 * l - 1) * 0.7);
    addPixel(hues[Math.floor(h / (360 / HUE_BUCKETS)) % HUE_BUCKETS], color, weight);
    colorful += 1;
  }

  const total = colorful + gray.count;
  if (total === 0) {
    return null;
  }
  if (colorful / total < MIN_COLORFUL_SHARE) {
    return averageColor(gray);
  }

  // Count half of the neighbouring hues so one color split over two buckets still wins.
  let best = 0;
  let bestScore = -1;
  for (let i = 0; i < HUE_BUCKETS; i++) {
    if (hues[i].count === 0) {
      continue;
    }
    const before = hues[(i + HUE_BUCKETS - 1) % HUE_BUCKETS].weight;
    const after = hues[(i + 1) % HUE_BUCKETS].weight;
    const score = hues[i].weight + (before + after) / 2;
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return averageColor(hues[best]);
}

/** The same hue, dark enough for white text. Gray stays gray. */
export function backgroundFor(color: Rgb): string {
  const { h, s, l } = rgbToHsl(color);
  const saturation = s < GRAY_SATURATION ? s : Math.min(Math.max(s, 0.35), 0.8);
  let lightness = Math.min(Math.max(l, 0.2), 0.42);
  let result = hslToRgb({ h, s: saturation, l: lightness });
  while (
    whiteTextContrast(result, SECONDARY_TEXT_OPACITY) < MIN_CONTRAST &&
    lightness > 0.05
  ) {
    lightness -= 0.01;
    result = hslToRgb({ h, s: saturation, l: lightness });
  }
  return rgbToHex(result);
}

/** A steady color for songs without a cover: the same seed always gives the same color. */
export function colorFromSeed(seed: string): string {
  let hash = 0x811c9dc5; // FNV-1a
  for (let i = 0; i < seed.length; i++) {
    hash = Math.imul(hash ^ seed.charCodeAt(i), 0x01000193);
  }
  return backgroundFor(hslToRgb({ h: (hash >>> 0) % 360, s: 0.6, l: 0.4 }));
}

/** Darkens a color by `amount` (0 keeps it, 1 makes it black). */
export function shade(hex: string, amount: number): string {
  const { h, s, l } = rgbToHsl(hexToRgb(hex));
  return rgbToHex(hslToRgb({ h, s, l: l * (1 - amount) }));
}

/** The lyrics screen is a little darker than Now Playing, so lines not being sung stay readable. */
export function lyricsBackground(songColor: string): string {
  return shade(songColor, 0.25);
}
