import { createMemoryDatabase } from './__fixtures__/memoryDatabase';
import { migrate } from './migrate';
import { MIGRATION_V2, MIGRATION_V3, SCHEMA_V1 } from './schema';
import { getSetting, removeSetting, setSetting } from './settingsRepo';
import { getAllSongs } from './songsRepo';

describe('migrate', () => {
  it('keeps the songs of an older version and marks them as being on this phone', async () => {
    const database = createMemoryDatabase();
    for (const step of [SCHEMA_V1, MIGRATION_V2, MIGRATION_V3]) {
      await database.execAsync(step);
    }
    await database.execAsync(`
      PRAGMA user_version = 3;
      INSERT INTO songs (id, title, file_path, original_name, file_size, is_favorite, color, added_at)
      VALUES ('a', 'Bài A', 'music/a.mp3', 'a.mp3', 5, 1, '#123456', 1000);
    `);

    await migrate(database);

    const [song] = await getAllSongs(database);
    expect(song).toMatchObject({
      id: 'a',
      title: 'Bài A',
      isFavorite: true,
      color: '#123456',
      addedAt: 1000,
      updatedAt: 1000,
      isDownloaded: true,
      inCloud: false,
    });
  });

  it('can run again without changing anything', async () => {
    const database = createMemoryDatabase();
    await migrate(database);
    await migrate(database);
    expect(await getAllSongs(database)).toEqual([]);
  });
});

describe('settings', () => {
  it('saves, replaces and removes a value', async () => {
    const database = createMemoryDatabase();
    await migrate(database);
    expect(await getSetting(database, 'owner')).toBeNull();
    await setSetting(database, 'owner', 'x');
    await setSetting(database, 'owner', 'y');
    expect(await getSetting(database, 'owner')).toBe('y');
    await removeSetting(database, 'owner');
    expect(await getSetting(database, 'owner')).toBeNull();
  });
});
