import { onColor, SECONDARY_TEXT_OPACITY } from '@/theme';

import {
  backgroundFor,
  colorFromSeed,
  contrastWithWhite,
  hexToRgb,
  hslToRgb,
  lyricsBackground,
  pickDominantColor,
  rgbToHex,
  rgbToHsl,
  shade,
  whiteTextContrast,
  type Rgb,
} from './palette';

/** RGBA pixels: each entry is [r, g, b, howMany], optional alpha via fifth item. */
function image(...parts: [number, number, number, number, number?][]): Uint8Array {
  const bytes: number[] = [];
  for (const [r, g, b, count, alpha = 255] of parts) {
    for (let i = 0; i < count; i++) {
      bytes.push(r, g, b, alpha);
    }
  }
  return Uint8Array.from(bytes);
}

describe('color conversions', () => {
  it('converts hex and RGB both ways', () => {
    expect(hexToRgb('#1d4ed8')).toEqual({ r: 29, g: 78, b: 216 });
    expect(rgbToHex({ r: 29, g: 78, b: 216 })).toBe('#1d4ed8');
  });

  it('converts RGB to HSL and back', () => {
    const color: Rgb = { r: 200, g: 120, b: 40 };
    const back = hslToRgb(rgbToHsl(color));
    expect(Math.abs(back.r - color.r)).toBeLessThanOrEqual(1);
    expect(Math.abs(back.g - color.g)).toBeLessThanOrEqual(1);
    expect(Math.abs(back.b - color.b)).toBeLessThanOrEqual(1);
  });

  it('measures contrast with white text', () => {
    expect(contrastWithWhite({ r: 0, g: 0, b: 0 })).toBeCloseTo(21, 0);
    expect(contrastWithWhite({ r: 255, g: 255, b: 255 })).toBeCloseTo(1, 5);
    expect(contrastWithWhite(hexToRgb('#2563eb'))).toBeCloseTo(5.17, 1);
  });
});

describe('pickDominantColor', () => {
  it('finds the color of a single-color cover', () => {
    const color = pickDominantColor(image([220, 30, 30, 64]));
    expect(color?.r).toBeGreaterThan(200);
    expect(color?.g).toBeLessThan(50);
  });

  it('picks the color that covers most of the picture', () => {
    const color = pickDominantColor(image([30, 60, 220, 70], [220, 30, 30, 30]));
    expect(color?.b).toBeGreaterThan(color?.r ?? 0);
  });

  it('prefers a vivid part over a gray background', () => {
    const color = pickDominantColor(image([128, 128, 128, 80], [220, 30, 30, 20]));
    expect(color?.r).toBeGreaterThan(200);
  });

  it('stays gray for an almost colorless cover', () => {
    const color = pickDominantColor(image([120, 120, 125, 95], [220, 30, 30, 5]));
    expect(color).not.toBeNull();
    expect(rgbToHsl(color as Rgb).s).toBeLessThan(0.15);
  });

  it('ignores white, black and transparent pixels', () => {
    expect(pickDominantColor(image([255, 255, 255, 50], [0, 0, 0, 50]))).toBeNull();
    expect(pickDominantColor(image([220, 30, 30, 20, 0]))).toBeNull();
  });
});

describe('backgroundFor', () => {
  it('keeps the hue but makes white text readable', () => {
    const background = hexToRgb(backgroundFor({ r: 250, g: 220, b: 40 }));
    expect(contrastWithWhite(background)).toBeGreaterThanOrEqual(4.5);
    const { h } = rgbToHsl(background);
    expect(h).toBeGreaterThan(35);
    expect(h).toBeLessThan(65);
  });

  it('leaves dark colors dark', () => {
    expect(contrastWithWhite(hexToRgb(backgroundFor({ r: 20, g: 30, b: 70 })))).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps gray covers gray', () => {
    expect(rgbToHsl(hexToRgb(backgroundFor({ r: 150, g: 150, b: 150 }))).s).toBeLessThan(0.15);
  });
});

describe('colorFromSeed', () => {
  it('gives each song the same color every time', () => {
    expect(colorFromSeed('song-1')).toBe(colorFromSeed('song-1'));
  });

  it('gives different songs different colors', () => {
    expect(colorFromSeed('song-1')).not.toBe(colorFromSeed('song-2'));
  });

  it('always works with white text', () => {
    for (const seed of ['a', 'b', 'c', 'Bóng Phù Hoa', '1234']) {
      expect(contrastWithWhite(hexToRgb(colorFromSeed(seed)))).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('text on every background the app can make', () => {
  const songColors: string[] = [];
  for (let h = 0; h < 360; h += 5) {
    for (const s of [0, 0.3, 0.6, 1]) {
      for (const l of [0.15, 0.4, 0.7, 0.9]) {
        songColors.push(backgroundFor(hslToRgb({ h, s, l })));
      }
    }
  }
  const lowestContrast = (backgrounds: string[], opacity: number) =>
    Math.min(...backgrounds.map((color) => whiteTextContrast(hexToRgb(color), opacity)));

  it('keeps secondary text readable', () => {
    expect(lowestContrast(songColors, SECONDARY_TEXT_OPACITY)).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps every lyric line readable, also the ones not being sung', () => {
    const backgrounds = songColors.map(lyricsBackground);
    // 3:1 is the WCAG minimum for large text.
    expect(lowestContrast(backgrounds, onColor.lineUpcoming)).toBeGreaterThanOrEqual(3);
    expect(lowestContrast(backgrounds, onColor.linePast)).toBeGreaterThanOrEqual(3);
  });

  it('dims sung lines more than lines still to come', () => {
    expect(onColor.linePast).toBeLessThan(onColor.lineUpcoming);
    expect(onColor.lineUpcoming).toBeLessThan(1);
  });
});

describe('shade', () => {
  it('makes a color darker', () => {
    const base = '#2563eb';
    expect(contrastWithWhite(hexToRgb(shade(base, 0.5)))).toBeGreaterThan(
      contrastWithWhite(hexToRgb(base)),
    );
  });
});
