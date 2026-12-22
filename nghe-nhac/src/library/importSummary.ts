export interface ImportCounts {
  imported: number;
  duplicates: number;
  failed: { name: string; reason: string }[];
  /** Names of the albums that new songs were put into. */
  albums: string[];
}

/** The message shown after an import, in Vietnamese. */
export function formatImportSummary(counts: ImportCounts): string {
  const { imported, duplicates, failed, albums } = counts;
  const parts = [imported > 0 ? `Đã thêm ${imported} bài.` : 'Không có bài mới.'];
  if (duplicates > 0) {
    parts.push(`Bỏ qua ${duplicates} bài đã có.`);
  }
  if (albums.length > 0) {
    const where = albums.length === 1 ? `album “${albums[0]}”` : `${albums.length} album`;
    parts.push(`Bài cùng album đã được xếp vào ${where}.`);
  }
  let message = parts.join(' ');
  if (failed.length > 0) {
    const lines = failed.map((item) => `• ${item.name}: ${item.reason}`);
    message += ` Lỗi ${failed.length} bài:\n${lines.join('\n')}`;
  }
  return message;
}
