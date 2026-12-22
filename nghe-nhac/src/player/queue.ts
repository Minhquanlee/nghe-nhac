// Play order for a list of songs: pure logic, no Expo imports.

export type RepeatMode = 'off' | 'all' | 'one';

export interface Queue {
  /** Song ids in the order of the list the user played from. */
  original: string[];
  /**
   * Song ids in play order (shuffled when shuffle is on). When the order was changed on the way,
   * it starts with the songs before the change, for going back, so songs can be in it twice.
   */
  order: string[];
  /** Position of the current song in `order`. */
  index: number;
  shuffle: boolean;
}

type Random = () => number;

/** Fisher–Yates shuffle into a new array. */
function shuffled<T>(items: readonly T[], random: Random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** A queue for `ids` starting at `startId`; with shuffle on, that song plays first. */
export function createQueue(
  ids: readonly string[],
  startId: string,
  shuffle: boolean,
  random: Random = Math.random,
): Queue {
  const original = [...ids];
  const startIndex = Math.max(0, original.indexOf(startId));
  if (!shuffle || original.length === 0) {
    return { original, order: original, index: original.length === 0 ? 0 : startIndex, shuffle };
  }
  const current = original[startIndex];
  const rest = original.filter((_, index) => index !== startIndex);
  return { original, order: [current, ...shuffled(rest, random)], index: 0, shuffle: true };
}

/** True when the queue was made from exactly this list of songs. */
export function isQueueOf(queue: Queue, ids: readonly string[]): boolean {
  return queue.original.length === ids.length && queue.original.every((id, i) => id === ids[i]);
}

/**
 * The queue without the songs that cannot be played. When the current song is one of them, the
 * next song that is left takes its place; null when there is none from here on.
 */
export function filterQueue(queue: Queue, keep: (id: string) => boolean): Queue | null {
  if (!queue.order.slice(queue.index).some(keep)) {
    return null;
  }
  return {
    ...queue,
    original: queue.original.filter(keep),
    order: queue.order.filter(keep),
    index: queue.order.slice(0, queue.index).filter(keep).length,
  };
}

/** The same list at the same song, shuffled anew or in its own order. */
export function rearrange(queue: Queue, shuffle: boolean, random: Random = Math.random): Queue {
  const current = queue.order[queue.index];
  return current === undefined
    ? { ...queue, shuffle }
    : createQueue(queue.original, current, shuffle, random);
}

/** Takes over what follows in `next` and leaves the songs up to the current one as they are. */
export function continueWith(queue: Queue, next: Queue): Queue {
  const soFar = queue.order.slice(0, queue.index + 1);
  return { ...next, order: [...soFar, ...next.order.slice(next.index + 1)], index: queue.index };
}

/** True when playing the order from its start gives every song of the list once. */
export function isWholeList({ original, order }: Queue): boolean {
  return order.length === original.length && new Set(order).size === original.length;
}

/** "Previous" restarts the song once more than 3 seconds have played, like Apple Music. */
export function previousAction(currentTimeSec: number): 'restart' | 'previous' {
  return currentTimeSec > 3 ? 'restart' : 'previous';
}
