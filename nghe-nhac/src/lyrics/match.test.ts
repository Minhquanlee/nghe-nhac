import { buildSearchQueries, cleanTitle, pickBestLyrics, type LyricsCandidate } from './match';

function candidate(overrides: Partial<LyricsCandidate>): LyricsCandidate {
  return {
    id: 1,
    trackName: 'Bóng Phù Hoa',
    artistName: 'TVS',
    albumName: '',
    duration: 353,
    instrumental: false,
    plainLyrics: 'lời',
    syncedLyrics: '[00:01.00]lời',
    ...overrides,
  };
}

describe('cleanTitle', () => {
  it('removes download-site names and trailing numbers', () => {
    expect(cleanTitle('snapvideo--Ba Toi 2k26 ( TVS )-3888')).toBe('Ba Toi 2k26 ( TVS )');
  });

  it('returns nothing when only noise is left', () => {
    expect(cleanTitle('snaptik.vn 7615857287512526088')).toBe('');
  });

  it('removes video tags in brackets', () => {
    expect(cleanTitle('Chúng Ta Của Hiện Tại (Official MV)')).toBe('Chúng Ta Của Hiện Tại');
    expect(cleanTitle('Song Name [Lyrics]')).toBe('Song Name');
  });

  it('keeps normal titles', () => {
    expect(cleanTitle('Bóng Phù Hoa - TVS')).toBe('Bóng Phù Hoa - TVS');
  });
});

describe('buildSearchQueries', () => {
  it('searches title with artist first, then the title alone', () => {
    expect(buildSearchQueries({ title: 'Bóng Phù Hoa - TVS', artist: null })).toEqual([
      'Bóng Phù Hoa TVS',
      'Bóng Phù Hoa',
    ]);
  });

  it('adds the artist tag without repeating words', () => {
    expect(buildSearchQueries({ title: 'IDK - MCK', artist: 'MCK // Nger' })).toEqual([
      'IDK MCK Nger',
      'IDK',
    ]);
  });

  it('drops a bracketed name for the title-only search', () => {
    expect(
      buildSearchQueries({ title: 'snapvideo--Ba Toi 2k26 ( TVS )-3888', artist: null }),
    ).toEqual(['Ba Toi 2k26 TVS', 'Ba Toi 2k26']);
  });

  it('searches once when both searches would be the same', () => {
    expect(buildSearchQueries({ title: 'Nơi Này Có Anh', artist: null })).toEqual(['Nơi Này Có Anh']);
  });

  it('returns no search when the title is only noise', () => {
    expect(buildSearchQueries({ title: 'snaptik.vn 7615857287512526088', artist: null })).toEqual([]);
  });
});

describe('pickBestLyrics', () => {
  const song = { title: 'Bóng Phù Hoa - TVS', artist: null, durationSec: 353 };

  it('picks a matching record with synced lyrics', () => {
    expect(pickBestLyrics([candidate({ id: 7 })], song)?.id).toBe(7);
  });

  it('matches titles without accents', () => {
    const match = pickBestLyrics([candidate({ id: 3, trackName: 'Bong Phu Hoa' })], song);
    expect(match?.id).toBe(3);
  });

  it('skips instrumental records and records without lyrics', () => {
    expect(
      pickBestLyrics(
        [
          candidate({ id: 1, instrumental: true, plainLyrics: null, syncedLyrics: null }),
          candidate({ id: 2, plainLyrics: null, syncedLyrics: null }),
        ],
        song,
      ),
    ).toBeNull();
  });

  it('rejects records whose length is far from the song', () => {
    expect(pickBestLyrics([candidate({ duration: 200 })], song)).toBeNull();
  });

  it('rejects records for a different song', () => {
    expect(pickBestLyrics([candidate({ trackName: 'Một Bài Khác Hẳn' })], song)).toBeNull();
  });

  it('prefers synced lyrics over plain lyrics', () => {
    const plainOnly = candidate({ id: 1, syncedLyrics: null });
    const synced = candidate({ id: 2 });
    expect(pickBestLyrics([plainOnly, synced], song)?.id).toBe(2);
  });

  it('prefers the closer length when both have synced lyrics', () => {
    const far = candidate({ id: 1, duration: 360 });
    const close = candidate({ id: 2, duration: 354 });
    expect(pickBestLyrics([far, close], song)?.id).toBe(2);
  });
});
