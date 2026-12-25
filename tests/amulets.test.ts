import { it, expect } from 'vitest';
import { loadDatabase } from '../scripts/catalog';
import { blank, category, limitsFor } from '../src/catalog/availability';
import { analysis } from '../src/engine/analysis';
import { group, row } from '../src/engine/model';
import { rollBounds } from '../src/engine/variants';
import { decode, encode, query } from '../src/trade/codec';
import { examples } from '../src/ui/examples';

const { categories } = loadDatabase();
const c = category(categories, 'amulets');
const amulet = (base = '') => ({ ...blank(c.config), base });
const life = row('explicit.stat_3299347043');
const spirit = row('explicit.stat_3981240776');
const spells = row('explicit.stat_124131830');

it('round trips the amulet preset and every base without confusing identical ring IDs', async () => {
  const preset = examples(categories).amuletExample();
  const q = query(c, preset);
  expect(q.filters.type_filters.filters).toEqual({
    category: { option: 'accessory.amulet' },
    rarity: { option: 'rare' },
  });
  expect(q.stats[0].filters.map((f) => f.value.min)).toEqual([100, 30, 2]);
  expect(analysis(c, preset).notes).toEqual([]);
  expect(analysis(c, { ...preset, base: 'tenebrous' }).max).toBeNull();
  expect(c.config.bases).toHaveLength(23);
  for (const base of ['', ...c.config.bases.map((b) => b.id)]) {
    const state = { ...preset, base };
    const request = query(c, state);
    expect(request.type).toBe(c.config.bases.find((b) => b.id === base)?.name);
    if (base) expect(request.filters.type_filters.filters.category).toBeUndefined();
    const imported = await decode(categories, await encode(c, state));
    expect(imported.category).toBe('amulets');
    expect(imported.base).toBe(base);
    expect(query(c, imported)).toEqual(request);
  }
});

it('round trips each translated amulet stat and its bounds', async () => {
  expect(Object.keys(c.stats)).toHaveLength(157);
  for (const m of Object.values(c.stats)) {
    expect(m.ru).toMatch(/[а-яё]/i);
    const state = amulet(m.baseIds[0]);
    const filter = { ...row(m.id), lo: m.min ?? '', hi: m.max ?? '' };
    state.groups = [{ ...group(m.min === null ? 'and' : 'weight'), rows: [filter], auto: true }];
    const encoded = await encode(c, state);
    expect(query(c, await decode(categories, encoded))).toEqual(query(c, state));
  }
});

it('keeps innate rolls, explicit tiers and inverted requirements distinct', () => {
  const s = amulet('solar');
  const innate = row('implicit.stat_3981240776');
  expect(rollBounds(c, s, innate)).toEqual([10, 15]);
  expect(rollBounds(c, amulet('amber'), innate)).toBeNull();
  expect(rollBounds(c, amulet('enriched-crimson'), row('implicit.stat_836936635'))).toEqual([1.5, 3]);
  expect(rollBounds(c, amulet('enriched-bloodstone'), row('implicit.stat_983749596'))).toEqual([5, 7]);
  expect(rollBounds(c, s, spirit)).toEqual([30, 50]);
  s.properties = { itemLevel: { max: 45 }, quality: { min: 10 } };
  expect(rollBounds(c, s, spirit)).toEqual([30, 42]);
  expect(rollBounds(c, s, spells)).toEqual([1, 2]);
  s.groups = [{ ...group('weight'), rows: [spirit, innate] }];
  expect(analysis(c, s).max).toBe(57);
  const req = row('desecrated.stat_752930724', 2);
  expect(c.stats[req.id].en).toContain('reduced');
  s.groups = [{ ...group('weight'), rows: [{ ...req, lo: 11, hi: 14 }] }];
  expect(query(c, { ...s, properties: {} }).stats[0].filters[0].value).toEqual({
    min: -14,
    max: -11,
    weight: -2,
  });
});

it('respects rare affix limits for every special base and keeps the magic limit', () => {
  for (const [id, P, S] of [
    ['gold', 3, 3],
    ['dusk', 4, 2],
    ['gloam', 2, 4],
    ['penumbra', 5, 1],
    ['tenebrous', 1, 5],
    ['twisted', 2, 3],
    ['distorted', 3, 2],
    ['absent', 2, 2],
    ['lament', 2, 3],
    ['portent', 3, 2],
  ] as const) {
    const base = c.config.bases.find((b) => b.id === id)!;
    expect(limitsFor(c, base, 'rare')).toEqual({ P, S });
    expect(limitsFor(c, base, 'magic')).toEqual({ P: 1, S: 1 });
  }
  const s = amulet('absent');
  s.groups = [
    {
      ...group('count'),
      rows: [
        life,
        spirit,
        row('explicit.stat_1050105434'),
        spells,
        row('explicit.stat_4220027924'),
        row('explicit.stat_3372524247'),
        row('skill.archmage'),
      ],
    },
  ];
  expect(analysis(c, s).maxCount).toBe(5);
  expect(analysis(c, { ...s, rarity: 'magic' }).maxCount).toBe(3);
});

it('allows just one innate skill per amulet and one modifier per special source', () => {
  for (const [id, count] of [
    ['lament', 42],
    ['portent', 9],
    ['absent', 7],
  ] as const) {
    const s = amulet(id);
    const skills = c.rows.filter((m) => m.id.startsWith('skill.') && m.baseIds.includes(id));
    expect(skills).toHaveLength(count);
    s.groups = [{ ...group('count'), rows: skills.map((m) => row(m.id)) }];
    expect(analysis(c, s).maxCount).toBe(1);
  }
  const s = amulet('portent');
  const blink = row('skill.blink_reservation');
  expect(rollBounds(c, s, blink)).toEqual([1, 20]);
  expect(rollBounds(c, amulet('lament'), blink)).toBeNull();
  expect(c.stats['skill.mirage_archer'].en).toContain('Projected Mirage');
  expect(c.stats['skill.grim_bargain'].baseIds).toEqual(['portent']);
  s.groups = [
    { ...group('count'), rows: [blink, row('skill.mirage_archer')] },
    { ...group('count'), rows: [row('explicit.stat_1927418181'), row('explicit.stat_969061981')] },
    { ...group('count'), rows: [row('desecrated.stat_4283407333'), row('desecrated.stat_3655769732')] },
    { ...group('count'), rows: [row('enchant.stat_4283407333'), row('enchant.stat_4080418644')] },
  ];
  expect(analysis(c, s).info.map((x) => x.max)).toEqual([1, 1, 1, 1]);
  expect(analysis(c, { ...s, corrupt: 'false' }).max).toBeNull();
});
