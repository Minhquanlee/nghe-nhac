import type { SQLiteDatabase } from 'expo-sqlite';

type Value = string | number | null;

interface NodeDatabase {
  exec(sql: string): void;
  prepare(sql: string): {
    run(...params: Value[]): { changes: number | bigint };
    get(...params: Value[]): unknown;
    all(...params: Value[]): unknown[];
  };
}

/** A real SQLite database in memory, so tests run the app's own SQL. */
export function createMemoryDatabase(): SQLiteDatabase {
  const { DatabaseSync } = jest.requireActual<{
    DatabaseSync: new (path: string) => NodeDatabase;
  }>('node:sqlite');
  const database = new DatabaseSync(':memory:');
  database.exec('PRAGMA foreign_keys = ON;');
  const adapter = {
    execAsync: async (sql: string) => database.exec(sql),
    runAsync: async (sql: string, ...params: Value[]) => ({
      changes: Number(database.prepare(sql).run(...params).changes),
    }),
    getFirstAsync: async (sql: string, ...params: Value[]) =>
      database.prepare(sql).get(...params) ?? null,
    getAllAsync: async (sql: string, ...params: Value[]) => database.prepare(sql).all(...params),
    withTransactionAsync: async (task: () => Promise<void>) => {
      database.exec('BEGIN');
      try {
        await task();
        database.exec('COMMIT');
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return adapter as unknown as SQLiteDatabase;
}
