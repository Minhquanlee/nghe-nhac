import { createUrlCache, URL_LIFETIME_SEC } from './urlCache';

function setUp() {
  let time = 1_000_000;
  const sign = jest.fn(async (paths: string[]) => new Map(paths.map((path) => [path, `https://x/${path}?t=${time}`])));
  const cache = createUrlCache(sign, () => time);
  return { cache, sign, wait: (ms: number) => (time += ms) };
}

describe('createUrlCache', () => {
  it('asks once for all missing links and remembers them', async () => {
    const { cache, sign } = setUp();
    const first = await cache.get(['a', 'b']);
    expect([...first.keys()]).toEqual(['a', 'b']);
    expect(await cache.get(['b', 'a'])).toEqual(new Map([...first].reverse()));
    expect(sign).toHaveBeenCalledTimes(1);
    await cache.get(['a', 'c']);
    expect(sign).toHaveBeenLastCalledWith(['c'], URL_LIFETIME_SEC);
  });

  it('does not ask twice when two lists need the same links at the same time', async () => {
    const { cache, sign } = setUp();
    const [first, second] = await Promise.all([cache.get(['a', 'b']), cache.get(['b', 'c'])]);
    expect(sign.mock.calls.map(([group]) => group)).toEqual([['a', 'b'], ['c']]);
    expect(second.get('b')).toBe(first.get('b'));
  });

  it('asks again after a failure', async () => {
    const { cache, sign } = setUp();
    sign.mockRejectedValueOnce(new Error('offline'));
    await expect(cache.get(['a'])).rejects.toThrow('offline');
    expect((await cache.get(['a'])).size).toBe(1);
  });

  it('asks for many links in groups', async () => {
    const { cache, sign } = setUp();
    const paths = Array.from({ length: 250 }, (_, i) => `p${i}`);
    expect((await cache.get(paths)).size).toBe(250);
    expect(sign.mock.calls.map(([group]) => group.length)).toEqual([100, 100, 50]);
  });

  it('renews a link long before it stops working', async () => {
    const { cache, sign, wait } = setUp();
    await cache.get(['a']);
    wait((URL_LIFETIME_SEC * 1000) / 2 - 1);
    await cache.get(['a']);
    expect(sign).toHaveBeenCalledTimes(1);
    wait(2);
    await cache.get(['a']);
    expect(sign).toHaveBeenCalledTimes(2);
  });

  it('leaves out files the online library does not have', async () => {
    const cache = createUrlCache(async () => new Map([['a', 'https://x/a']]));
    expect(await cache.get(['a', 'gone'])).toEqual(new Map([['a', 'https://x/a']]));
  });

  it('forgets everything when the user signs out', async () => {
    const { cache, sign } = setUp();
    await cache.get(['a']);
    cache.clear();
    await cache.get(['a']);
    expect(sign).toHaveBeenCalledTimes(2);
  });
});
