import { cloudError } from './messages';

describe('cloudError', () => {
  it.each([
    [{ code: 'invalid_credentials', status: 400 }, 'Sai email hoặc mật khẩu.'],
    [{ code: 'user_already_exists', status: 422 }, 'Email này đã có tài khoản.'],
    [{ code: 'email_not_confirmed', status: 400 }, 'chưa được xác nhận'],
    [{ code: 'email_address_not_authorized', status: 400 }, 'chưa gửi được thư'],
    [{ code: 'unexpected_failure', status: 500, message: 'Error sending recovery email' }, 'chưa gửi được thư'],
    [{ code: 'over_email_send_rate_limit', status: 429 }, 'đợi một lúc'],
    [{ code: 'otp_expired', status: 403, message: 'Token has expired or is invalid' }, 'Mã không đúng'],
    [{ code: 'signup_disabled', status: 422 }, 'tắt đăng ký'],
    [{ code: 'over_request_rate_limit', status: 429 }, 'Đợi vài phút'],
    [{ code: 'weak_password', status: 422 }, 'Mật khẩu'],
  ])('explains sign-in problem %j', (error, text) => {
    const result = cloudError(error);
    expect(result.kind).toBe('other');
    expect(result.message).toContain(text);
  });

  it('recognises a missing connection', () => {
    for (const error of [
      { name: 'AuthRetryableFetchError', message: 'Network request failed', status: 0 },
      { message: 'TypeError: Network request failed', code: '', details: '' },
      { message: 'AbortError: Aborted', code: '' },
      new Error('The Internet connection appears to be offline.'),
    ]) {
      expect(cloudError(error).kind).toBe('offline');
    }
  });

  it('recognises a session that no longer works', () => {
    for (const error of [
      { code: '42501', message: 'permission denied for table songs' },
      { code: 'PGRST303', message: 'JWT expired' },
      { status: 401, message: 'nope' },
      { name: 'AuthSessionMissingError', status: 400, message: 'Auth session missing!' },
      { status: 403, message: 'jwt expired' },
    ]) {
      expect(cloudError(error).kind).toBe('signedOut');
    }
  });

  it('recognises a library that is paused, over its limit or not set up', () => {
    expect(cloudError({ status: 540, message: '' }).message).toContain('tạm dừng');
    expect(cloudError({ status: 402, message: 'exceeded_egress_quota' }).message).toContain('miễn phí');
    expect(cloudError({ status: 404, code: 'PGRST205', message: 'x' }).message).toContain('schema.sql');
    for (const message of ['Bucket not found', 'new row violates row-level security policy']) {
      expect(cloudError({ status: 400, message }).message).toContain('schema.sql');
    }
  });

  it('keeps the original text of anything unexpected', () => {
    expect(cloudError({ status: 500, message: 'boom' }).message).toContain('boom');
    expect(cloudError(undefined).message).not.toBe('');
  });

  it('leaves an error that was explained before as it is', () => {
    const first = cloudError({ status: 540 });
    expect(cloudError(first)).toBe(first);
  });
});
