import type { SQLiteDatabase } from 'expo-sqlite';

/** Small values the app remembers, such as the signed-in session. */
export async function getSetting(database: SQLiteDatabase, key: string): Promise<string | null> {
  const row = await database.getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?',
    key,
  );
  return row?.value ?? null;
}

export async function setSetting(
  database: SQLiteDatabase,
  key: string,
  value: string,
): Promise<void> {
  await database.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, value);
}

export async function removeSetting(database: SQLiteDatabase, key: string): Promise<void> {
  await database.runAsync('DELETE FROM settings WHERE key = ?', key);
}
