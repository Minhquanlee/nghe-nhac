const KB = 1024;
const MB = 1024 * KB;
const GB = 1024 * MB;

/** A file size in words, e.g. "245 MB" or "1,3 GB". */
export function formatBytes(bytes: number): string {
  if (bytes >= GB) {
    return `${(bytes / GB).toFixed(1).replace('.0', '').replace('.', ',')} GB`;
  }
  if (bytes >= MB) {
    return `${Math.round(bytes / MB)} MB`;
  }
  return `${Math.ceil(bytes / KB)} KB`;
}
