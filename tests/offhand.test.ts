import { expect, it } from 'vitest';
import { loadDatabase } from '../scripts/catalog';
import { available, blank, candidates, category } from '../src/catalog/availability';
import { analysis } from '../src/engine/analysis';
import { group, row } from '../src/engine/model';
import { rollBounds } from '../src/engine/variants';
import { decode, encode, query } from '../src/trade/codec';
import { examples } from '../src/ui/examples';

const { categories } = loadDatabase();
const shields = category(categories, 'shields'),
  foci = category(categories, 'foci');
const shield = (family = 'regular') => ({ ...blank(shields.config), family });
const { shieldExample, bucklerExample, focusExample } = examples(categories);

it.each([
  ['regular', 'armour.shield', 162],
  ['tower', 'armour.towershield', 43],
  ['crest', 'armour.crestshield', 39],
  ['targe', 'armour.targe', 39],
  ['bucklers', 'armour.buckler', 41],
] as const)('preserves %s without inferring the subtype from shared stats', async (family, trade, count) => {
  const s = shield(family);
  expect(candidates(shields, s)).toHaveLength(count);
  const q = query(shields, s);
  expect(q.type).toBeUndefined();
  expect(q.filters.type_filters.filters).toEqual({ category: { option: trade }, rarity: { option: 'rare' } });
  expect(await decode(categories, await encode(shields, s))).toMatchObject({
    category: 'shields',
    base: '',
    family,
  });
});

it('round trips every supported off-hand base and filter, including pair-only and skill stats', async () => {
  for (const c of [shields, foci]) {
    expect(c.config.offHand).toBe(true);
    expect(new Set(c.config.bases.map((b) => b.name)).size).toBe(c.config.bases.length);
    for (const b of c.config.bases) {
      expect(b.name).not.toMatch(/Runemastered|Golden Flame|Glacial Fortress|Venerable Defender/);
      expect(b.ru).toMatch(/[а-яё]/i);
      expect(b.armour).toBeDefined();
      if (c === shields) expect(b.armour!.BlockChance).toBeGreaterThan(0);
      if (b.name.startsWith('Runeforged')) expect(b.armour!.Ward).toBeGreaterThan(0);
      const s = { ...blank(c.config), family: b.family, base: b.id };
      expect(query(c, s).type).toBe(b.name);
      expect(await decode(categories, await encode(c, s))).toMatchObject({
        category: c.config.id,
        base: b.id,
        family: b.family,
      });
    }
    for (const m of Object.values(c.stats)) {
      expect(m.ru).toMatch(/[а-яё]/i);
      const b = c.config.bases.find((b) => b.id === m.baseIds[0])!;
      const s = {
        ...blank(c.config),
        base: b.id,
        family: b.family,
        groups: [{ ...group(m.min === null ? 'and' : 'weight'), auto: true, rows: [row(m.id)] }],
      };
      expect(query(c, await decode(categories, await encode(c, s)))).toEqual(query(c, s));
    }
  }
});

it('sends final block and defences separately from affix rolls', async () => {
  const tower = shieldExample(),
    buckler = bucklerExample(),
    focus = focusExample();
  expect(query(shields, tower).filters.equipment_filters.filters).toEqual({
    block: { min: 30 },
    ar: { min: 300 },
  });
  expect(query(shields, buckler).filters.equipment_filters.filters).toEqual({
    block: { min: 24 },
    ev: { min: 250 },
  });
  expect(query(foci, focus).filters.equipment_filters.filters).toEqual({ es: { min: 140 } });
  expect(query(foci, focus).filters.type_filters.filters.category.option).toBe('armour.focus');
  expect(foci.config.properties?.blockChance).toBeUndefined();
  tower.groups[0].rows.push({ ...row('explicit.stat_2481353198'), lo: 20 });
  expect(query(shields, tower).stats[0].filters[1].value).toEqual({ min: 20 });
  for (const [c, s] of [
    [shields, tower],
    [shields, buckler],
    [foci, focus],
  ] as const) {
    expect(analysis(c, s).max).not.toBeNull();
    expect(query(c, await decode(categories, await encode(c, s)))).toEqual(query(c, s));
  }
  expect(() => query(shields, { ...tower, properties: { blockChance: { min: 27, max: 22 } } })).toThrow();
});

