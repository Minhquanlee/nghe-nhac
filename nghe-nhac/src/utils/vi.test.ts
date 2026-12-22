import { normalizeVi } from './vi';

describe('normalizeVi', () => {
  it('removes Vietnamese accents and lowercases', () => {
    expect(normalizeVi('Người Lạ Ơi')).toBe('nguoi la oi');
    expect(normalizeVi('ĐÀ LẠT')).toBe('da lat');
    expect(normalizeVi('Bóng Phù Hoa')).toBe('bong phu hoa');
  });

  it('gives the same result for decomposed (NFD) text', () => {
    const decomposed = 'Ngu\u031bo\u031b\u0300i'; // "Người" written with combining marks
    expect(normalizeVi(decomposed)).toBe('nguoi');
  });

  it('collapses spaces and trims', () => {
    expect(normalizeVi('  Chúng   Ta  ')).toBe('chung ta');
  });

  it('handles empty text', () => {
    expect(normalizeVi('')).toBe('');
  });
});
