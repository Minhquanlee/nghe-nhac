import { inTime } from './inTime';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('brings what is ready in time, and leaves no timer behind', async () => {
  await expect(inTime(Promise.resolve('done'), 1000)).resolves.toBe('done');
  expect(jest.getTimerCount()).toBe(0);
});

test('gives up on work that takes too long', async () => {
  const answer = inTime(new Promise(() => undefined), 1000);
  await jest.advanceTimersByTimeAsync(1000);
  await expect(answer).resolves.toBeUndefined();
});

test('passes on what went wrong', async () => {
  await expect(inTime(Promise.reject(new Error('broken')), 1000)).rejects.toThrow('broken');
  expect(jest.getTimerCount()).toBe(0);
});
