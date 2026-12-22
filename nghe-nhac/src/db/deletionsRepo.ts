import type { SQLiteDatabase } from 'expo-sqlite';

/** A song or an album that was deleted on this phone while the online library still has it. */
export interface Deletion {
  id: string;
  deletedAt: number;
}

export async function addDeletion(database: SQLiteDatabase, id: string): Promise<void> {
  await database.runAsync(
    'INSERT OR REPLACE INTO deletions (id, deleted_at) VALUES (?, ?)',
    id,
    Date.now(),
  );
}

export async function getDeletions(database: SQLiteDatabase): Promise<Deletion[]> {
  const rows = await database.getAllAsync<{ id: string; deleted_at: number }>(
    'SELECT id, deleted_at FROM deletions',
  );
  return rows.map((row) => ({ id: row.id, deletedAt: row.deleted_at }));
}

/** Forgets deletions that the online library knows about now. */
export async function removeDeletions(
  database: SQLiteDatabase,
  deletions: readonly Deletion[],
): Promise<void> {
  for (const { id } of deletions) {
    await database.runAsync('DELETE FROM deletions WHERE id = ?', id);
  }
}

export async function clearDeletions(database: SQLiteDatabase): Promise<void> {
  await database.runAsync('DELETE FROM deletions');
}
