import { expect, it } from 'vitest';
import { loadDatabase } from '../scripts/catalog';
import { available, blank, category } from '../src/catalog/availability';
import { analysis } from '../src/engine/analysis';
import { group, row } from '../src/engine/model';
import { rollBounds } from '../src/engine/variants';
import { decode, encode, query } from '../src/trade/codec';
import { examples } from '../src/ui/examples';

const { categories } = loadDatabase();
const c = category(categories, 'bows');
const bow = () => blank(c.config);
const physical = row('explicit.stat_1509134228');
const accuracy = row('explicit.stat_691932474');
const arrowChance = row('explicit.stat_2463230181');
const extraArrows = row('enchant.stat_3885405204');

it('sends final weapon filters independently of bow affixes and restores both', async () => {
  const { physicalBowExample, projectileBowExample } = examples(categories);
  const pdps = query(c, physicalBowExample());
  expect(pdps.type).toBeUndefined();
  expect(pdps.filters.type_filters.filters).toEqual({
    category: { option: 'weapon.bow' },
    rarity: { option: 'rare' },
  });
  expect(pdps.filters.equipment_filters.filters).toEqual({ pdps: { min: 400 }, aps: { min: 1.3 } });
  expect(pdps.stats).toEqual([{ type: 'and', filters: [] }]);
  const s = {
    ...projectileBowExample(),
    properties: {
      dps: { min: 400 },
      physicalDps: { min: 200 },
      elementalDps: { max: 250 },
      attackSpeed: { min: '1,25' },
      criticalChance: { min: 6.5 },
    },
  };
  const q = query(c, s);
  expect(q.filters.equipment_filters.filters).toEqual({
    dps: { min: 400 },
    pdps: { min: 200 },
    edps: { max: 250 },
    aps: { min: 1.25 },
    crit: { min: 6.5 },
  });
  expect(q.stats[0].filters.map((f) => [f.id, f.value.min])).toEqual([
    ['explicit.stat_1202301673', 3],
    [arrowChance.id, 100],
  ]);
  expect(query(c, await decode(categories, await encode(c, s)))).toEqual(q);
});

it('limits bases to 22 regular bows and preserves their English Trade names', async () => {
  expect(c.config.weaponHands).toBe(2);
  expect(new Set(c.config.bases.map((b) => b.name)).size).toBe(22);
  for (const b of c.config.bases) {
    expect(b.name).not.toMatch(/Runeforged|Protector|Twin Bow/);
    expect(b.ru).toMatch(/[а-яё]/i);
    expect(b.weapon!.PhysicalMin).toBeGreaterThan(0);
    expect(b.weapon!.PhysicalMax).toBeGreaterThan(b.weapon!.PhysicalMin);
    expect(b.weapon!.AttackRateBase).toBeGreaterThan(0);
    expect(b.weapon!.CritChanceBase).toBeGreaterThan(0);
    const s = { ...bow(), base: b.id };
    expect(query(c, s).type).toBe(b.name);
    expect((await decode(categories, await encode(c, s))).base).toBe(b.id);
  }
  expect(c.config.bases.find((b) => b.name === 'Fanatic Bow')?.weapon).toMatchObject({
    PhysicalMin: 45,
    PhysicalMax: 75,
    ChaosMin: 28,
    ChaosMax: 64,
    CritChanceBase: 6.5,
    AttackRateBase: 1.2,
  });
});

it('round trips every translated bow filter, including presence-only and reduced values', async () => {
  expect(c.rows).toHaveLength(76);
  expect(Object.keys(c.stats)).toHaveLength(73);
  for (const m of Object.values(c.stats)) {
    expect(m.ru).toMatch(/[а-яё]/i);
    const s = { ...bow(), base: m.baseIds[0] };
    s.groups = [{ ...group(m.min === null ? 'and' : 'weight'), auto: true, rows: [row(m.id)] }];
    expect(query(c, await decode(categories, await encode(c, s)))).toEqual(query(c, s));
  }
});

