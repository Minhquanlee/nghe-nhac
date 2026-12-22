import { formatImportSummary } from './importSummary';

describe('formatImportSummary', () => {
  it('reports added songs', () => {
    expect(formatImportSummary({ imported: 3, duplicates: 0, failed: [], albums: [] })).toBe('Đã thêm 3 bài.');
  });

  it('reports skipped duplicates', () => {
    expect(formatImportSummary({ imported: 2, duplicates: 1, failed: [], albums: [] })).toBe(
      'Đã thêm 2 bài. Bỏ qua 1 bài đã có.',
    );
    expect(formatImportSummary({ imported: 0, duplicates: 3, failed: [], albums: [] })).toBe(
      'Không có bài mới. Bỏ qua 3 bài đã có.',
    );
  });

  it('says which albums got songs', () => {
    const counts = { imported: 4, duplicates: 0, failed: [] };
    expect(formatImportSummary({ ...counts, albums: ['Hoàng'] })).toBe(
      'Đã thêm 4 bài. Bài cùng album đã được xếp vào album “Hoàng”.',
    );
    expect(formatImportSummary({ ...counts, albums: ['Hoàng', 'Ai Cũng Phải Bắt Đầu'] })).toBe(
      'Đã thêm 4 bài. Bài cùng album đã được xếp vào 2 album.',
    );
  });

  it('lists files that could not be added', () => {
    expect(
      formatImportSummary({
        imported: 1,
        duplicates: 0,
        failed: [
          { name: 'a.mp3', reason: 'File hỏng' },
          { name: 'b.mp3', reason: 'Hết dung lượng' },
        ],
        albums: [],
      }),
    ).toBe('Đã thêm 1 bài. Lỗi 2 bài:\n• a.mp3: File hỏng\n• b.mp3: Hết dung lượng');
  });
});
