import { coverExtension, titleFromFileName } from './names';

describe('titleFromFileName', () => {
  it('drops the file extension', () => {
    expect(titleFromFileName('Bài Hát Thử.mp3')).toBe('Bài Hát Thử');
    expect(titleFromFileName('track.MP3')).toBe('track');
  });

  it('keeps dots inside the name and trims spaces', () => {
    expect(titleFromFileName('  Vol. 2 - Mở đầu.mp3 ')).toBe('Vol. 2 - Mở đầu');
  });

  it('turns underscores into spaces', () => {
    expect(titleFromFileName('Bai_Hat__Thu.mp3')).toBe('Bai Hat Thu');
  });

  it('falls back to a default title for empty names', () => {
    expect(titleFromFileName('.mp3')).toBe('Bài hát không tên');
    expect(titleFromFileName('')).toBe('Bài hát không tên');
  });
});

describe('coverExtension', () => {
  it('maps picture MIME types to file extensions', () => {
    expect(coverExtension('image/png')).toBe('png');
    expect(coverExtension('PNG')).toBe('png');
    expect(coverExtension('image/jpeg')).toBe('jpg');
    expect(coverExtension('image/jpg')).toBe('jpg');
    expect(coverExtension('')).toBe('jpg');
  });
});
