import type { SQLiteDatabase } from 'expo-sqlite';

import { createMemoryDatabase } from '@/db/__fixtures__/memoryDatabase';
import { migrate } from '@/db/migrate';
import { pickSquarePicture } from '@/library/covers';
import { deleteLibraryFile } from '@/library/files';
import { makeAccount } from '@/stores/__fixtures__/makeAccount';
import { restoreAccount, setAccount, useAccountStore } from '@/stores/accountStore';

import { chooseAvatar, refreshProfile, removeAvatar, saveProfile } from './myProfile';
import { EMPTY_PROFILE } from './profile';

let mockDatabase: SQLiteDatabase;
const mockFiles = new Set<string>();
/** The account's own data online. */
let mockOnline: Record<string, unknown> = {};
let mockIsOffline = false;
let mockPictureNumber = 0;
const mockOfflineError = { name: 'AuthRetryableFetchError', status: 0, message: 'Network request failed' };
const mockUser = () => ({ id: 'u1', user_metadata: { ...mockOnline } });
const mockAuth = {
  updateUser: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
    if (mockIsOffline) {
      return { data: { user: null }, error: mockOfflineError };
    }
    Object.assign(mockOnline, data);
    return { data: { user: mockUser() }, error: null };
  }),
  getUser: jest.fn(async () =>
    mockIsOffline
      ? { data: { user: null }, error: mockOfflineError }
      : { data: { user: mockUser() }, error: null },
  ),
};
const mockCloud = {
  uploadFile: jest.fn(async (_path: string) => undefined),
  downloadFile: jest.fn(async (path: string) => void mockFiles.add(path)),
  removeFiles: jest.fn(async (_paths: string[]) => undefined),
};

jest.mock('expo-crypto', () => ({ randomUUID: () => `${++mockPictureNumber}` }));
jest.mock('@/db/database', () => ({ getDatabase: async () => mockDatabase }));
jest.mock('@/library/covers', () => ({
  pickSquarePicture: jest.fn(async (path: string) => Boolean(mockFiles.add(path))),
}));
jest.mock('@/library/files', () => ({
  deleteLibraryFile: jest.fn((path: string) => mockFiles.delete(path)),
  libraryFileExists: (path: string) => mockFiles.has(path),
}));
jest.mock('./client', () => ({ requireSupabase: () => ({ auth: mockAuth }) }));
jest.mock('./currentCloud', () => ({ openCloud: () => mockCloud }));

const account = () => useAccountStore.getState().account;
const FIRST = 'covers/avatar-1.jpg';
const SECOND = 'covers/avatar-2.jpg';

beforeEach(async () => {
  jest.clearAllMocks();
  mockFiles.clear();
  mockOnline = {};
  mockIsOffline = false;
  mockPictureNumber = 0;
  mockDatabase = createMemoryDatabase();
  await migrate(mockDatabase);
  useAccountStore.setState({ account: null, notice: null });
  await setAccount(makeAccount());
});

it('saves the name online and remembers it on this phone', async () => {
  mockOnline = { birthday: '2004-02-01' };
  await saveProfile({ name: 'Quân', phone: '0912345678' });
  expect(mockOnline).toEqual({ display_name: 'Quân', contact_phone: '0912345678', birthday: null });
  const expected = { ...EMPTY_PROFILE, name: 'Quân', phone: '0912345678' };
  expect(account()?.profile).toEqual(expected);

  useAccountStore.setState({ account: null }); // the app starts again
  await restoreAccount();
  expect(account()?.profile).toEqual(expected);
});

it('changes nothing without a connection, and says so', async () => {
  mockIsOffline = true;
  await expect(saveProfile({ name: 'Quân' })).rejects.toThrow('kiểm tra mạng');
  await expect(chooseAvatar()).rejects.toThrow('kiểm tra mạng');
  expect(account()).toEqual(makeAccount());
  expect(mockFiles.size).toBe(0); // the picture that was not sent does not stay behind
});

it('sends a picture before the profile names it, and removes the old one last', async () => {
  expect(await chooseAvatar()).toBe(true);
  expect(account()).toMatchObject({ avatarPath: FIRST, profile: { avatarPath: FIRST } });
  expect(mockCloud.removeFiles).not.toHaveBeenCalled();

  mockCloud.uploadFile.mockImplementationOnce(async () => {
    expect(mockOnline.avatar_path).toBe(FIRST);
    return undefined;
  });
  mockCloud.removeFiles.mockImplementationOnce(async () => {
    expect(mockOnline.avatar_path).toBe(SECOND);
    throw new Error('no connection'); // does not matter
  });
  await chooseAvatar();
  expect(mockCloud.removeFiles).toHaveBeenCalledWith([FIRST]);
  expect([...mockFiles]).toEqual([SECOND]);
  expect(account()?.avatarPath).toBe(SECOND);
});

it('does nothing when no picture was chosen', async () => {
  jest.mocked(pickSquarePicture).mockResolvedValueOnce(false);
  expect(await chooseAvatar()).toBe(false);
  expect(mockCloud.uploadFile).not.toHaveBeenCalled();
});

it('takes the picture away, here and online', async () => {
  await chooseAvatar();
  await removeAvatar();
  expect(mockOnline.avatar_path).toBeNull();
  expect(account()).toEqual(makeAccount());
  expect(mockFiles.size).toBe(0);
  expect(mockCloud.removeFiles).toHaveBeenCalledWith([FIRST]);
});

it('takes over a name and a picture from another phone', async () => {
  await chooseAvatar();
  mockOnline = { display_name: 'Tên mới', avatar_path: 'covers/avatar-x.jpg' };
  await refreshProfile();
  expect(account()).toMatchObject({
    profile: { name: 'Tên mới', avatarPath: 'covers/avatar-x.jpg' },
    avatarPath: 'covers/avatar-x.jpg',
  });
  expect([...mockFiles]).toEqual(['covers/avatar-x.jpg']);

  mockCloud.downloadFile.mockClear();
  await refreshProfile(); // nothing new
  expect(mockCloud.downloadFile).not.toHaveBeenCalled();
});

it('shows the old picture until the new one is here', async () => {
  await chooseAvatar();
  mockOnline.avatar_path = 'covers/avatar-x.jpg';
  mockCloud.downloadFile.mockRejectedValueOnce(new Error('no connection'));
  await expect(refreshProfile()).rejects.toThrow();
  expect(account()?.avatarPath).toBe(FIRST);
  await refreshProfile();
  expect(account()?.avatarPath).toBe('covers/avatar-x.jpg');
});

it('does not bring an account back that signed out in the meantime', async () => {
  mockOnline.avatar_path = 'covers/avatar-x.jpg';
  mockCloud.downloadFile.mockImplementationOnce(async (path) => {
    mockFiles.add(path);
    await setAccount(null);
  });
  await refreshProfile();
  expect(account()).toBeNull();
  expect(mockFiles.size).toBe(0);

  mockAuth.getUser.mockResolvedValueOnce({ data: { user: { ...mockUser(), id: 'u2' } }, error: null });
  await setAccount(makeAccount());
  await refreshProfile(); // an answer about somebody else
  expect(account()).toEqual(makeAccount());
});

it('keeps its profile without a connection', async () => {
  await saveProfile({ name: 'Quân' });
  mockIsOffline = true;
  await refreshProfile();
  expect(account()?.profile.name).toBe('Quân');
});

it('leaves no picture behind on this phone after signing out', async () => {
  await chooseAvatar();
  await setAccount(null);
  expect(deleteLibraryFile).toHaveBeenCalledWith(FIRST);
  expect(mockFiles.size).toBe(0);
});
