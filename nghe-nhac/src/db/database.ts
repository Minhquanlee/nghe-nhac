import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { LIBRARY_DIR } from '@/library/paths';

import { migrate } from './migrate';

const DATABASE_NAME = 'library.db';

let databasePromise: Promise<SQLiteDatabase> | null = null;

/** The app's database, opened once and upgraded to the current schema. */
export function getDatabase(): Promise<SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = openAndMigrate().catch((error: unknown) => {
      databasePromise = null; // let the next call try again
      throw error;
    });
  }
  return databasePromise;
}

async function openAndMigrate(): Promise<SQLiteDatabase> {
  const database = await openDatabaseAsync(DATABASE_NAME, undefined, LIBRARY_DIR.uri);
  await database.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await migrate(database);
  return database;
}
