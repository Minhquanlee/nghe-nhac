import { describeSync, type SyncFacts } from './syncStatus';

const idle: SyncFacts = {
  isRunning: false,
  progress: null,
  result: { waiting: 0, rejected: [] },
  error: null,
  wifiOnly: true,
  isOnline: true,
  isWifi: true,
};
const describe_ = (facts: Partial<SyncFacts>) => describeSync({ ...idle, ...facts });

describe('describeSync', () => {
  it('says that everything is safe', () => {
    expect(describe_({})).toMatchObject({ tone: 'done', label: 'Tài khoản' });
    expect(describe_({}).text).toContain('đã được lưu');
  });

  it('counts the songs still to send', () => {
    const progress = { title: 'Lạc Trôi', remaining: 9, fraction: 0.2 };
    const status = describe_({ isRunning: true, progress });
    expect(status).toMatchObject({ tone: 'busy', label: 'Còn 9 bài' });
    expect(status.text).toContain('Lạc Trôi');
  });

  it('keeps the button quiet during a short check', () => {
    expect(describe_({ isRunning: true })).toMatchObject({ tone: 'busy', label: 'Tài khoản' });
  });

  it('does not claim to check without a connection', () => {
    const status = describe_({ isRunning: true, isOnline: false });
    expect(status.tone).toBe('waiting');
    expect(status.text).toContain('không có mạng');
  });

  it('tells what songs are waiting for', () => {
    const result = { waiting: 3, rejected: [] };
    const noWifi = describe_({ result, isWifi: false });
    expect(noWifi).toMatchObject({ tone: 'waiting', label: 'Chờ Wi-Fi' });
    expect(noWifi.text).toContain('VPN');
    expect(describe_({ result, isWifi: false, isOnline: false }).label).toBe('Chờ mạng');
    expect(describe_({ result, isWifi: false, wifiOnly: false }).label).toBe('Còn 3 bài');
  });

  it('explains problems, but not a missing connection as one', () => {
    expect(describe_({ error: 'Kho nhạc đang tạm dừng.' })).toMatchObject({
      tone: 'problem',
      text: 'Kho nhạc đang tạm dừng.',
    });
    expect(describe_({ error: 'Không kết nối được', isOnline: false }).tone).toBe('waiting');
    const rejected = [{ title: 'Bài dài', reason: 'too-big' as const }];
    expect(describe_({ result: { waiting: 0, rejected } })).toMatchObject({ tone: 'problem' });
  });

  it('has something to say before the first sync', () => {
    expect(describe_({ result: null }).tone).toBe('waiting');
  });
});
