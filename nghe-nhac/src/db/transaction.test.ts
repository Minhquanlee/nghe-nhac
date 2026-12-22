import { createMemoryDatabase } from './__fixtures__/memoryDatabase';
import { migrate } from './migrate';
import { getSetting, setSetting } from './settingsRepo';
import { inTransaction } from './transaction';

it('runs one transaction after the other, also when one of them fails', async () => {
  const database = createMemoryDatabase();
  await migrate(database);
  const steps: string[] = [];
  const work = (name: string, fails = false) =>
    inTransaction(database, async () => {
      steps.push(`${name} starts`);
      await setSetting(database, name, 'here');
      await Promise.resolve();
      if (fails) throw new Error(name);
      steps.push(`${name} ends`);
    });
  const results = await Promise.allSettled([work('a'), work('b', true), work('c')]);
  expect(results.map(({ status }) => status)).toEqual(['fulfilled', 'rejected', 'fulfilled']);
  expect(steps).toEqual(['a starts', 'a ends', 'b starts', 'c starts', 'c ends']);
  expect(await getSetting(database, 'b')).toBeNull();
  expect(await getSetting(database, 'c')).toBe('here');
});
