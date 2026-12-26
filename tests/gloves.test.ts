import { it, expect } from 'vitest';
import { loadDatabase } from '../scripts/catalog';
import {
  available,
  blank,
  calculationBases,
  candidates,
  category,
  exactRequirements,
} from '../src/catalog/availability';
import { attributes } from '../src/catalog/model';
import { migrate } from '../src/storage/state';
import { analysis } from '../src/engine/analysis';
import { group, row } from '../src/engine/model';
import { rollBounds } from '../src/engine/variants';
import { decode, encode, query } from '../src/trade/codec';
import { examples } from '../src/ui/examples';

const { categories } = loadDatabase();
const c = category(categories, 'gloves');
const gloves = (base = '') => ({ ...blank(c.config), base });
const stat = (id: number) => row('explicit.stat_' + id);
const life = stat(3299347043),
  armour = stat(1062208444),
  es = stat(4015621042);

it('matches only the requested attributes and round trips all glove groups without a base name', async () => {
  const yes = { min: 1 },
    no = { max: 0 };
  const groups = [
    ['str', 28, yes, no, no],
    ['dex', 28, no, yes, no],
    ['int', 28, no, no, yes],
    ['str-dex', 24, yes, yes, no],
    ['str-int', 24, yes, no, yes],
    ['dex-int', 24, no, yes, yes],
    ['none', 6, no, no, no],
  ] as const;
  const ids = new Set<string>();
  for (const [requirements, count, str, dex, int] of groups) {
    const state = migrate(categories, { ...examples(categories).gloveExample(), requirements });
    const bases = candidates(c, state);
    expect(bases).toHaveLength(count);
    for (const b of bases) ids.add(b.id);
    expect(calculationBases(c, state)).toHaveLength(requirements === 'none' ? 3 : 1);
    const q = query(c, state);
    expect(q.type).toBeUndefined();
    expect(q.filters.type_filters.filters.category.option).toBe('armour.gloves');
    expect(q.filters.req_filters.filters).toEqual({ str, dex, int });
    const imported = await decode(categories, await encode(c, state));
    expect(imported.requirements).toEqual(state.requirements);
    expect(imported.base).toBe('');
    expect(query(c, imported)).toEqual(q);
  }
  expect(ids.size).toBe(c.config.bases.length);
  expect(query(c, gloves()).filters.req_filters).toBeUndefined();
  expect(available(c, c.stats[es.id], { ...gloves(), requirements: exactRequirements(['int']) })).toBe(true);
  expect(available(c, c.stats[es.id], { ...gloves(), requirements: exactRequirements(['dex', 'int']) })).toBe(
    false,
  );
  expect(
    rollBounds(c, { ...gloves(), requirements: exactRequirements(['str', 'dex']) }, stat(3484657501)),
  ).toEqual([9, 85]);
});

it('round trips all supported combinations and rejects triple attribute gloves', async () => {
  const choices = ['required', 'excluded', 'any'] as const;
  for (const str of choices)
    for (const dex of choices)
      for (const int of choices) {
        const state = gloves();
        const filters: Record<string, object> = {};
        for (const k of attributes) {
          const rule = { str, dex, int }[k];
          if (rule === 'any') continue;
          (state.requirements ??= {})[k] = rule;
          filters[k] = rule === 'required' ? { min: 1 } : { max: 0 };
        }
        if (str === 'required' && dex === 'required' && int === 'required') {
          expect(candidates(c, state)).toHaveLength(0);
          expect(() => query(c, state)).toThrow('Нет доступных баз');
          continue;
        }
        const q = query(c, state);
        expect(q.filters.req_filters?.filters ?? {}).toEqual(filters);
        const imported = await decode(categories, await encode(c, state));
        expect(imported.requirements).toEqual(state.requirements);
        const matches = candidates(c, imported);
        expect(matches.length).toBeGreaterThan(0);
        for (const base of c.config.bases) {
          const expected = attributes.every((k) => {
            const rule = { str, dex, int }[k];
            return rule === 'any' || (rule === 'required') === base.requirements!.includes(k);
          });
          expect(matches.includes(base)).toBe(expected);
        }
      }
});

it('allows INT or DEX/INT while excluding STR in both the catalog and the optimiser', () => {
  const s = gloves();
  s.requirements = { str: 'excluded', int: 'required' };
  expect(candidates(c, s)).toHaveLength(52);
  expect(calculationBases(c, s)).toHaveLength(2);
  expect(query(c, s).filters.req_filters.filters).toEqual({ str: { max: 0 }, int: { min: 1 } });
  expect(available(c, c.stats[stat(3321629045).id], s)).toBe(false);
  const hybrid = stat(1999113824);
  s.groups = [{ ...group('count'), rows: [es, hybrid] }];
  expect(analysis(c, s).maxCount).toBe(1);
});

