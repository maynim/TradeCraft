import { expect, it } from 'vitest';
import { loadDatabase } from '../scripts/catalog';
import { available, blank, candidates, category, exactRequirements } from '../src/catalog/availability';
import { analysis } from '../src/engine/analysis';
import { group, row } from '../src/engine/model';
import { rollBounds } from '../src/engine/variants';
import { decode, encode, query } from '../src/trade/codec';
import { examples } from '../src/ui/examples';

const { categories } = loadDatabase();
const c = category(categories, 'helmets');
const helmet = () => blank(c.config);
const minions = row('explicit.stat_2162097452');
const corruptedMinions = row('enchant.stat_2162097452');
const rage = row('explicit.stat_1181501418');

it('round trips the helmet category, requirements and total defences with minion skills', async () => {
  const example = examples(categories).helmetExample();
  const any = query(c, example);
  expect(any.filters.type_filters.filters).toEqual({
    category: { option: 'armour.helmet' },
    rarity: { option: 'rare' },
  });
  expect(any.filters.req_filters).toBeUndefined();
  expect(any.filters.equipment_filters.filters).toEqual({ es: { min: 150 } });
  expect(any.stats[0].filters.map((f) => [f.id, f.value.min])).toEqual([
    [minions.id, 2],
    ['explicit.stat_3299347043', 100],
  ]);
  const s = { ...example, requirements: { str: 'excluded', int: 'required' } as const };
  expect(candidates(c, s)).toHaveLength(52);
  expect(available(c, c.stats['explicit.stat_1062208444'], s)).toBe(false);
  expect(candidates(c, { ...s, requirements: exactRequirements([]) })).toHaveLength(6);
  expect(candidates(c, { ...s, requirements: exactRequirements(['str', 'dex', 'int']) })).toEqual([]);
  expect(query(c, s).filters.req_filters.filters).toEqual({ str: { max: 0 }, int: { min: 1 } });
  const imported = await decode(categories, await encode(c, s));
  expect(imported.category).toBe('helmets');
  expect(query(c, imported)).toEqual(query(c, s));
});

it('preserves every helmet name on import, including renamed and duplicate bases', async () => {
  expect(c.config.bases).toHaveLength(162);
  for (const b of c.config.bases) {
    expect(b.ru).toMatch(/[а-яё]/i);
    expect(b.armour).toBeDefined();
    const state = { ...helmet(), base: b.id };
    expect(query(c, state).type).toBe(b.name);
    expect((await decode(categories, await encode(c, state))).base).toBe(b.id);
  }
  const base = (name: string) => c.config.bases.find((b) => b.name === name);
  expect(base('Plumed Cap')?.armour).toEqual({ Evasion: 279 });
  expect(base('Runeforged Lace Hood')?.armour).toEqual({ Evasion: 84, Ward: 35 });
  expect(base('Runeforged Gladiatorial Helm')).toMatchObject({
    armour: { Armour: 86, Evasion: 78, Ward: 254 },
    alternateArmour: { Armour: 150, Evasion: 137, Ward: 65 },
  });
  expect(base('Grand Visage')).toBeUndefined();
  expect(Object.values(c.stats).every((m) => /[а-яё]/i.test(m.ru))).toBe(true);
});

it('filters Berserking affixes by tier and group without adding a rune requirement', async () => {
  const s = examples(categories).berserkingExample();
  const mods = c.rows.filter((m) => m.sourceLabel === 'berserking');
  expect(mods).toHaveLength(14);
  expect(mods.flatMap((m) => c.modifiers[m.modifierIndex!].tiers)).toHaveLength(30);
  expect(c.rows.some((m) => m.slot === 'R')).toBe(false);
  expect(rollBounds(c, { ...s, itemLevel: 44 }, rage)).toBeNull();
  expect(rollBounds(c, { ...s, itemLevel: 74 }, rage)).toEqual([4, 7]);
  expect(rollBounds(c, { ...s, itemLevel: 75 }, rage)).toEqual([4, 12]);
  expect(query(c, s).stats[0].filters).toEqual([
    { id: rage.id, value: { min: 10 }, disabled: false },
    { id: 'explicit.stat_3292710273', value: { min: 6 }, disabled: false },
  ]);
  expect(query(c, await decode(categories, await encode(c, s)))).toEqual(query(c, s));
  const glory = [row('explicit.stat_3143918757'), row('desecrated.stat_3143918757')];
  expect(analysis(c, { ...s, groups: [{ ...group('count'), rows: glory }] }).maxCount).toBe(1);
});

it('shows both Rage delay tiers but sends only the presence filter supported by Trade', () => {
  const delay = row('explicit.stat_3987691524');
  const s = helmet();
  s.groups = [{ ...group('and'), rows: [delay] }];
  expect(c.stats[delay.id].min).toBeNull();
  expect(query(c, s).stats[0].filters[0]).toEqual({ id: delay.id, value: {}, disabled: false });
  delay.lo = 3;
  expect(() => query(c, s)).toThrow('только проверка наличия');
});

it('keeps negative and positive Bloodmark curse durations in Trade direction', async () => {
  const curse = row('explicit.stat_1435748744');
  const s = helmet();
  expect(rollBounds(c, s, curse)).toEqual([-30, 50]);
  expect(rollBounds(c, { ...s, itemLevel: 64 }, curse)).toBeNull();
  s.groups = [{ ...group('weight'), rows: [{ ...curse, w: -1, lo: -20, hi: -5 }] }];
  expect(analysis(c, s).max).toBe(20);
  expect(query(c, s).stats[0].filters[0].value).toEqual({ weight: -1, min: -20, max: -5 });
  expect(query(c, await decode(categories, await encode(c, s)))).toEqual(query(c, s));
});

it('keeps helmet corruption separate from the suffix and enforces the upgrade restrictions', () => {
  const s = helmet();
  const spirit = row('enchant.stat_3981240776');
  expect(rollBounds(c, { ...s, itemLevel: 40 }, minions)).toEqual([1, 1]);
  expect(rollBounds(c, { ...s, itemLevel: 41 }, minions)).toEqual([1, 2]);
  expect(rollBounds(c, s, spirit)).toEqual([20, 50]);
  expect(rollBounds(c, s, { ...spirit, lo: 31, hi: 39 })).toBeNull();
  s.groups = [{ ...group('weight'), rows: [minions, corruptedMinions] }];
  expect(analysis(c, s).max).toBe(4);
  expect(analysis(c, { ...s, rarity: 'magic' }).max).toBe(3);
  expect(rollBounds(c, { ...s, corrupt: 'false' }, corruptedMinions)).toBeNull();
  expect(
    analysis(c, { ...s, groups: [{ ...group('count'), rows: [spirit, corruptedMinions] }] }).maxCount,
  ).toBe(1);
});
