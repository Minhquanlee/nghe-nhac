/** Formats a duration in seconds as m:ss, or h:mm:ss once it reaches an hour. */
export function formatTime(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) && totalSeconds > 0 ? Math.floor(totalSeconds) : 0;
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = String(safe % 60).padStart(2, '0');

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`;
  }
  return `${minutes}:${seconds}`;
}

/** Time of day as HH:mm. */
export function formatClock(time: number): string {
  const date = new Date(time);
  const twoDigits = (value: number) => String(value).padStart(2, '0');
  return `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
}

/** Total length of a list in words, e.g. "23 phút" or "1 giờ 5 phút". */
export function formatTotalDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    return '0 phút';
  }
  const totalMinutes = Math.max(1, Math.round(totalSeconds / 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) {
    return `${minutes} phút`;
  }
  return minutes === 0 ? `${hours} giờ` : `${hours} giờ ${minutes} phút`;
}

/** Number and total length of a list of songs, e.g. "12 bài · 48 phút". */
export function describeSongs(songs: readonly { durationSec: number | null }[]): string {
  const total = songs.reduce((sum, { durationSec }) => sum + (durationSec ?? 0), 0);
  return total > 0 ? `${songs.length} bài · ${formatTotalDuration(total)}` : `${songs.length} bài`;
}
