import { it, expect } from 'vitest';
import { loadDatabase } from '../scripts/catalog';
import { blank, category, limitsFor } from '../src/catalog/availability';
import { analysis } from '../src/engine/analysis';
import { group, row } from '../src/engine/model';
import { rollBounds, balancedWeights } from '../src/engine/variants';
import { encode, query, decode } from '../src/trade/codec';
import { examples } from '../src/ui/examples';

const { categories } = loadDatabase();
const c = category(categories, 'rings');
const ring = (base = '') => ({ ...blank(c.config), base });
const stat = (id: number, weight = 1) => row('explicit.stat_' + id, weight);
const implicit = (id: number, weight = 1) => row('implicit.stat_' + id, weight);
const life = stat(3299347043),
  rarity = stat(3917489142);
const fire = stat(3372524247),
  cold = stat(4220027924),
  lightning = stat(1671376347);

it('loads real bases and keeps the Trade category, type, and ring-only filters separate', async () => {
  expect(c.config.bases).toHaveLength(24);
  expect(Object.keys(c.stats)).toHaveLength(104);
  const s = examples(categories).ringExample();
  const q = query(c, s);
  expect(q.type).toBeUndefined();
  expect(q.filters.type_filters.filters).toEqual({
    category: { option: 'accessory.ring' },
    rarity: { option: 'rare' },
  });
  expect(q.stats[1].value).toEqual({ min: 2 });
  expect(q.stats[1].filters.map((f) => f.value.min)).toEqual([30, 30, 30]);
  expect(analysis(c, s).maxCount).toBe(3);
  for (const base of c.config.bases) {
    const specific = { ...s, base: base.id };
    const request = query(c, specific);
    expect(request.type).toBe(base.name);
    expect(request.filters.type_filters.filters.category).toBeUndefined();
    const loaded = await decode(categories, await encode(c, specific));
    expect(loaded.category).toBe('rings');
    expect(loaded.base).toBe(base.id);
    expect(query(c, loaded)).toEqual(request);
  }
});

it('round trips every ring stat including implicit, desecrated and corrupted ones', async () => {
  for (const m of Object.values(c.stats)) {
    const s = ring(m.baseIds[0]);
    expect(m.ru).toMatch(/[а-яё]/i);
    s.groups = [{ ...group(m.min === null ? 'and' : 'weight'), rows: [row(m.id)], auto: true }];
    const encoded = await encode(c, s);
    expect(query(c, await decode(categories, encoded))).toEqual(query(c, s));
  }
});

it('uses the maximum ilvl for tiers and keeps quality and both bounds when importing', async () => {
  const s = ring('ruby');
  s.groups = [{ ...group('weight'), auto: true, rows: [life] }];
  s.properties = { itemLevel: { min: 45, max: 50 }, quality: { min: 0, max: 20 } };
  expect(rollBounds(c, s, life)).toEqual([10, 119]);
  expect(query(c, s).stats[0].value?.min).toBe(101.15);
  expect(query(c, s).filters.type_filters.filters).toEqual({
    rarity: { option: 'rare' },
    ilvl: { min: 45, max: 50 },
    quality: { min: 0, max: 20 },
  });
  const result = await decode(categories, await encode(c, s));
  expect(result.properties).toEqual(s.properties);
  expect(analysis(c, result).max).toBe(119);
  s.properties.itemLevel = { min: 54 };
  expect(rollBounds(c, s, life)).toEqual([10, 139]);
  for (const max of [0, -1, 'abc', 3.5]) {
    s.properties.itemLevel = { max };
    expect(() => query(c, s)).toThrow('Уровень предмета');
  }
});

it('uses the selected base slot limits without combining benefits of different rings', () => {
  const s = ring();
  const prefixes = [life, stat(1050105434), stat(3962278098), stat(3291658075), stat(2231156303)];
  const suffixes = [cold, fire, lightning, stat(2923486259), stat(4080418644)];
  for (const [id, p, t] of [
    ['ruby', 3, 3],
    ['dusk', 4, 2],
    ['gloam', 2, 4],
    ['penumbra', 5, 1],
    ['tenebrous', 1, 5],
  ] as const) {
    const base = c.config.bases.find((b) => b.id === id)!;
    expect(limitsFor(c, base, 'rare')).toEqual({ P: p, S: t });
    s.groups = [
      { ...group('count'), rows: prefixes },
      { ...group('count'), rows: suffixes },
    ];
    expect(analysis(c, { ...s, base: id }).info.map((x) => x.max)).toEqual([p, t]);
  }
  s.groups = [{ ...group('and'), rows: [...prefixes.slice(0, 4), ...suffixes.slice(0, 3)] }];
  expect(analysis(c, s).max).toBeNull();
  s.groups = [{ ...group('count'), rows: [...prefixes, ...suffixes] }];
  expect(analysis(c, s).maxCount).toBe(6);
  expect(analysis(c, { ...s, rarity: 'magic' }).maxCount).toBe(2);
});

