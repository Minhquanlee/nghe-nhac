// Lets the stores say that the user changed something, without knowing about the sync.
// The other phones take over a change when it is newer than what they have.

let listener: (() => void) | null = null;

/** Call after a change that the other phones of this account should get too. */
export function noteChange(): void {
  listener?.();
}

/**
 * When a change made now happened: always after the version it changes, even when that one came
 * from a phone whose clock runs ahead.
 */
export function timeOfChange(before = 0): number {
  return Math.max(Date.now(), before + 1);
}

export function onChange(callback: () => void): void {
  listener = callback;
}
