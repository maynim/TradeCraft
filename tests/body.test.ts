import { expect, it } from 'vitest';
import { loadDatabase } from '../scripts/catalog';
import {
  available,
  blank,
  candidates,
  category,
  commonRequirements,
  exactRequirements,
} from '../src/catalog/availability';
import { analysis } from '../src/engine/analysis';
import { group, row } from '../src/engine/model';
import { rollBounds } from '../src/engine/variants';
import { decode, encode, query } from '../src/trade/codec';
import { examples } from '../src/ui/examples';

const { categories } = loadDatabase();
const c = category(categories, 'body');
const body = () => blank(c.config);
const life = row('explicit.stat_3299347043');
const spirit = row('explicit.stat_3981240776');
const soul = row('explicit.stat_1416406066');
const count = (...ids: string[]) => ({ ...group('count'), rows: ids.map((id) => row(id)) });

it('round trips chest armour, attributes and total defences without imposing a base', async () => {
  const example = examples(categories).bodyExample();
  const any = query(c, example);
  expect(any.filters.type_filters.filters).toEqual({
    category: { option: 'armour.chest' },
    rarity: { option: 'rare' },
  });
  expect(any.type).toBeUndefined();
  expect(any.filters.req_filters).toBeUndefined();
  expect(any.filters.equipment_filters.filters).toEqual({ ar: { min: 1000 } });
  expect(any.stats[0].filters.map((f) => [f.id, f.value.min])).toEqual([
    [life.id, 180],
    [spirit.id, 50],
  ]);
  const s = {
    ...example,
    requirements: { str: 'excluded', int: 'required' } as const,
    properties: { evasion: { min: 180 }, energyShield: { min: 150 }, ward: { max: 100 } },
  };
  expect(candidates(c, s)).toHaveLength(70);
  expect(candidates(c, { ...s, requirements: exactRequirements([]) })).toHaveLength(12);
  expect(candidates(c, { ...s, requirements: exactRequirements(['str', 'dex', 'int']) })).toHaveLength(5);
  expect(
    available(c, c.stats['explicit.stat_1062208444'], { ...s, requirements: exactRequirements(['int']) }),
  ).toBe(false);
  const q = query(c, s);
  expect(q.filters.req_filters.filters).toEqual({ str: { max: 0 }, int: { min: 1 } });
  expect(q.filters.equipment_filters.filters).toEqual({
    ev: { min: 180 },
    es: { min: 150 },
    ward: { max: 100 },
  });
  const imported = await decode(categories, await encode(c, s));
  expect(imported.category).toBe('body');
  expect(query(c, imported)).toEqual(q);
});

it('preserves every Trade name and handles variants with different attributes or defences', async () => {
  const bases = c.config.bases;
  expect(new Set(bases.map((b) => b.id)).size).toBe(224);
  expect(new Set(bases.map((b) => b.name)).size).toBe(218);
  expect(bases.find((b) => b.name === 'Ascetic Garb')).toMatchObject({
    armour: { Evasion: 176, EnergyShield: 57 },
    alternateArmour: { Evasion: 197, EnergyShield: 63 },
  });
  for (const b of bases) {
    expect(b.ru).toMatch(/[а-яё]/i);
    expect(b.armour).toBeDefined();
    const state = { ...body(), base: b.id };
    const restored = await decode(categories, await encode(c, state));
    expect(query(c, restored).type).toBe(b.name);
    expect(candidates(c, restored).some((candidate) => candidate.id === b.id)).toBe(true);
  }
});

it('round trips every chest filter, including rolls and presence-only modifiers', async () => {
  expect(c.rows).toHaveLength(245);
  expect(Object.keys(c.stats)).toHaveLength(185);
  for (const m of Object.values(c.stats)) {
    expect(m.ru).toMatch(/[а-яё]/i);
    const state = { ...body(), base: m.baseIds[0] };
    state.groups = [{ ...group(m.min === null ? 'and' : 'weight'), auto: true, rows: [row(m.id)] }];
    expect(query(c, await decode(categories, await encode(c, state)))).toEqual(query(c, state));
  }
});

