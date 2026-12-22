import type { SQLiteDatabase } from 'expo-sqlite';

let lastTransaction: Promise<void> = Promise.resolve();

/**
 * Runs database work as a whole or not at all, after the work that is already under way: the
 * app's only connection cannot hold two transactions at once. Never call it inside itself.
 */
export function inTransaction(database: SQLiteDatabase, work: () => Promise<void>): Promise<void> {
  const mine = lastTransaction.then(() => database.withTransactionAsync(work));
  lastTransaction = mine.catch(() => undefined);
  return mine;
}
