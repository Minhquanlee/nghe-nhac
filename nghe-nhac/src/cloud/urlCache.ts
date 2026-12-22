/** Links to online songs work for a week, so a queue keeps playing without asking again. */
export const URL_LIFETIME_SEC = 7 * 24 * 60 * 60;
/** Links requested at once. */
const GROUP_SIZE = 100;

/** Asks the online library for links. Files it does not have are left out. */
type SignPaths = (paths: string[], lifetimeSec: number) => Promise<Map<string, string>>;

/** Remembers the links to online files, so that a tap on a song does not wait for the server. */
export function createUrlCache(sign: SignPaths, now: () => number = Date.now) {
  const links = new Map<string, { url: string; renewAt: number }>();
  /** Requests run one after the other, so that the second one finds the links of the first. */
  let lastRequest: Promise<unknown> = Promise.resolve();

  const missingFrom = (paths: readonly string[]) =>
    paths.filter((path) => now() >= (links.get(path)?.renewAt ?? 0));

  async function request(paths: readonly string[]): Promise<void> {
    const missing = missingFrom(paths);
    for (let start = 0; start < missing.length; start += GROUP_SIZE) {
      const signed = await sign(missing.slice(start, start + GROUP_SIZE), URL_LIFETIME_SEC);
      // Half of its life is left when a link is renewed: enough for the longest queue.
      const renewAt = now() + (URL_LIFETIME_SEC * 1000) / 2;
      for (const [path, url] of signed) {
        links.set(path, { url, renewAt });
      }
    }
  }

  return {
    /** Links by path; only the missing and old ones are requested. */
    async get(paths: readonly string[]): Promise<Map<string, string>> {
      if (missingFrom(paths).length > 0) {
        const mine = lastRequest.then(() => request(paths));
        lastRequest = mine.catch(() => undefined);
        await mine;
      }
      return new Map(
        paths.flatMap((path) => {
          const link = links.get(path);
          return link ? [[path, link.url] as const] : [];
        }),
      );
    },

    clear(): void {
      links.clear();
    },
  };
}
