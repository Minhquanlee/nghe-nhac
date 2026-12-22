import type { SQLiteDatabase } from 'expo-sqlite';

import { MIGRATION_V2, MIGRATION_V3, MIGRATION_V4, MIGRATION_V5, SCHEMA_V1 } from './schema';

/** Step N upgrades the database to version N + 1. Only ever add to the end. */
const MIGRATIONS = [SCHEMA_V1, MIGRATION_V2, MIGRATION_V3, MIGRATION_V4, MIGRATION_V5];

/** Upgrades the database to the current version. */
export async function migrate(database: SQLiteDatabase): Promise<void> {
  const row = await database.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  for (let version = row?.user_version ?? 0; version < MIGRATIONS.length; version++) {
    // The change and the new version number are saved together, so an upgrade that is cut
    // short (app closed, phone off) simply runs again next time.
    await database.withTransactionAsync(async () => {
      await database.execAsync(MIGRATIONS[version]);
      await database.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
