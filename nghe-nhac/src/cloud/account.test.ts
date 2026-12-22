import type { SQLiteDatabase } from 'expo-sqlite';

import { makeAlbum } from '@/db/__fixtures__/makeAlbum';
import { createMemoryDatabase } from '@/db/__fixtures__/memoryDatabase';
import { makeSong } from '@/db/__fixtures__/makeSong';
import { getAllAlbums, saveAlbum } from '@/db/albumsRepo';
import { addDeletion, getDeletions } from '@/db/deletionsRepo';
import { migrate } from '@/db/migrate';
import { setSetting } from '@/db/settingsRepo';
import { insertSong } from '@/db/songsRepo';
import { deleteLibraryFile } from '@/library/files';
import { stopIfStreaming } from '@/player/engine';
import { makeAccount } from '@/stores/__fixtures__/makeAccount';
import { useAccountStore } from '@/stores/accountStore';
import { useLibraryStore } from '@/stores/libraryStore';

import {
  cancelSignIn,
  moveSongsToNewAccount,
  signIn,
  signOut,
  signUp,
  startAccount,
} from './account';
import { requestSync, stopSync } from './syncRunner';

let mockDatabase: SQLiteDatabase;
let mockTellApp: (event: string) => void = () => {};
const mockAuth = {
  signInWithPassword: jest.fn(),
  signUp: jest.fn(),
  signOut: jest.fn(async (_options: object) => ({ error: null })),
  onAuthStateChange: jest.fn((listener: (event: string) => void) => {
    mockTellApp = listener;
  }),
};

jest.mock('expo-crypto', () => ({}));
jest.mock('@/db/database', () => ({ getDatabase: async () => mockDatabase }));
jest.mock('@/library/files', () => ({
  deleteLibraryFile: jest.fn(),
  libraryFileExists: () => false,
}));
jest.mock('@/library/importer', () => ({}));
jest.mock('@/player/engine', () => ({ stopIfStreaming: jest.fn() }));
jest.mock('./client', () => ({
  getSupabase: () => ({ auth: mockAuth }),
  requireSupabase: () => ({ auth: mockAuth }),
}));
jest.mock('./currentCloud', () => ({ streamUrls: { clear: jest.fn() } }));
jest.mock('./syncRunner', () => ({ requestSync: jest.fn(), stopSync: jest.fn(async () => undefined) }));

const MINE = makeAccount();
const OTHER = makeAccount({ id: 'u2', email: 'khac@x.vn' });
const answerFor = (user: object) => ({ data: { user, session: {} }, error: null });
const account = () => useAccountStore.getState();
const songIds = () => useLibraryStore.getState().songs.map((song) => song.id).sort();

beforeEach(async () => {
  jest.clearAllMocks();
  mockDatabase = createMemoryDatabase();
  await migrate(mockDatabase);
  await insertSong(mockDatabase, makeSong('here', { inCloud: true }));
  await insertSong(
    mockDatabase,
    makeSong('online', { inCloud: true, isDownloaded: false, coverPath: 'covers/online.jpg' }),
  );
  await useLibraryStore.getState().load();
  useAccountStore.setState({ account: null, notice: null });
  mockAuth.signInWithPassword.mockResolvedValue(answerFor(MINE));
});

it('signs up, remembers the account and sends the songs of this phone', async () => {
  mockAuth.signUp.mockResolvedValue(
    answerFor({ ...MINE, user_metadata: { display_name: 'Lê Minh Quân' } }),
  );
  expect(await signUp('toi@x.vn', 'mat-khau', 'Lê Minh Quân')).toBe('signedIn');
  expect(mockAuth.signUp).toHaveBeenCalledWith({
    email: 'toi@x.vn',
    password: 'mat-khau',
    options: { data: { display_name: 'Lê Minh Quân' } },
  });
  const withName = makeAccount({ profile: { ...MINE.profile, name: 'Lê Minh Quân' } });
  expect(account().account).toEqual(withName);
  expect(requestSync).toHaveBeenCalled();

  useAccountStore.setState({ account: null }); // the app starts again
  await startAccount();
  expect(account().account).toEqual(withName);
});

it('knows an account that was saved before there were profiles', async () => {
  await setSetting(mockDatabase, 'account', JSON.stringify({ id: 'u1', email: 'toi@x.vn' }));
  await startAccount();
  expect(account().account).toEqual(MINE);
});

