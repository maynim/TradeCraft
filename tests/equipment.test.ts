import { it, expect } from 'vitest';
import { loadDatabase } from '../scripts/catalog';
import { equipment } from './fixtures/equipment';
import { blank } from '../src/catalog/availability';
import { group, row } from '../src/engine/model';
import { analysis } from '../src/engine/analysis';
import { rollBounds } from '../src/engine/variants';
import { query, encode, decode } from '../src/trade/codec';

const life = 'explicit.stat_3299347043',
  physical = 'explicit.stat_1509134228',
  accuracy = 'explicit.stat_691932474';
it('preserves both damage rolls and chooses the right tiers by item level', () => {
  const { catalog: c, state: s } = equipment('ring');
  const cold = c.modifiers.find((m) => m.group === 'ColdDamage')!;
  expect(cold.tiers.map((t) => t.effects[0].rolls)).toEqual([
    [
      [1, 1],
      [2, 3],
    ],
    [
      [3, 4],
      [5, 8],
    ],
    [
      [21, 24],
      [32, 37],
    ],
  ]);
  expect(rollBounds(c, s, row(life))).toEqual([100, 139]);
  s.itemLevel = 50;
  expect(rollBounds(c, s, row(life))).toEqual([100, 119]);
  s.groups = [{ ...group('weight'), rows: [row(cold.tiers[0].effects[0].statId)] }];
  expect(() => query(c, s)).toThrow();
});
it('sums physical damage across two bow prefixes and charges only one slot for a hybrid', async () => {
  const { catalog: c, state: s } = equipment('bow');
  s.groups = [
    { ...group('and'), rows: [row(accuracy)] },
    { ...group('weight'), auto: true, rows: [row(physical)] },
  ];
  expect(analysis(c, s).max).toBe(258);
  expect(rollBounds(c, s, { ...row(physical), lo: 90, hi: 150 })).toBeNull();
  s.rarity = 'magic';
  expect(analysis(c, s).max).toBe(79);
  s.properties = { dps: { min: 500 } };
  const q = query(c, s);
  expect(q.filters.weapon_filters.filters.dps).toEqual({ min: 500 });
  expect(query(c, await decode([c], await encode(c, s)))).toEqual(q);
});
it('uses defence tags and overrides affix limits on a specific armour base', () => {
  const { catalog: c, state: s } = equipment('body');
  const armour = 'explicit.stat_1062208444';
  s.groups = [
    { ...group('and'), rows: [row(armour)] },
    { ...group('weight'), rows: [row(life)] },
  ];
  expect(analysis(c, s).max).toBe(188);
  c.config.bases[0].limits = { rare: { P: 1, S: 3 } };
  expect(analysis(c, s).max).toBe(49);
});
it('uses updated coin ranges for percentage thresholds and preserves the legacy filters', () => {
  const c = loadDatabase().categories.find((c) => c.config.id === 'coins')!;
  const s = blank(c.config);
  s.groups = [{ ...group('weight'), rows: [row('explicit.stat_4193188499')], auto: true }];
  expect(query(c, s).stats[0].value?.min).toBe(21.25);
  expect(c.stats['explicit.stat_791835907'].max).toBe(3.5);
  expect(c.stats['explicit.stat_939568070'].caveat).toContain('12%');
  expect(c.stats['explicit.stat_1292410993'].caveat).toContain('прежней');
  expect(c.stats['explicit.stat_3444701933'].min).toBeNull();
});
