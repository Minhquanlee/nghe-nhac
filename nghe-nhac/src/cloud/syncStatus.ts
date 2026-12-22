import type { SyncProgress, SyncResult } from './sync';

/** What the state of the sync depends on. */
export interface SyncFacts {
  isRunning: boolean;
  progress: SyncProgress | null;
  result: SyncResult | null;
  error: string | null;
  wifiOnly: boolean;
  isOnline: boolean;
  isWifi: boolean;
}

export interface SyncStatus {
  tone: 'done' | 'busy' | 'waiting' | 'problem';
  /** A few words for the song list, or null when all is well there. */
  note: string | null;
  /** The whole story for the account screen. */
  text: string;
}

/** Puts the state of the online library into words. */
export function describeSync(facts: SyncFacts): SyncStatus {
  const { progress, result, error } = facts;
  if (progress) {
    const { title, remaining } = progress;
    return {
      tone: 'busy',
      note: `đang gửi, còn ${remaining} bài`,
      text: `Đang gửi “${title}” lên kho online. Còn ${remaining} bài, hãy giữ app mở.`,
    };
  }
  if (facts.isRunning && facts.isOnline) {
    return { tone: 'busy', note: null, text: 'Đang kiểm tra kho online…' };
  }
  if (result && result.waiting > 0) {
    return { tone: 'waiting', ...describeWaiting(result.waiting, facts) };
  }
  if (!facts.isOnline) {
    return {
      tone: 'waiting',
      note: null,
      text: 'Đang không có mạng. Có mạng lại là app tự đồng bộ.',
    };
  }
  if (error) {
    return { tone: 'problem', note: null, text: error };
  }
  if (!result) {
    return { tone: 'waiting', note: null, text: 'Chưa đồng bộ với kho online.' };
  }
  if (result.rejected.length > 0) {
    return {
      tone: 'problem',
      note: null,
      text: `${result.rejected.length} bài chưa gửi lên kho online được. Các bài này vẫn ở trong máy.`,
    };
  }
  return {
    tone: 'done',
    note: null,
    text: 'Nhạc, album, bài yêu thích và lời đã được lưu trên kho online.',
  };
}

function describeWaiting(count: number, facts: SyncFacts): Pick<SyncStatus, 'note' | 'text'> {
  if (!facts.isOnline) {
    return { note: `${count} bài chờ mạng`, text: `Còn ${count} bài sẽ được gửi lên khi có mạng.` };
  }
  if (facts.wifiOnly && !facts.isWifi) {
    return {
      note: `${count} bài chờ Wi-Fi`,
      text:
        `Còn ${count} bài sẽ được gửi lên khi có Wi-Fi. ` +
        'Muốn gửi ngay (hoặc đang dùng VPN), hãy tắt “Chỉ gửi nhạc khi có Wi-Fi”.',
    };
  }
  return { note: `${count} bài chưa gửi`, text: `Còn ${count} bài chưa gửi lên kho online.` };
}
