import { Alert } from 'react-native';

import { makeSong } from '@/db/__fixtures__/makeSong';
import { useNetworkStore } from '@/stores/networkStore';
import { usePlayerStore } from '@/stores/playerStore';

import { isStreaming, pausePlayback, recoverStream, skipBrokenSong } from './engine';
import { startSilenceGuard } from './silenceGuard';

jest.mock('expo-network', () => ({}));
jest.mock('./engine', () => ({
  isStreaming: jest.fn(() => true),
  pausePlayback: jest.fn(),
  recoverStream: jest.fn(async () => undefined),
  skipBrokenSong: jest.fn(),
}));

const recovered = jest.mocked(recoverStream);
const queueAt = (index: number) => ({ original: ['a', 'b'], order: ['a', 'b'], index, shuffle: false });
const setSilent = () => usePlayerStore.setState({ isPlaying: true, isBuffering: true });
const setHeard = () => usePlayerStore.setState({ isPlaying: true, isBuffering: false });

beforeAll(() => {
  jest.useFakeTimers();
  startSilenceGuard();
});

beforeEach(() => {
  usePlayerStore.setState({ queue: queueAt(0), isPlaying: false, isBuffering: false });
  useNetworkStore.setState({ isOnline: true });
  setHeard();
  recovered.mockClear();
});

it('leaves a song alone that starts after a moment', () => {
  setSilent();
  jest.advanceTimersByTime(14_000);
  setHeard();
  jest.advanceTimersByTime(60_000);
  expect(recovered).not.toHaveBeenCalled();
});

it('loads a silent song again, each time after a longer wait', () => {
  setSilent();
  jest.advanceTimersByTime(15_000);
  expect(recovered).toHaveBeenCalledTimes(1);
  setSilent();
  jest.advanceTimersByTime(29_000);
  expect(recovered).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(1000);
  expect(recovered).toHaveBeenCalledTimes(2);
});

it('starts counting again for another song', () => {
  setSilent();
  jest.advanceTimersByTime(14_000);
  usePlayerStore.setState({ queue: queueAt(1) });
  jest.advanceTimersByTime(14_000);
  expect(recovered).not.toHaveBeenCalled();
  jest.advanceTimersByTime(1000);
  expect(recovered).toHaveBeenCalledTimes(1);
});

it('moves on soon without a connection, and at once when it is back', () => {
  setSilent();
  useNetworkStore.setState({ isOnline: false });
  jest.advanceTimersByTime(3000);
  expect(recovered).toHaveBeenCalledTimes(1);
  useNetworkStore.setState({ isOnline: true });
  expect(recovered).toHaveBeenCalledTimes(2);
});

it('does nothing for paused music', () => {
  usePlayerStore.setState({ isPlaying: false, isBuffering: false });
  jest.advanceTimersByTime(60_000);
  expect(recovered).not.toHaveBeenCalled();
});

describe('a song on this phone', () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  const skipped = jest.mocked(skipBrokenSong);
  const pressOk = () => alert.mock.calls.at(-1)?.[2]?.[0].onPress?.();

  beforeEach(() => {
    jest.mocked(isStreaming).mockReturnValue(false);
    skipped.mockReset().mockReturnValue(makeSong('a', { title: 'Lạc Trôi' }));
    alert.mockClear();
  });
  afterAll(() => {
    jest.mocked(isStreaming).mockReturnValue(true);
  });

  it('makes way for the next one when it stays silent, with one message at a time', () => {
    setSilent();
    jest.advanceTimersByTime(4000);
    expect(skipped).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1000);
    expect(skipped).toHaveBeenCalledTimes(1);
    expect(alert.mock.calls[0][0]).toBe('Không phát được “Lạc Trôi”');

    usePlayerStore.setState({ queue: queueAt(1) }); // the next one is broken as well
    jest.advanceTimersByTime(5000);
    expect(skipped).toHaveBeenCalledTimes(2);
    expect(alert).toHaveBeenCalledTimes(1);
    pressOk();
    usePlayerStore.setState({ queue: queueAt(0) });
    jest.advanceTimersByTime(5000);
    expect(alert).toHaveBeenCalledTimes(2);
    pressOk();
    expect(recovered).not.toHaveBeenCalled();
  });

  it('is left alone when it has loaded after all', () => {
    skipped.mockReturnValue(undefined);
    setSilent();
    jest.advanceTimersByTime(5000);
    expect(alert).not.toHaveBeenCalled();
  });

  it('starts no music hours later, when the phone wakes up', () => {
    setSilent();
    jest.setSystemTime(Date.now() + 3 * 60 * 60_000); // the timer did not run in the meantime
    jest.advanceTimersByTime(5000);
    expect(skipped).not.toHaveBeenCalled();
    expect(pausePlayback).toHaveBeenCalled();
  });
});