it('keeps the built-in roll of each base and selects just one Two-Stone variant', () => {
  const q = implicit(2039822488);
  expect(rollBounds(c, ring('breach'), q)).toEqual([20, 20]);
  expect(rollBounds(c, ring('refined-breach'), q)).toEqual([25, 25]);
  expect(rollBounds(c, ring(), q)).toEqual([20, 25]);
  const s = ring('two-stone');
  s.groups = [
    { ...group('count'), rows: [implicit(2915988346), implicit(4277795662), implicit(3441501978)] },
  ];
  expect(analysis(c, s).maxCount).toBe(1);
  s.groups = [{ ...group('weight'), rows: [implicit(3372524247, -1)] }];
  expect(analysis(c, { ...s, base: 'ruby' }).max).toBe(-20);
  expect(analysis(c, { ...s, base: 'sapphire' }).errors.length).toBeGreaterThan(0);
  s.groups = [{ ...group('and'), rows: [implicit(3372524247), fire, cold, lightning] }];
  expect(analysis(c, { ...s, base: 'ruby' }).max).toBe(0);
});

it('accounts for hybrid affixes and shared prefix and suffix filters without charging twice', () => {
  const s = ring('gold');
  expect(c.stats[rarity.id].slot).toBe('PS');
  expect(rollBounds(c, s, rarity)).toEqual([6, 37]);
  const regen = stat(789117908),
    light = stat(1263695895);
  expect(rollBounds(c, s, regen)).toEqual([8, 91]);
  s.rarity = 'magic';
  s.groups = [
    { ...group('and'), rows: [{ ...light, lo: 15 }] },
    { ...group('weight'), rows: [regen] },
  ];
  expect(analysis(c, s).max).toBe(22);
  s.groups = [
    { ...group('and'), rows: [life] },
    { ...group('weight'), rows: [rarity] },
  ];
  expect(analysis(c, s).max).toBe(18);
});

it('averages added damage within each tier and uses half-point increments', () => {
  const s = ring('iron');
  const added = stat(4067062424);
  expect(rollBounds(c, s, added)).toEqual([1.5, 30.5]);
  expect(rollBounds(c, s, { ...added, lo: 1.6, hi: 1.9 })).toBeNull();
  expect(rollBounds(c, s, { ...added, lo: 1.6, hi: 2.1 })).toEqual([2, 2]);
  expect(rollBounds(c, s, implicit(3032590688))).toEqual([2.5, 2.5]);
  const g = { ...group('weight'), rows: [added, implicit(3032590688)], auto: true };
  s.groups = [g];
  expect(analysis(c, s).max).toBe(33);
  expect(balancedWeights(c, s, g)).toEqual([1, 12.2]);
  s.properties = { itemLevel: { max: 1 } };
  expect(analysis(c, s).max).toBe(4.5);
  expect(query(c, s).stats[0].value).toEqual({ min: 3.825 });
});

it('limits each special source, excludes corruption and preserves signed Bloodmark filters', async () => {
  const s = ring('ruby');
  s.groups = [
    { ...group('count'), rows: [stat(3419511257), stat(653358410)] },
    { ...group('count'), rows: [row('desecrated.stat_378817135'), row('desecrated.stat_538848803')] },
    { ...group('count'), rows: [row('enchant.stat_2154246560'), row('enchant.stat_4080418644')] },
  ];
  expect(analysis(c, s).info.map((x) => x.max)).toEqual([1, 1, 1]);
  expect(analysis(c, { ...s, corrupt: 'false' }).max).toBeNull();
  s.groups = [{ ...group('count'), rows: [stat(3482326075), row('desecrated.stat_3482326075')] }];
  expect(analysis(c, s).maxCount).toBe(1);
  s.groups = [{ ...group('weight'), rows: [{ ...stat(1427421137, 2), lo: 17, hi: 23 }] }];
  expect(query(c, s).stats[0].filters[0].value).toEqual({ min: -23, max: -17, weight: -2 });
  expect(analysis(c, s).max).toBe(46);
  expect(query(c, await decode(categories, await encode(c, s)))).toEqual(query(c, s));
});
