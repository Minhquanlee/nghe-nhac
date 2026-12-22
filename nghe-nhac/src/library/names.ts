const DEFAULT_TITLE = 'Bài hát không tên';

/** Song title from a file name: no extension, underscores as spaces, extra spaces removed. */
export function titleFromFileName(fileName: string): string {
  const withoutExtension = fileName.trim().replace(/\.[a-z0-9]{1,5}$/i, '');
  const title = withoutExtension.replace(/_+/g, ' ').replace(/\s+/g, ' ').trim();
  return title || DEFAULT_TITLE;
}

/** File extension to save an embedded cover picture with. */
export function coverExtension(mime: string): 'png' | 'jpg' {
  return mime.toLowerCase().includes('png') ? 'png' : 'jpg';
}
