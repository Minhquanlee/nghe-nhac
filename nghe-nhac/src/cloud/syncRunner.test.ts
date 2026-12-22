import { AppState } from 'react-native';

import { makeAccount } from '@/stores/__fixtures__/makeAccount';
import { useAccountStore } from '@/stores/accountStore';
import { useNetworkStore } from '@/stores/networkStore';
import { resetSyncState, useSyncStore } from '@/stores/syncStore';

import { noteChange } from './changes';
import { isSessionGone } from './client';
import { cloudError } from './messages';
import { syncLibrary, type SyncOptions, type SyncResult } from './sync';
import { checkForNews, requestSync, startSyncTriggers, stopSync } from './syncRunner';

jest.mock('expo-network', () => ({}));
jest.mock('@/db/database', () => ({ getDatabase: async () => mockDatabase }));
jest.mock('@/library/files', () => ({}));
jest.mock('@/library/deleteSong', () => ({}));
jest.mock('@/library/loadLibrary', () => ({}));
jest.mock('@/library/importer', () => ({}));
jest.mock('./client', () => ({ isSessionGone: jest.fn(async () => false) }));
jest.mock('./currentCloud', () => ({
  openCloud: jest.fn((signal: AbortSignal) => ({ signal })),
  prepareStreamUrls: jest.fn(),
}));
jest.mock('./myProfile', () => ({ refreshProfile: jest.fn(async () => undefined) }));
jest.mock('./sync', () => ({ syncLibrary: jest.fn() }));

const mockDatabase = { getAllAsync: async () => [], runAsync: async () => undefined };
const DONE: SyncResult = { waiting: 0, rejected: [] };

/** A sync under way: the test decides how it ends. */
interface Round {
  options: SyncOptions;
  signal: AbortSignal;
  finish: (result: SyncResult) => void;
  fail: (error: unknown) => void;
}
let rounds: Round[] = [];

const settle = () => jest.advanceTimersByTimeAsync(0);
const sync = () => useSyncStore.getState();

let appBecomes: (state: string) => void = () => {};

beforeAll(() => {
  jest.useFakeTimers();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
    appBecomes = listener as (state: string) => void;
    return { remove: () => {} };
  });
  jest.mocked(syncLibrary).mockImplementation(
    (options) =>
      new Promise((finish, fail) => {
        const { signal } = options.cloud as unknown as { signal: AbortSignal };
        signal.addEventListener('abort', () => fail(new Error('Aborted')));
        rounds.push({ options, signal, finish, fail });
      }),
  );
  startSyncTriggers();
});

beforeEach(async () => {
  await stopSync();
  rounds = [];
  resetSyncState();
  useSyncStore.setState({ wifiOnly: true });
  useNetworkStore.setState({ isOnline: true, isWifi: true });
  useAccountStore.setState({ account: makeAccount(), notice: null });
  await jest.advanceTimersByTimeAsync(5000);
  rounds = [];
});

it('does nothing while nobody is signed in', async () => {
  useAccountStore.setState({ account: null });
  requestSync();
  noteChange();
  await jest.advanceTimersByTimeAsync(10_000);
  expect(rounds).toHaveLength(0);
});

it('reports a sync from start to end', async () => {
  requestSync();
  await settle();
  expect(sync().isRunning).toBe(true);
  rounds[0].finish(DONE);
  await settle();
  expect(sync()).toMatchObject({ isRunning: false, result: DONE, error: null });
  expect(sync().finishedAt).not.toBeNull();
});

it('sends several changes together, and a change during a sync right after it', async () => {
  noteChange();
  await jest.advanceTimersByTimeAsync(2000);
  noteChange();
  await jest.advanceTimersByTimeAsync(3000);
  expect(rounds).toHaveLength(1);
  expect(rounds[0].options.mayUpload()).toBe(true);

  noteChange();
  await jest.advanceTimersByTimeAsync(3000);
  expect(rounds).toHaveLength(1);
  expect(rounds[0].options.mayUpload()).toBe(false); // the change goes before the other songs
  rounds[0].finish({ waiting: 4, rejected: [] });
  await settle();
  expect(rounds).toHaveLength(2);
  expect(sync()).toMatchObject({ isRunning: true, result: null });
  expect(rounds[1].options.mayUpload()).toBe(true);
});

