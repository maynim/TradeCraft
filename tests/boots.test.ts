import { expect, it } from 'vitest';
import { loadDatabase } from '../scripts/catalog';
import { available, blank, candidates, category, exactRequirements } from '../src/catalog/availability';
import { analysis } from '../src/engine/analysis';
import { group, row } from '../src/engine/model';
import { rollBounds } from '../src/engine/variants';
import { decode, encode, query } from '../src/trade/codec';
import { examples } from '../src/ui/examples';

const { categories } = loadDatabase();
const c = category(categories, 'boots');
const boots = () => blank(c.config);
const speed = row('explicit.stat_2250533757');
const slow = row('explicit.stat_924253255');
const dodge = row('explicit.stat_258119672');
const enchant = row('enchant.stat_2250533757');

it('keeps boot bases, attribute profiles and total defences in one Trade search', async () => {
  const state = examples(categories).bootExample();
  expect(c.config.bases).toHaveLength(160);
  expect(query(c, state).filters.req_filters).toBeUndefined();
  const s = {
    ...state,
    requirements: { str: 'excluded', int: 'required' } as const,
    properties: { evasion: { min: 180 }, energyShield: { min: 75 }, ward: { max: 100 } },
  };
  expect(candidates(c, s)).toHaveLength(52);
  expect(available(c, c.stats['explicit.stat_1062208444'], s)).toBe(false);
  expect(candidates(c, { ...state, requirements: exactRequirements([]) })).toHaveLength(6);
  expect(candidates(c, { ...state, requirements: exactRequirements(['str', 'dex', 'int']) })).toEqual([]);
  const q = query(c, s);
  expect(q.type).toBeUndefined();
  expect(q.filters.type_filters.filters).toEqual({
    category: { option: 'armour.boots' },
    rarity: { option: 'rare' },
  });
  expect(q.filters.req_filters.filters).toEqual({ str: { max: 0 }, int: { min: 1 } });
  expect(q.filters.equipment_filters.filters).toEqual({
    ev: { min: 180 },
    es: { min: 75 },
    ward: { max: 100 },
  });
  expect(q.stats[0].filters.map((x) => x.value.min)).toEqual([30, 100]);
  expect(q.stats[1].value).toEqual({ min: 2 });
  const imported = await decode(categories, await encode(c, s));
  expect(imported.category).toBe('boots');
  expect(query(c, imported)).toEqual(q);
});

it('round trips every exact boot type and its localized base defences', async () => {
  for (const b of c.config.bases) {
    expect(b.ru).toMatch(/[а-яё]/i);
    expect(b.armour).toBeDefined();
    const state = { ...boots(), base: b.id };
    expect(query(c, state).type).toBe(b.name);
    expect((await decode(categories, await encode(c, state))).base).toBe(b.id);
  }
  const studded = c.config.bases.find((b) => b.id === 'runeforged-studded-boots')!;
  expect(studded.armour).toEqual({ Evasion: 179, Ward: 36 });
  expect(studded.alternateArmour).toEqual({ Evasion: 102, Ward: 32 });
  expect(c.config.bases.find((b) => b.id === 'runeforged-monument-greaves')?.armour).toEqual({
    Armour: 206,
    Ward: 45,
  });
});

it('keeps Chronomancy and regular movement speed mutually exclusive while sharing one filter', async () => {
  const state = boots();
  const ranges = c.rows
    .filter((m) => m.id === speed.id)
    .map((m) => c.modifiers[m.modifierIndex!].tiers.length);
  expect(ranges).toEqual([6, 3]);
  expect(rollBounds(c, { ...state, itemLevel: 64 }, speed)).toEqual([10, 25]);
  expect(rollBounds(c, { ...state, itemLevel: 81 }, speed)).toEqual([10, 32]);
  expect(rollBounds(c, { ...state, itemLevel: 82 }, speed)).toEqual([10, 35]);
  expect(rollBounds(c, state, { ...speed, lo: 33, hi: 34 })).toBeNull();
  const example = examples(categories).chronomancyExample();
  expect(query(c, example).stats[0].filters).toEqual([
    { id: speed.id, value: { min: 30 }, disabled: false },
    { id: slow.id, value: { max: -21 }, disabled: false },
  ]);
  expect(query(c, await decode(categories, await encode(c, example)))).toEqual(query(c, example));
  state.groups = [
    { ...group('and'), rows: [slow] },
    { ...group('weight'), rows: [speed] },
  ];
  expect(analysis(c, state).max).toBe(32);
  state.groups[1].rows.push(enchant);
  expect(analysis(c, state).max).toBe(47);
  state.corrupt = 'false';
  expect(analysis(c, state).max).toBe(32);
});

it('keeps the decimal roll distance and excludes conflicting Desecrated affixes', () => {
  const s = boots();
  expect(rollBounds(c, s, dodge)).toEqual([0.3, 0.5]);
  for (const hash of ['258119672', '3396435291']) {
    s.groups = [{ ...group('count'), rows: [dodge, row('desecrated.stat_' + hash)] }];
    expect(analysis(c, s).maxCount).toBe(1);
  }
  s.groups = [{ ...group('and'), rows: [{ ...dodge, lo: '0,4' }] }];
  expect(query(c, s).stats[0].filters[0].value).toEqual({ min: 0.4 });
});

it('models upgraded corruptions as alternatives on rare boots and ignores the empty Decompose binding', () => {
  const s = boots();
  expect(rollBounds(c, s, enchant)).toEqual([3, 15]);
  expect(rollBounds(c, s, { ...enchant, lo: 6, hi: 9 })).toBeNull();
  expect(rollBounds(c, { ...s, rarity: 'magic' }, enchant)).toEqual([3, 5]);
  expect(rollBounds(c, { ...s, corrupt: 'false' }, enchant)).toBeNull();
  expect(c.rows.filter((m) => m.slot === 'E')).toHaveLength(15);
  expect(
    c.rows.filter((m) => m.slot === 'E').every((m) => c.modifiers[m.modifierIndex!].tiers.length === 2),
  ).toBe(true);
  expect(c.rows.filter((m) => m.sourceLabel === 'Bloodmark')).toHaveLength(3);
  expect(c.stats['explicit.stat_3371943724']).toBeUndefined();
  expect(c.stats['explicit.stat_3945050822'].ru).toContain('Разложение');
  expect(c.rows.some((m) => m.slot === 'R')).toBe(false);
  expect(Object.values(c.stats).every((m) => /[а-яё]/i.test(m.ru))).toBe(true);
});
