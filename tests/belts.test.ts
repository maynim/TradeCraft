import { it, expect } from 'vitest';
import { loadDatabase } from '../scripts/catalog';
import { category, blank } from '../src/catalog/availability';
import { analysis } from '../src/engine/analysis';
import { group, row } from '../src/engine/model';
import { rollBounds } from '../src/engine/variants';
import { decode, encode, query } from '../src/trade/codec';
import { examples } from '../src/ui/examples';

const { categories } = loadDatabase();
const c = category(categories, 'belts');
const belt = (base = '') => ({ ...blank(c.config), base });
const slots = row('implicit.stat_1416292992');
const extraSlot = row('explicit.stat_554899692');
const armour = row('implicit.stat_809229260');

it('round trips the belt preset and every supported base', async () => {
  const preset = examples(categories).beltExample();
  const request = query(c, preset);
  expect(request.filters.type_filters.filters).toEqual({
    category: { option: 'accessory.belt' },
    rarity: { option: 'rare' },
  });
  expect(request.stats[0].filters.map((f) => [f.id, f.value.min])).toEqual([
    [slots.id, 2],
    ['explicit.stat_3299347043', 100],
  ]);
  expect(request.stats[1].value).toEqual({ min: 2 });
  expect(analysis(c, preset).notes).toEqual([]);
  expect(c.config.bases).toHaveLength(15);
  for (const base of ['', ...c.config.bases.map((b) => b.id)]) {
    const state = { ...preset, base };
    const q = query(c, state);
    expect(q.type).toBe(c.config.bases.find((b) => b.id === base)?.name);
    if (base) expect(q.filters.type_filters.filters.category).toBeUndefined();
    const imported = await decode(categories, await encode(c, state));
    expect(imported.category).toBe('belts');
    expect(imported.base).toBe(base);
    expect(query(c, imported)).toEqual(q);
  }
});

it('exports and imports every belt filter including named Bloodmark options', async () => {
  expect(Object.keys(c.stats)).toHaveLength(103);
  for (const m of Object.values(c.stats)) {
    expect(m.ru).toMatch(/[а-яё]/i);
    const state = belt(m.baseIds[0]);
    state.groups = [
      {
        ...group(m.min === null ? 'and' : 'weight'),
        auto: true,
        rows: [{ ...row(m.id), lo: m.min ?? '', hi: m.max ?? '' }],
      },
    ];
    const result = await decode(categories, await encode(c, state));
    expect(query(c, result)).toEqual(query(c, state));
  }
});

it('limits the second charm slot by item level and by base', () => {
  const s = belt();
  s.groups = [{ ...group('and'), rows: [{ ...slots, lo: 2 }] }];
  for (const { id } of c.config.bases) {
    const fixed = ['forking', 'invoking', 'sinew', 'stalking'].includes(id);
    const state = { ...s, base: id };
    expect(rollBounds(c, { ...state, itemLevel: 29 }, slots)).toEqual([1, 1]);
    expect(rollBounds(c, { ...state, itemLevel: 30 }, slots)).toEqual([1, fixed ? 1 : 2]);
    expect(rollBounds(c, { ...state, itemLevel: 85 }, slots)).toEqual([1, fixed ? 1 : 2]);
    expect(analysis(c, state).max === null).toBe(fixed);
  }
  s.properties = { itemLevel: { max: 29 } };
  expect(analysis(c, s).max).toBeNull();
  expect(query(c, s).filters.type_filters.filters.ilvl).toEqual({ max: 29 });
});

it('combines both mandatory implicits, one prefix and a separate Bloodmark suffix', () => {
  const s = belt('plate');
  s.rarity = 'magic';
  s.groups = [
    { ...group('and'), rows: [row('explicit.stat_3299347043'), extraSlot] },
    { ...group('weight'), rows: [armour, slots] },
  ];
  expect(analysis(c, s).max).toBe(182);
  s.groups[1].rows = [
    { ...armour, w: -1 },
    { ...slots, w: -1 },
  ];
  expect(analysis(c, s).max).toBe(-141);
  expect(rollBounds(c, belt('heavy'), armour)).toBeNull();
  s.groups = [{ ...group('weight'), rows: [extraSlot, slots] }];
  expect(analysis(c, s).max).toBe(3);
  expect(analysis(c, { ...s, base: 'forking' }).max).toBe(2);
});

it('treats each Legacy as a mutually exclusive name and respects affix exclusions across sources', () => {
  const legacies = c.rows.filter((m) => m.id.startsWith('explicit.stat_264262054|'));
  expect(legacies).toHaveLength(14);
  expect(legacies.every((m) => m.min === null && c.stats[m.id].arity === 0)).toBe(true);
  const s = belt('heavy');
  s.groups = [
    { ...group('count'), rows: [extraSlot, ...legacies.map((m) => row(m.id))] },
    { ...group('count'), rows: [row('explicit.stat_789117908'), row('desecrated.stat_789117908')] },
    { ...group('count'), rows: [row('enchant.stat_3299347043'), row('enchant.stat_4220027924')] },
  ];
  expect(analysis(c, s).info.map((x) => x.max)).toEqual([1, 1, 1]);
  expect(analysis(c, { ...s, corrupt: 'false' }).max).toBeNull();
  s.groups = [{ ...group('and'), rows: [row('explicit.stat_264262054|8')] }];
  expect(query(c, s).stats[0].filters[0]).toMatchObject({ id: 'explicit.stat_264262054|8', value: {} });
});

it('uses the updated flask values, averages damage and reverses reductions in Trade', () => {
  expect(rollBounds(c, belt('rawhide'), row('implicit.stat_821241191'))).toEqual([30, 40]);
  expect(rollBounds(c, belt('linen'), row('implicit.stat_2222186378'))).toEqual([30, 40]);
  expect(rollBounds(c, belt('fine'), row('implicit.stat_731781020'))).toEqual([0.25, 0.33]);
  expect(rollBounds(c, belt('forking'), row('implicit.stat_1754445556'))).toEqual([10.5, 15.5]);
  expect(rollBounds(c, belt(), row('explicit.stat_2881298780'))).toEqual([2, 185.5]);
  expect(rollBounds(c, belt(), row('desecrated.stat_287294012'))).toEqual([3, 3]);
  const s = belt('fine');
  s.groups = [{ ...group('weight'), rows: [{ ...row('desecrated.stat_1692879867', 2), lo: 22, hi: 28 }] }];
  expect(query(c, s).stats[0].filters[0].value).toEqual({ min: -28, max: -22, weight: -2 });
});
