import { formatBytes } from './bytes';

it.each([
  [0, '0 KB'],
  [300, '1 KB'],
  [700 * 1024, '700 KB'],
  [5.4 * 1024 * 1024, '5 MB'],
  [1023 * 1024 * 1024, '1023 MB'],
  [1024 * 1024 * 1024, '1 GB'],
  [1.25 * 1024 * 1024 * 1024, '1,3 GB'],
])('shows %d bytes as %s', (bytes, text) => {
  expect(formatBytes(bytes)).toBe(text);
});