it('combines innate Spirit, the normal prefix and Soul without requiring a rune filter', async () => {
  const s = examples(categories).soulExample();
  expect(c.rows.filter((m) => m.sourceLabel === 'soul')).toHaveLength(34);
  expect(c.rows.some((m) => m.slot === 'R')).toBe(false);
  expect(rollBounds(c, { ...s, itemLevel: 64 }, soul)).toBeNull();
  expect(rollBounds(c, { ...s, itemLevel: 65 }, soul)).toEqual([1, 15]);
  expect(rollBounds(c, s, spirit)).toEqual([1, 85]);
  expect(query(c, s).stats[0].filters.map((f) => [f.id, f.value.min])).toEqual([
    ['implicit.stat_3981240776', 25],
    [spirit.id, 55],
    [soul.id, 10],
  ]);
  expect(analysis(c, s).max).not.toBeNull();
  expect(query(c, await decode(categories, await encode(c, s)))).toEqual(query(c, s));
});

it('keeps competing hybrid prefixes and ailment suffixes exclusive', () => {
  const weighted = { ...group('weight'), rows: [life] };
  const needSpirit = { ...group('and'), rows: [{ ...spirit, lo: 62 }] };
  expect(analysis(c, { ...body(), groups: [weighted] }).max).toBe(299);
  expect(analysis(c, { ...body(), groups: [weighted, needSpirit] }).max).toBe(250);
  const ailments = count(
    'explicit.stat_1692879867',
    'explicit.stat_986397080',
    'explicit.stat_3301100256',
    'explicit.stat_548070846',
  );
  ailments.rows[0].lo = 40;
  const s = { ...body(), groups: [ailments] };
  expect(analysis(c, s).maxCount).toBe(1);
  expect(query(c, s).stats[0].filters[0].value).toEqual({ max: -40 });
  expect(rollBounds(c, s, row('explicit.stat_2881298780'))).toEqual([2, 185.5]);
});

it('combines only implicits from the same variant under a shared Trade name', async () => {
  const resist = count('implicit.stat_3372524247', 'implicit.stat_4220027924', 'implicit.stat_1671376347');
  expect(analysis(c, { ...body(), groups: [resist] }).maxCount).toBe(1);
  const corrupted = count(
    'implicit.stat_2251279027',
    'implicit.stat_4169430079',
    'implicit.stat_3100523498',
    'implicit.stat_4004011170',
  );
  const s = { ...body(), base: 'runeforged-sacrificial-regalia', groups: [corrupted] };
  const restored = await decode(categories, await encode(c, s));
  const variants = candidates(c, restored);
  expect(variants).toHaveLength(4);
  expect(commonRequirements(variants)).toEqual({});
  expect(analysis(c, restored).maxCount).toBe(2);
});

it('limits ring modifiers to Grasping Mail and separates upgraded corruptions', () => {
  const implicit = count('implicit.stat_129891052', 'implicit.stat_254952842');
  const s = { ...body(), base: 'grasping-mail', groups: [implicit] };
  expect(analysis(c, s).maxCount).toBe(2);
  expect(c.rows.filter((m) => m.sourceLabel === 'grasping')).toHaveLength(37);
  const spells = c.stats['explicit.stat_124131830'];
  expect(available(c, spells, s)).toBe(true);
  expect(available(c, spells, { ...s, base: 'sacrificial-regalia' })).toBe(false);
  const damage = row('enchant.stat_2154246560');
  const hp = row('enchant.stat_3299347043');
  const magic = { ...s, rarity: 'magic' };
  expect(rollBounds(c, s, damage)).toEqual([40, 60]);
  expect(rollBounds(c, magic, damage)).toBeNull();
  expect(available(c, c.stats[damage.id], magic)).toBe(false);
  expect(analysis(c, { ...magic, groups: [count(damage.id)] }).errors.join()).toContain('только на редких');
  expect(rollBounds(c, s, hp)).toEqual([30, 160]);
  expect(rollBounds(c, magic, hp)).toEqual([30, 40]);
  expect(rollBounds(c, s, { ...hp, lo: 41, hi: 119 })).toBeNull();
  expect(rollBounds(c, { ...s, corrupt: 'false' }, damage)).toBeNull();
});
