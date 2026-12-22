// Turns the errors of Supabase into short explanations in Vietnamese.

/** What the app can do about it: wait for the network, ask to sign in again, or only tell. */
export type CloudErrorKind = 'offline' | 'signedOut' | 'other';

export class CloudError extends Error {
  readonly kind: CloudErrorKind;

  constructor(kind: CloudErrorKind, message: string) {
    super(message);
    this.name = 'CloudError';
    this.kind = kind;
  }
}

const OFFLINE =
  'Không kết nối được kho nhạc. Hãy kiểm tra mạng. Nếu mạng vẫn tốt, kho có thể đang tạm dừng: mở supabase.com/dashboard để bật lại.';
const SIGNED_OUT = 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.';
const NOT_SET_UP =
  'Kho nhạc chưa có đủ bảng dữ liệu. Hãy chạy file schema.sql trong Supabase (mục SQL Editor).';
const MAIL_NOT_SET_UP =
  'Kho nhạc chưa gửi được thư tới email này. Chủ kho cần cài phần gửi thư trong Supabase, xem mục "Gửi mã quên mật khẩu" trong hướng dẫn.';

/** By error code, from the Supabase docs. */
const BY_CODE: Record<string, string> = {
  invalid_credentials: 'Sai email hoặc mật khẩu.',
  user_already_exists: 'Email này đã có tài khoản. Hãy chọn Đăng nhập.',
  email_exists: 'Email này đã có tài khoản. Hãy chọn Đăng nhập.',
  weak_password: 'Mật khẩu quá dễ đoán. Hãy dùng mật khẩu dài hơn.',
  email_address_invalid: 'Email không đúng. Hãy kiểm tra lại.',
  validation_failed: 'Email không đúng. Hãy kiểm tra lại.',
  email_not_confirmed:
    'Email chưa được xác nhận. Hãy mở thư xác nhận trong hộp thư rồi đăng nhập lại.',
  email_address_not_authorized: MAIL_NOT_SET_UP,
  over_email_send_rate_limit: 'Đã gửi quá nhiều thư. Hãy đợi một lúc rồi thử lại.',
  otp_expired: 'Mã không đúng hoặc đã hết hạn. Hãy xem lại thư mới nhất, hoặc gửi lại mã.',
  over_request_rate_limit: 'Bạn thử quá nhiều lần. Đợi vài phút rồi thử lại.',
  signup_disabled: 'Kho nhạc đang tắt đăng ký tài khoản mới. Bật lại trong Supabase nếu cần.',
  email_provider_disabled:
    'Kho nhạc đang tắt đăng nhập bằng email. Bật lại trong Supabase, mục Authentication.',
  PGRST205: NOT_SET_UP, // table not found
  '42P01': NOT_SET_UP,
};

const BY_STATUS: Record<number, string> = {
  402: 'Kho nhạc đã dùng hết phần miễn phí của tháng này. Bài đã tải về máy vẫn nghe được.',
  413: 'File quá lớn. Mỗi bài tối đa 50 MB.',
  540: 'Kho nhạc đang tạm dừng vì lâu không dùng. Mở supabase.com/dashboard để bật lại.',
};

/** Codes of a request made without a valid session. */
const SIGNED_OUT_CODES = new Set(['42501', 'PGRST301', 'PGRST303', 'session_not_found']);
/** Storage answers these when the bucket or its rules from schema.sql are missing. */
const MISSING_SETUP = /bucket not found|row-level security/i;
/** The mail server that was entered in Supabase refuses. */
const MAIL_REFUSED = /error sending .*(email|mail)/i;
const NETWORK_FAILURE = /network request failed|abort|offline|timed out|connection|could not be found/i;

interface ErrorDetails {
  name?: string;
  status?: number;
  code?: string;
  message?: string;
}

/** Explains an error from Supabase. An error that was explained before is returned as it is. */
export function cloudError(error: unknown): CloudError {
  if (error instanceof CloudError) {
    return error;
  }
  const { name = '', status, code = '', message = '' } = (error ?? {}) as ErrorDetails;
  const known = BY_CODE[code] ?? BY_STATUS[status ?? -1];
  if (known) {
    return new CloudError('other', known);
  }
  if (MISSING_SETUP.test(message)) {
    return new CloudError('other', NOT_SET_UP);
  }
  if (MAIL_REFUSED.test(message)) {
    return new CloudError('other', MAIL_NOT_SET_UP);
  }
  const sessionRefused = SIGNED_OUT_CODES.has(code) || /\bjwt\b/i.test(message);
  if (status === 401 || sessionRefused || name === 'AuthSessionMissingError') {
    return new CloudError('signedOut', SIGNED_OUT);
  }
  if (status === 0 || name === 'StorageUnknownError' || NETWORK_FAILURE.test(message)) {
    return new CloudError('offline', OFFLINE);
  }
  const details = [status, message].filter(Boolean).join(' ') || 'không rõ lý do';
  return new CloudError('other', `Kho nhạc báo lỗi: ${details}`);
}