it('uses the right skill and defence tiers for each shield class', () => {
  const can = (family: string, id: string) => available(shields, shields.stats[id], shield(family));
  for (const family of ['tower', 'crest', 'targe', 'bucklers']) {
    const parries = family === 'targe' || family === 'bucklers';
    expect(can(family, 'skill.shield_block')).toBe(!parries);
    expect(can(family, 'skill.parry')).toBe(parries);
    expect(can(family, 'desecrated.stat_3401186585')).toBe(parries);
    expect(can(family, 'explicit.stat_3771516363')).toBe(family === 'tower');
    expect(can(family, 'explicit.stat_2901986750')).toBe(family === 'crest');
  }
  const armour = row('explicit.stat_3484657501');
  expect(rollBounds(shields, shield(), armour)).toEqual([9, 277]);
  expect(rollBounds(shields, shield('tower'), armour)).toEqual([16, 277]);
  expect(rollBounds(shields, shield('crest'), armour)).toEqual([9, 149]);
  expect(rollBounds(shields, shield('bucklers'), armour)).toBeNull();
  const s = shield();
  s.groups[0].rows = [row('skill.parry'), row('skill.shield_block')];
  expect(analysis(shields, s).max).toBeNull();
  s.groups[0].rows = [row('skill.parry'), row('implicit.stat_955611304')];
  expect(analysis(shields, s).max).not.toBeNull();
  expect(shields.stats['implicit.stat_955611304'].baseIds).toEqual(['runeforged-soaring-targe']);
  const ornate = shields.config.bases.find((b) => b.id === 'ornate-buckler')!;
  expect([ornate.armour!.Evasion, ornate.alternateArmour!.Evasion]).toEqual([124, 148]);
});

it('handles block upgrades, hybrid rolls and exclusions between special sources', () => {
  const s = shield('tower');
  const enchant = row('enchant.stat_2481353198');
  expect(rollBounds(shields, s, enchant)).toEqual([10, 30]);
  expect(rollBounds(shields, { ...s, rarity: 'magic' }, enchant)).toEqual([10, 15]);
  expect(rollBounds(shields, { ...s, corrupt: 'false' }, enchant)).toBeNull();
  expect(rollBounds(shields, { ...s, itemLevel: 64 }, row('explicit.stat_2481353198'))).toEqual([15, 24]);
  expect(rollBounds(shields, s, row('explicit.stat_2881298780'))).toEqual([2, 185.5]);
  const taken = row('desecrated.stat_3694078435');
  expect(rollBounds(shields, s, taken)).toEqual([8, 15]);
  s.groups[0].rows = [taken, row('desecrated.stat_321970274')];
  expect(analysis(shields, s).max).not.toBeNull();
  s.groups[0].rows = [row('explicit.stat_480796730'), row('desecrated.stat_480796730')];
  expect(analysis(shields, s).max).toBeNull();
  s.groups[0].rows = [row('explicit.stat_480796730'), row('enchant.stat_480796730')];
  expect(analysis(shields, s).max).not.toBeNull();
});

it('distinguishes focus hybrids, natural affixes and crafts', () => {
  const s = blank(foci.config);
  expect(foci.config.bases).toHaveLength(43);
  expect(foci.config.bases.find((b) => b.name === 'Radiant Focus')?.armour?.EnergyShield).toBe(51);
  expect(rollBounds(foci, s, row('explicit.stat_2891184298'))).toEqual([9, 31]);
  expect(rollBounds(foci, { ...s, rarity: 'magic' }, row('explicit.stat_2891184298'))).toEqual([9, 27]);
  expect(rollBounds(foci, s, row('explicit.stat_4015621042'))).toEqual([6, 142]);
  s.groups[0].rows = [row('explicit.stat_124131830'), row('desecrated.stat_2162097452')];
  expect(analysis(foci, s).max).toBeNull();
});

it('rejects a conflicting Trade category and exact base', async () => {
  const q = {
    type: 'Leather Buckler',
    filters: { type_filters: { filters: { category: { option: 'armour.crestshield' } } } },
  };
  await expect(
    decode(
      categories,
      'https://pathofexile2.com/trade/search/poe2/Standard?q=' + encodeURIComponent(JSON.stringify(q)),
    ),
  ).rejects.toThrow('сочетание базы и категории');
});