it('stops sending songs without Wi-Fi and goes on when it is back', async () => {
  requestSync();
  await settle();
  rounds[0].options.onProgress({ title: 'Bài A', remaining: 2, fraction: 0.5 });
  useNetworkStore.setState({ isWifi: false });
  expect(rounds[0].signal.aborted).toBe(true);
  await settle();

  requestSync();
  await settle();
  expect(rounds[1].options.mayUpload()).toBe(false);
  rounds[1].finish({ waiting: 2, rejected: [] });
  await settle();
  useNetworkStore.setState({ isWifi: true });
  await jest.advanceTimersByTimeAsync(1000);
  expect(rounds).toHaveLength(3);
  expect(rounds[2].options.mayUpload()).toBe(true);
});

it('sends over mobile data when the user allows it', async () => {
  useNetworkStore.setState({ isWifi: false });
  requestSync();
  await settle();
  rounds[0].finish({ waiting: 2, rejected: [] });
  await settle();
  useSyncStore.setState({ wifiOnly: false });
  await jest.advanceTimersByTimeAsync(1000);
  expect(rounds).toHaveLength(2);
  expect(rounds[1].options.mayUpload()).toBe(true);
});

it('tries again when the connection or the user is back', async () => {
  requestSync();
  await settle();
  rounds[0].fail(cloudError({ status: 0 }));
  await settle();
  expect(sync()).toMatchObject({ isRunning: false, result: null });
  expect(sync().error).toContain('mạng');
  expect(useAccountStore.getState().account).not.toBeNull();

  useNetworkStore.setState({ isOnline: false });
  useNetworkStore.setState({ isOnline: true });
  await jest.advanceTimersByTimeAsync(1000);
  expect(rounds).toHaveLength(2);
  rounds[1].finish(DONE);
  await settle();
  expect(sync().error).toBeNull();

  appBecomes('active'); // a moment later there is nothing new yet
  await settle();
  expect(rounds).toHaveLength(2);
  await jest.advanceTimersByTimeAsync(6 * 60_000);
  appBecomes('active');
  await settle();
  expect(rounds).toHaveLength(3);
});

it('signs out only when the session is really gone', async () => {
  requestSync();
  await settle();
  rounds[0].fail(cloudError({ status: 401 }));
  await settle();
  expect(useAccountStore.getState().account).not.toBeNull();

  jest.mocked(isSessionGone).mockResolvedValueOnce(true);
  requestSync();
  await settle();
  rounds[1].fail(cloudError({ status: 401 }));
  await settle();
  expect(useAccountStore.getState()).toMatchObject({
    account: null,
    notice: expect.stringContaining('đăng nhập lại'),
  });
});

describe('checkForNews', () => {
  /** Starts looking for news; `isHere` turns true once they have arrived. */
  function look() {
    const state = { isHere: false };
    void checkForNews().then(() => (state.isHere = true));
    return state;
  }

  it('waits for the changes from other phones, not for the songs still to send', async () => {
    const news = look();
    await settle();
    expect(news.isHere).toBe(false);
    rounds[0].options.mayUpload();
    await settle();
    expect(news.isHere).toBe(true);
    expect(sync().isRunning).toBe(true);

    const nothingToSend = look();
    await settle();
    rounds[0].finish(DONE);
    await settle();
    expect(nothingToSend.isHere).toBe(false); // that sync had started before
    rounds[1].finish(DONE);
    await settle();
    expect(nothingToSend.isHere).toBe(true);
  });

  it('ends without a connection, without an account and when the sync is stopped', async () => {
    const offline = look();
    await settle();
    rounds[0].fail(cloudError({ status: 0 }));
    await settle();
    expect(offline.isHere).toBe(true);

    const stopped = look();
    await stopSync();
    await settle();
    expect(stopped.isHere).toBe(true);

    useAccountStore.setState({ account: null });
    await expect(checkForNews()).resolves.toBeUndefined();
  });
});

it('waits until a stopped sync has let go of the library', async () => {
  requestSync();
  await settle();
  let stopped = false;
  void stopSync().then(() => (stopped = true));
  expect(rounds[0].signal.aborted).toBe(true);
  expect(stopped).toBe(false);
  await settle();
  expect(stopped).toBe(true);
  expect(sync()).toMatchObject({ isRunning: false, result: null, error: null });
});