it('explains why signing up or in did not work', async () => {
  mockAuth.signUp.mockResolvedValue({ data: { user: { identities: [{}] }, session: null }, error: null });
  expect(await signUp('toi@x.vn', 'mat-khau', 'Quân')).toBe('confirmEmail');
  mockAuth.signUp.mockResolvedValue({ data: { user: { identities: [] }, session: null }, error: null });
  await expect(signUp('toi@x.vn', 'mat-khau', 'Quân')).rejects.toThrow('đã có tài khoản');
  mockAuth.signInWithPassword.mockResolvedValue({ data: {}, error: { code: 'invalid_credentials' } });
  await expect(signIn('toi@x.vn', 'sai')).rejects.toThrow('Sai email hoặc mật khẩu');
  expect(account().account).toBeNull();
});

it('keeps downloaded songs after signing out and takes the online ones off the list', async () => {
  await signIn('toi@x.vn', 'mat-khau');
  await signOut();
  expect(account()).toEqual({ account: null, notice: null });
  expect(stopSync).toHaveBeenCalled();
  expect(stopIfStreaming).toHaveBeenCalled();
  expect(songIds()).toEqual(['here']);
  expect(jest.mocked(deleteLibraryFile).mock.calls).toEqual([['covers/online.jpg']]);
  expect(mockAuth.signOut).toHaveBeenCalledWith({ scope: 'local' }); // other phones stay signed in

  await startAccount();
  expect(account().account).toBeNull();
  expect(await signIn('toi@x.vn', 'mat-khau')).toBe('signedIn'); // the same account: no question
});

it('asks before songs of one account go to another one', async () => {
  await signIn('toi@x.vn', 'mat-khau');
  await signOut();
  mockAuth.signInWithPassword.mockResolvedValue(answerFor(OTHER));
  jest.mocked(requestSync).mockClear();

  expect(await signIn('khac@x.vn', 'mat-khau')).toBe('otherOwner');
  expect(account().account).toBeNull();
  await cancelSignIn();
  expect(requestSync).not.toHaveBeenCalled();
  expect(songIds()).toEqual(['here']);

  await signIn('khac@x.vn', 'mat-khau');
  await moveSongsToNewAccount();
  expect(account().account).toEqual(OTHER);
  expect(useLibraryStore.getState().songs).toMatchObject([
    { id: 'here', isDownloaded: true, inCloud: false }, // will be sent to the new account
  ]);
  expect(requestSync).toHaveBeenCalled();
});

it('takes only albums of songs on this phone along to another account', async () => {
  await signIn('toi@x.vn', 'mat-khau');
  await saveAlbum(mockDatabase, makeAlbum('both', { songIds: ['online', 'here'], createdAt: 200 }));
  await saveAlbum(mockDatabase, makeAlbum('gone', { songIds: ['online'], coverPath: 'covers/x.jpg' }));
  await addDeletion(mockDatabase, 'deleted');
  await signOut();
  // Back in the same account, everything would be there again.
  expect((await getAllAlbums(mockDatabase)).map(({ songIds }) => songIds)).toEqual([
    ['online', 'here'],
    ['online'],
  ]);
  expect(await getDeletions(mockDatabase)).toHaveLength(1);

  mockAuth.signInWithPassword.mockResolvedValue(answerFor(OTHER));
  await signIn('khac@x.vn', 'mat-khau');
  await moveSongsToNewAccount();
  expect(await getAllAlbums(mockDatabase)).toMatchObject([{ id: 'both', songIds: ['here'] }]);
  expect(await getDeletions(mockDatabase)).toEqual([]);
  expect(deleteLibraryFile).toHaveBeenCalledWith('covers/x.jpg');
});

it('does not ask on a phone without songs', async () => {
  await signIn('toi@x.vn', 'mat-khau');
  await mockDatabase.runAsync('DELETE FROM songs');
  await saveAlbum(mockDatabase, makeAlbum('old', { songIds: ['online'] }));
  await useLibraryStore.getState().load();
  mockAuth.signInWithPassword.mockResolvedValue(answerFor(OTHER));
  expect(await signIn('khac@x.vn', 'mat-khau')).toBe('signedIn');
  expect(await getAllAlbums(mockDatabase)).toEqual([]); // that was the other account's
});

it('keeps the songs and tells why when the session was ended elsewhere', async () => {
  await startAccount();
  await signIn('toi@x.vn', 'mat-khau');
  mockTellApp('SIGNED_OUT');
  expect(account().account).toBeNull();
  expect(account().notice).toContain('đăng nhập lại');
  expect(songIds()).toEqual(['here', 'online']);
});
