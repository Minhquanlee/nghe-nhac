// What is checked before an email and a password are sent.

export const MIN_PASSWORD_LENGTH = 8;

/** Says what is wrong with an email address, or null. */
export function findEmailMistake(email: string): string | null {
  return /^\S+@\S+\.\S+$/.test(email)
    ? null
    : 'Hãy nhập đúng địa chỉ email, ví dụ ten@gmail.com.';
}

/** Says what is wrong with a new password, or null. */
export function findPasswordMistake(password: string): string | null {
  if (!password) {
    return 'Hãy nhập mật khẩu.';
  }
  return password.length < MIN_PASSWORD_LENGTH
    ? `Mật khẩu cần ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`
    : null;
}