it('does not silently replace exact bases or custom attribute limits with a wider search', async () => {
  const state = { ...gloves(), requirements: exactRequirements(['int']) };
  expect(() => query(c, { ...state, base: 'adorned-gloves' })).toThrow();
  expect(() => migrate(categories, { ...state, requirements: 'unknown' })).toThrow();
  const q = query(c, state);
  const importQuery = () =>
    decode(
      categories,
      'https://pathofexile2.com/trade/search/poe2/Standard?q=' + encodeURIComponent(JSON.stringify(q)),
    );
  q.filters.req_filters.filters.int.min = 50;
  await expect(importQuery()).rejects.toThrow('границы требований');
  q.filters.req_filters.filters.int = { max: 5 };
  await expect(importQuery()).rejects.toThrow('границы требований');
});

it('round trips the gloves preset and selects the exact Trade name of every base', async () => {
  const preset = examples(categories).gloveExample();
  const q = query(c, preset);
  expect(q.filters.type_filters.filters).toEqual({
    category: { option: 'armour.gloves' },
    rarity: { option: 'rare' },
  });
  expect(q.stats[0].filters.map((f) => f.value.min)).toEqual([100, 12, 15]);
  expect(analysis(c, preset).max).not.toBeNull();
  expect(query(c, await decode(categories, await encode(c, preset)))).toEqual(q);
  expect(c.config.bases).toHaveLength(162);
  expect(c.config.bases.filter((b) => b.armour?.Ward)).toHaveLength(75);
  for (const base of c.config.bases) {
    const state = { ...preset, base: base.id };
    expect(base.ru).toMatch(/[а-яё]/i);
    expect(Object.values(base.armour!).every((v) => v > 0)).toBe(true);
    const request = query(c, state);
    expect(request.type).toBe(base.name);
    expect(request.filters.type_filters.filters.category).toBeUndefined();
    const imported = await decode(categories, await encode(c, state));
    expect(imported.category).toBe('gloves');
    expect(imported.base).toBe(base.id);
    expect(query(c, imported)).toEqual(request);
  }
});

it('uses current armour values and preserves separate final defence filters', async () => {
  const b = c.config.bases.find((b) => b.id === 'runeforged-destroyer-mitts')!;
  expect(b.armour).toEqual({ Armour: 141, Ward: 48 });
  expect(query(c, gloves(b.id)).type).toBe('Runeforged Destroyer Mitts');
  const state = gloves('runeforged-adherent-cuffs');
  state.properties = {
    itemLevel: { min: 65, max: 82 },
    quality: { min: 10 },
    armour: { min: 20 },
    evasion: { max: 90 },
    energyShield: { min: 10, max: 75 },
    ward: { min: 100 },
  };
  const request = query(c, state);
  expect(request.filters.equipment_filters.filters).toEqual({
    ar: { min: 20 },
    ev: { max: 90 },
    es: { min: 10, max: 75 },
    ward: { min: 100 },
  });
  expect(request.filters.type_filters.filters.ilvl).toEqual({ min: 65, max: 82 });
  expect(request.filters.type_filters.filters.quality).toEqual({ min: 10 });
  expect((await decode(categories, await encode(c, state))).properties).toEqual(state.properties);
  for (const min of [-1, 0.5, 'x', 76]) {
    state.properties.energyShield.min = min;
    expect(() => query(c, state)).toThrow('Энерг. щит');
  }
});

it('matches affixes to defence tags and never combines benefits from incompatible bases', () => {
  const supports = (base: string, id: string) => available(c, c.stats[id], gloves(base));
  expect(calculationBases(c, gloves())).toHaveLength(6);
  expect(supports('stocky-mitts', armour.id)).toBe(true);
  expect(supports('stocky-mitts', es.id)).toBe(false);
  expect(supports('runeforged-torn-gloves', es.id)).toBe(true);
  expect(supports('suede-bracers', stat(124859000).id)).toBe(true);
  expect(supports('adherent-cuffs', stat(3321629045).id)).toBe(true);
  expect(c.stats[stat(3523867985).id]).toBeUndefined();
  expect(category(categories, 'body').stats[stat(3523867985).id]).toBeDefined();
  const state = gloves();
  state.groups = [{ ...group('count'), rows: [armour, es, stat(124859000)] }];
  expect(analysis(c, state).maxCount).toBe(1);
  state.groups = [{ ...group('and'), rows: [armour, es] }];
  expect(analysis(c, state).max).toBeNull();
});

