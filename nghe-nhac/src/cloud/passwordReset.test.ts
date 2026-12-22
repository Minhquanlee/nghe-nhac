import { enterAccount } from './account';
import {
  cancelPasswordReset,
  checkPasswordCode,
  sendPasswordCode,
  setNewPassword,
} from './passwordReset';

const mockUser = { id: 'u1', email: 'toi@x.vn' };
const mockFine = { data: { user: mockUser }, error: null };
const mockAuth = {
  resetPasswordForEmail: jest.fn(),
  verifyOtp: jest.fn(),
  updateUser: jest.fn(),
  signOut: jest.fn(async (_options: object) => ({ error: null })),
};

jest.mock('./client', () => ({ requireSupabase: () => ({ auth: mockAuth }) }));
jest.mock('./account', () => ({ enterAccount: jest.fn(async () => 'signedIn') }));

beforeEach(async () => {
  await cancelPasswordReset();
  jest.clearAllMocks();
  mockAuth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
  mockAuth.verifyOtp.mockResolvedValue(mockFine);
  mockAuth.updateUser.mockResolvedValue(mockFine);
});

it('signs in with a new password after the right code', async () => {
  await sendPasswordCode('toi@x.vn');
  expect(mockAuth.resetPasswordForEmail).toHaveBeenCalledWith('toi@x.vn');
  await checkPasswordCode('toi@x.vn', '123456');
  expect(mockAuth.verifyOtp).toHaveBeenCalledWith({
    email: 'toi@x.vn',
    token: '123456',
    type: 'recovery',
  });
  expect(enterAccount).not.toHaveBeenCalled(); // not before there is a new password
  expect(await setNewPassword('mat-khau-moi')).toBe('signedIn');
  expect(mockAuth.updateUser).toHaveBeenCalledWith({ password: 'mat-khau-moi' });
  expect(enterAccount).toHaveBeenCalledWith(mockUser);
  await cancelPasswordReset(); // the form closes
  expect(mockAuth.signOut).not.toHaveBeenCalled();
});

it('explains a wrong code and asks for it again', async () => {
  mockAuth.verifyOtp.mockResolvedValueOnce({ data: { user: null }, error: { code: 'otp_expired' } });
  await expect(checkPasswordCode('toi@x.vn', '000000')).rejects.toThrow('Mã không đúng');
  await expect(setNewPassword('mat-khau-moi')).rejects.toThrow('Mã không đúng');
  expect(mockAuth.updateUser).not.toHaveBeenCalled();
});

it('lets the user try another password with the same code', async () => {
  await checkPasswordCode('toi@x.vn', '123456');
  mockAuth.updateUser.mockResolvedValueOnce({ data: {}, error: { code: 'weak_password' } });
  await expect(setNewPassword('12345678')).rejects.toThrow('quá dễ đoán');
  expect(await setNewPassword('mat-khau-moi')).toBe('signedIn');
});

it('takes the old password too', async () => {
  await checkPasswordCode('toi@x.vn', '123456');
  mockAuth.updateUser.mockResolvedValueOnce({ data: {}, error: { code: 'same_password' } });
  expect(await setNewPassword('mat-khau-cu')).toBe('signedIn');
});

it('signs nobody in who leaves without a new password', async () => {
  await checkPasswordCode('toi@x.vn', '123456');
  await cancelPasswordReset();
  expect(mockAuth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  await expect(setNewPassword('mat-khau-moi')).rejects.toThrow('Mã không đúng');
});

it('tells when the mail cannot be sent', async () => {
  const error = { code: 'email_address_not_authorized', status: 400 };
  mockAuth.resetPasswordForEmail.mockResolvedValueOnce({ data: null, error });
  await expect(sendPasswordCode('toi@x.vn')).rejects.toThrow('chưa gửi được thư');
});