it('matches current base bonuses, including two effects of a single implicit', () => {
  const quality = row('implicit.stat_2039822488');
  const range = { ...row('implicit.stat_3398402065'), lo: 50 };
  const rain = row('implicit.stat_625824234');
  expect(c.stats[rain.id].baseIds).toEqual(['artillery-bow', 'obliterator-bow']);
  expect(c.stats[quality.id].baseIds).toEqual(['greatbow', 'warbow']);
  const s = { ...bow(), base: 'warbow', groups: [{ ...group('and'), rows: [quality, range] }] };
  expect(analysis(c, s).max).not.toBeNull();
  expect(query(c, s).stats[0].filters[1].value).toEqual({ max: -50 });
  expect(available(c, c.stats[rain.id], s)).toBe(false);
  s.base = '';
  s.groups[0].rows.push(rain);
  expect(analysis(c, s).max).toBeNull();
});

it('combines compatible physical prefixes, averages added damage and caps projectile tiers by iLvl', () => {
  const s = bow();
  const level = row('explicit.stat_1202301673');
  expect(rollBounds(c, s, physical)).toEqual([15, 258]);
  expect(rollBounds(c, { ...s, rarity: 'magic' }, physical)).toEqual([15, 179]);
  expect(rollBounds(c, s, accuracy)).toEqual([10, 910]);
  expect(rollBounds(c, s, row('explicit.stat_1940865751'))).toEqual([2.5, 52.5]);
  expect(rollBounds(c, { ...s, itemLevel: 80 }, level)).toEqual([1, 3]);
  expect(rollBounds(c, { ...s, itemLevel: 81 }, level)).toEqual([1, 4]);
  expect(rollBounds(c, { ...s, itemLevel: 81 }, arrowChance)).toEqual([25, 150]);
  expect(rollBounds(c, { ...s, itemLevel: 82 }, arrowChance)).toEqual([25, 200]);
  expect(rollBounds(c, s, { ...arrowChance, lo: 51, hi: 74 })).toBeNull();
  const prefix = { ...group('and'), rows: [accuracy, row('explicit.stat_1940865751')] };
  const weight = { ...group('weight'), rows: [physical] };
  expect(analysis(c, { ...s, groups: [prefix, weight] }).max).toBe(258);
});

it('only enables current Destruction suffixes and keeps the rune out of the generated query', () => {
  const s = bow();
  const mod = row('explicit.stat_1335369947');
  expect(c.rows.filter((m) => m.sourceLabel === 'destruction')).toHaveLength(7);
  expect(c.stats['explicit.stat_2393315299']).toBeUndefined();
  expect(c.stats['explicit.stat_363924732']).toBeUndefined();
  expect(rollBounds(c, { ...s, itemLevel: 64 }, mod)).toBeNull();
  expect(rollBounds(c, { ...s, itemLevel: 65 }, mod)).toEqual([10, 15]);
  s.groups[0].rows = [mod];
  expect(query(c, s).stats[0].filters.map((f) => f.id)).toEqual([mod.id]);
});

it('separates bow implicits, suffixes and rare corruption upgrades and enforces source limits', () => {
  const s = { ...bow(), base: 'gemini-bow' };
  const implicit = row('implicit.stat_2463230181');
  expect(rollBounds(c, s, implicit)).toEqual([50, 50]);
  expect(rollBounds(c, s, extraArrows)).toEqual([1, 2]);
  expect(rollBounds(c, { ...s, rarity: 'magic' }, extraArrows)).toEqual([1, 1]);
  expect(rollBounds(c, { ...s, corrupt: 'false' }, extraArrows)).toBeNull();
  s.groups[0].rows = [implicit, arrowChance, extraArrows];
  expect(analysis(c, s).max).not.toBeNull();
  s.groups[0].rows.push(row('enchant.stat_210067635'));
  expect(analysis(c, s).max).toBeNull();
  const poison = row('explicit.stat_3954735777');
  expect(rollBounds(c, s, poison)).toEqual([100, 100]);
  s.groups[0].rows = [poison, row('explicit.stat_784771706')];
  expect(analysis(c, s).max).toBeNull();
  s.groups[0].rows = [row('desecrated.stat_1200678966'), row('desecrated.stat_1840985759')];
  expect(analysis(c, s).max).toBeNull();
});
