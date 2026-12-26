import { it, expect } from 'vitest';
import { compile, loadDatabase } from '../scripts/catalog';
import { changes, unavailableRecords } from '../scripts/check-data.mjs';
import inputs from './fixtures/equipment.json';
import { equipment } from './fixtures/equipment';
import { blank } from '../src/catalog/availability';
import { query, decode } from '../src/trade/codec';
import { migrate } from '../src/storage/state';

it('reports new, missing and changed records by ID, ignoring input order', () => {
  const a = { one: { level: 1 }, two: { level: 2 } };
  expect(changes(a, { two: { level: 2 }, one: { level: 1 } })).toEqual([]);
  expect(changes(a, { two: { level: 3 }, three: { level: 4 } })).toEqual([
    '- one',
    '~ two (level)',
    '+ three',
  ]);
  const entries = [
    { id: 'explicit.stat_123', text: 'life' },
    { id: 'explicit.stat_456', text: 'mana' },
  ];
  expect(changes([{ entries }], [{ entries: [...entries].reverse() }])).toEqual([]);
});
it('flags retired bases and disabled natural rolls, allowing variants and guaranteed crafts', () => {
  const issues = unavailableRecords(
    [{ id: 'test', bases: [{ name: 'Ring' }, { name: 'Old Ring' }] }],
    { ModItem: { natural: { weightVal: [1] }, disabled: { weightVal: [1] }, craft: { weightVal: [0] } } },
    [
      { name: 'Ring', release_state: 'legacy' },
      { name: 'Ring', release_state: 'released' },
      { name: 'Old Ring', release_state: 'legacy' },
    ],
    { natural: { spawn_weights: [{ weight: 1 }] }, disabled: { spawn_weights: [{ weight: 0 }] } },
  );
  expect(issues).toEqual([
    'test · нет доступной базы Old Ring',
    'ModItem · нет положительного веса disabled',
  ]);
});

it('fails the build on missing translations, broken IDs and inverted roll ranges', () => {
  const { config } = equipment('ring').catalog;
  const fixture = inputs.ring.mods.AddedColdDamage2;
  const input = (hash: string, value: string) => ({
    ModItem: { test: { ...fixture, tradeHashes: { [hash]: [value] } } },
  });
  expect(() => compile(config, { ModItem: inputs.ring.mods }, {})).toThrow('Missing translation');
  expect(() => compile(config, input('bogus', '10'), {}, false)).toThrow('Unknown Trade filter');
  expect(() =>
    compile(config, input('4067062424', 'Adds (4-3) to (5-8) Cold damage to Attacks'), {}, false),
  ).toThrow('Invalid roll');
});
it('isolates category-specific filters and rejects unsupported imports', async () => {
  const { categories } = loadDatabase();
  const [jewels, coins] = categories;
  const state = blank(coins.config);
  state.rarity = 'rare';
  expect(() => query(coins, state)).toThrow();
  const original = { ...blank(jewels.config), base: 1, tl: false };
  const upgraded = migrate(categories, original);
  expect(original.base).toBe(1);
  expect(upgraded.base).toBe('emerald');
  const url = 'https://pathofexile2.com/trade/search/poe2/Standard?q=';
  const input = (extra: object) => url + encodeURIComponent(JSON.stringify({ type: 'Emerald', ...extra }));
  await expect(
    decode(categories, input({ filters: { weapon_filters: { filters: { dps: { min: 500 } } } } })),
  ).rejects.toThrow();
  await expect(
    decode(categories, input({ stats: [{ type: 'and', filters: [{ id: 'explicit.stat_4193188499' }] }] })),
  ).rejects.toThrow();
});
