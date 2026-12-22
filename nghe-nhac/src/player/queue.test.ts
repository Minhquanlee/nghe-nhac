import {
  continueWith,
  createQueue,
  filterQueue,
  isQueueOf,
  isWholeList,
  previousAction,
  rearrange,
  type Queue,
} from './queue';

/** Small deterministic random generator so shuffles repeat between runs. */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const IDS = ['a', 'b', 'c', 'd', 'e', 'f'];

describe('createQueue', () => {
  it('keeps the list order and starts at the tapped song', () => {
    const queue = createQueue(IDS, 'c', false);
    expect(queue.order).toEqual(IDS);
    expect(queue.index).toBe(2);
    expect(queue.shuffle).toBe(false);
  });

  it('starts at the first song when the tapped song is not in the list', () => {
    expect(createQueue(IDS, 'zzz', false).index).toBe(0);
  });

  it('puts the tapped song first and shuffles the rest', () => {
    const queue = createQueue(IDS, 'c', true, seededRandom(1));
    expect(queue.index).toBe(0);
    expect(queue.order[0]).toBe('c');
    expect([...queue.order].sort()).toEqual([...IDS].sort());
    expect(queue.order).not.toEqual(['c', 'a', 'b', 'd', 'e', 'f']);
    expect(queue.original).toEqual(IDS);
  });

  it('gives the same shuffle for the same random sequence', () => {
    expect(createQueue(IDS, 'a', true, seededRandom(7)).order).toEqual(
      createQueue(IDS, 'a', true, seededRandom(7)).order,
    );
  });

  it('handles an empty list', () => {
    expect(createQueue([], 'a', true)).toEqual({ original: [], order: [], index: 0, shuffle: true });
  });
});

describe('rearrange', () => {
  it('turning shuffle on keeps the current song playing at the front', () => {
    const queue = rearrange(createQueue(IDS, 'd', false), true, seededRandom(3));
    expect(queue.shuffle).toBe(true);
    expect(queue.index).toBe(0);
    expect(queue.order[0]).toBe('d');
    expect([...queue.order].sort()).toEqual([...IDS].sort());
  });

  it('turning shuffle off restores the list order at the current song', () => {
    const shuffled = createQueue(IDS, 'e', true, seededRandom(5));
    const moved = { ...shuffled, index: 3 };
    const current = moved.order[3];
    const queue = rearrange(moved, false);
    expect(queue.shuffle).toBe(false);
    expect(queue.order).toEqual(IDS);
    expect(queue.order[queue.index]).toBe(current);
  });

  it('remembers the choice while nothing is on', () => {
    const empty: Queue = { original: [], order: [], index: 0, shuffle: false };
    expect(rearrange(empty, true)).toEqual({ ...empty, shuffle: true });
  });
});

describe('continueWith', () => {
  it('changes only what comes after the current song', () => {
    const queue = createQueue(IDS, 'c', false);
    const shuffled = rearrange(queue, true, seededRandom(3));
    const next = continueWith(queue, shuffled);
    expect(next.order.slice(0, 3)).toEqual(['a', 'b', 'c']);
    expect(next.index).toBe(2);
    expect(next.shuffle).toBe(true);
    expect(next.order.slice(3)).toEqual(shuffled.order.slice(1)); // every other song still comes
    expect(isWholeList(next)).toBe(false);

    const back = continueWith(next, rearrange(next, false));
    expect(back.order).toEqual(IDS);
    expect(isWholeList(back)).toBe(true);
  });

  it('notices a list that would leave songs out when it starts over', () => {
    const shuffled: Queue = { original: ['a', 'b', 'c'], order: ['c', 'a', 'b'], index: 0, shuffle: true };
    expect(isWholeList(shuffled)).toBe(true);
    const inOrder = continueWith(shuffled, rearrange(shuffled, false));
    expect(inOrder.order).toEqual(['c']); // the end of the list
    expect(isWholeList(inOrder)).toBe(false);
  });
});

describe('previousAction', () => {
  it('restarts the song after the first 3 seconds', () => {
    expect(previousAction(3.5)).toBe('restart');
  });

  it('goes to the previous song near the start', () => {
    expect(previousAction(2)).toBe('previous');
    expect(previousAction(3)).toBe('previous');
  });
});

describe('isQueueOf', () => {
  it('knows the list it was made from, also when shuffled', () => {
    expect(isQueueOf(createQueue(['a', 'b', 'c'], 'b', false), ['a', 'b', 'c'])).toBe(true);
    expect(isQueueOf(createQueue(['a', 'b', 'c'], 'b', true), ['a', 'b', 'c'])).toBe(true);
  });

  it('tells other lists apart: fewer songs, more songs or another order', () => {
    const queue = createQueue(['a', 'b', 'c'], 'b', false);
    expect(isQueueOf(queue, ['a', 'b'])).toBe(false);
    expect(isQueueOf(queue, ['a', 'b', 'c', 'd'])).toBe(false);
    expect(isQueueOf(queue, ['c', 'b', 'a'])).toBe(false);
  });
});

describe('filterQueue', () => {
  const queue: Queue = { original: ['a', 'b', 'c', 'd'], order: ['c', 'a', 'd', 'b'], index: 1, shuffle: true };

  it('keeps the current song and the play order', () => {
    expect(filterQueue(queue, (id) => id !== 'c')).toEqual({
      original: ['a', 'b', 'd'],
      order: ['a', 'd', 'b'],
      index: 0,
      shuffle: true,
    });
  });

  it('moves on to the next song that is left when the current one is not', () => {
    const next = filterQueue(queue, (id) => id === 'c' || id === 'b');
    expect(next?.order[next.index]).toBe('b');
  });

  it('stays at the same place when a song is in the order twice', () => {
    const twice: Queue = { original: ['a', 'b', 'c'], order: ['a', 'b', 'c', 'a', 'b'], index: 2, shuffle: true };
    expect(filterQueue({ ...twice, index: 3 }, (id) => id !== 'b')).toMatchObject({
      order: ['a', 'c', 'a'],
      index: 2,
    });
  });

  it('gives nothing when no song from here on is left', () => {
    expect(filterQueue(queue, (id) => id === 'c')).toBeNull();
    expect(filterQueue(queue, () => false)).toBeNull();
  });
});