it('scores a paired prefix once and sums individual and hybrid life rolls', () => {
  const state = gloves('stocky-mitts');
  expect(rollBounds(c, state, life)).toEqual([7, 208]);
  expect(rollBounds(c, state, armour)).toEqual([6, 142]);
  state.groups = [{ ...group('weight'), rows: [life, armour] }];
  expect(analysis(c, state).max).toBe(350);
  state.rarity = 'magic';
  state.groups = [
    { ...group('and'), rows: [{ ...armour, lo: 40 }] },
    { ...group('weight'), rows: [life] },
  ];
  expect(analysis(c, state).max).toBe(49);
  expect(analysis(c, { ...state, itemLevel: 7 }).max).toBeNull();
});

it('limits the same flat armour filter to the prefixes of each base', () => {
  const flat = stat(3484657501);
  expect(rollBounds(c, gloves('stocky-mitts'), flat)).toEqual([16, 190]);
  expect(rollBounds(c, gloves('adherent-cuffs'), flat)).toEqual([9, 85]);
  expect(rollBounds(c, gloves(), flat)).toEqual([9, 190]);
});

it('exports the projectile suffix alone while preserving explicit rune requirements from old links', async () => {
  const projectile = stat(1202301673);
  const rune = row('rune.stat_201332984');
  const state = gloves();
  const example = examples(categories).projectileExample();
  const suffix = c.stats[projectile.id];
  expect(suffix.sourceLabel).toBe('marksman');
  expect(suffix.slot).toBe('S');
  expect(suffix.baseIds).toHaveLength(c.config.bases.length);
  expect(rollBounds(c, { ...state, itemLevel: 44 }, projectile)).toBeNull();
  expect(rollBounds(c, { ...state, itemLevel: 64 }, projectile)).toEqual([1, 1]);
  expect(rollBounds(c, { ...state, itemLevel: 65 }, projectile)).toEqual([1, 2]);
  expect(query(c, example).stats[0].filters).toEqual([
    { id: projectile.id, value: { min: 2 }, disabled: false },
  ]);
  state.rarity = 'magic';
  state.groups = [{ ...group('and'), rows: [rune, { ...projectile, lo: 2 }] }];
  expect(analysis(c, state).notes).toEqual([]);
  const q = query(c, state);
  expect(q.stats[0].filters[0]).toEqual({ id: rune.id, value: {}, disabled: false });
  expect(query(c, await decode(categories, await encode(c, state)))).toEqual(q);
  state.groups[0].rows.push(stat(681332047));
  expect(analysis(c, state).notes.join(' ')).toContain('Нет подходящей комбинации');
});

it('keeps separate rune sources and keeps both signed Decay variants in one suffix', () => {
  const rows = (tag: string) => c.rows.filter((r) => r.sourceLabel === tag);
  expect(c.rows.some((r) => r.slot === 'R')).toBe(false);
  expect(rows('marksman')).toHaveLength(12);
  expect(rows('decay')).toHaveLength(14);
  expect(c.stats['rune.stat_2547063279'].sourceLabel).toBe('decay');
  expect(
    c.rows.filter((m) => m.id === stat(587431675).id).map((m) => c.modifiers[m.modifierIndex!].tiers.length),
  ).toEqual([5, 3]);
  const speed = stat(1570501432);
  expect(rollBounds(c, gloves(), speed)).toEqual([-25, 25]);
  expect(rollBounds(c, gloves(), { ...speed, lo: -14, hi: 14 })).toBeNull();
  const state = {
    ...gloves(),
    rarity: 'magic',
    groups: [
      { ...group('and'), rows: [{ ...speed, hi: -20 }] },
      { ...group('weight'), rows: [stat(2557965901)] },
    ],
  };
  expect(analysis(c, state).max).toBe(12);
  expect(query(c, state).stats[0].filters[0].value).toEqual({ max: -20 });
});

it('round trips every glove stat, including average attack damage and inverted requirements', async () => {
  expect(Object.keys(c.stats)).toHaveLength(93);
  expect(c.stats[stat(3556824919).id]).toBeUndefined();
  expect(rollBounds(c, gloves(), stat(587431675))).toEqual([10, 34]);
  expect(rollBounds(c, gloves(), stat(3032590688))).toEqual([2, 25.5]);
  for (const m of Object.values(c.stats)) {
    expect(m.ru).toMatch(/[а-яё]/i);
    const state = gloves(m.baseIds[0]);
    state.groups = [{ ...group(m.min === null ? 'and' : 'weight'), auto: true, rows: [row(m.id)] }];
    expect(query(c, await decode(categories, await encode(c, state)))).toEqual(query(c, state));
  }
  const state = gloves();
  state.groups = [{ ...group('weight'), rows: [{ ...stat(3639275092), lo: 15, hi: 30 }] }];
  expect(query(c, state).stats[0].filters[0].value).toEqual({ min: -30, max: -15, weight: -1 });
});
