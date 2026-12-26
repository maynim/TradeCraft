import { expect, it } from 'vitest';
import { loadDatabase } from '../scripts/catalog';
import { available, blank, candidates, category } from '../src/catalog/availability';
import { analysis } from '../src/engine/analysis';
import { group, row } from '../src/engine/model';
import { rollBounds } from '../src/engine/variants';
import { decode, encode, query } from '../src/trade/codec';
import { examples } from '../src/ui/examples';
import { migrate } from '../src/storage/state';
import { atlasSources } from '../scripts/atlas.mjs';

const { categories } = loadDatabase();
const maps = category(categories, 'waystones'),
  tablets = category(categories, 'tablets');
const { waystoneExample, tabletExample } = examples(categories);
const stat = (id: number) => row('explicit.stat_' + id);
const link = (q: object) =>
  'https://pathofexile2.com/trade/search/poe2/Standard?q=' + encodeURIComponent(JSON.stringify(q));

it('round trips the seven map filters and Deliriousness while keeping exclusions in COUNT', async () => {
  const s = waystoneExample();
  const properties = {
    ...s.properties,
    revives: { min: 0, max: 3 },
    monsterEffectiveness: { min: 16 },
    monsterRarity: { min: 20 },
    itemRarity: { min: 12 },
    waystoneChance: { min: 80 },
    delirious: { min: 20 },
  };
  const state = { ...s, properties };
  const q = query(maps, state);
  expect(q.filters.type_filters.filters.category.option).toBe('map.waystone');
  expect(q.filters.map_filters.filters).toEqual({
    map_tier: { min: 15 },
    map_packsize: { min: 15 },
    map_revives: { min: 0, max: 3 },
    map_magic_monsters: { min: 16 },
    map_rare_monsters: { min: 20 },
    map_iir: { min: 12 },
    map_bonus: { min: 80 },
  });
  expect(q.stats[0].filters[0]).toMatchObject({ id: 'enchant.stat_1715784068', value: { min: 20 } });
  expect(q.stats[1]).toMatchObject({ type: 'count', value: { min: 0, max: 0 } });
  const decoded = await decode(categories, await encode(maps, state));
  expect(decoded.properties).toEqual(properties);
  expect(query(maps, decoded)).toEqual(q);
});

it('limits each Waystone to its own tiers when rolling and weighting', async () => {
  for (let n = 1; n <= 16; n++) {
    const s = await decode(categories, link({ type: 'Waystone (Tier ' + n + ')' }));
    expect(s.properties?.mapTier).toEqual({ min: n, max: n });
    expect(candidates(maps, s).map((b) => b.id)).toEqual(['t' + n]);
    const lo = 5 * Math.ceil(n / 5);
    expect(rollBounds(maps, s, stat(92381065))).toEqual([lo, lo + 4]);
    expect(available(maps, maps.stats['explicit.stat_3909654181'], s)).toBe(n >= 11);
    s.groups = [{ ...group('weight'), rows: [stat(92381065)] }];
    expect(analysis(maps, s).max).toBe(lo + 4);
  }
  expect(rollBounds(maps, waystoneExample(), stat(92381065))).toEqual([15, 24]);
  for (const [min, max] of [
    [0, 1],
    [9, 8],
    [15, 17],
    [2.5, 4],
  ]) {
    const s = { ...blank(maps.config), properties: { mapTier: { min, max } } };
    expect(analysis(maps, s).invalidProperties.has('mapTier')).toBe(true);
    expect(() => query(maps, s)).toThrow('тир');
  }
  await expect(
    decode(
      categories,
      link({ type: 'Waystone (Tier 5)', filters: { map_filters: { filters: { map_tier: { min: 9 } } } } }),
    ),
  ).rejects.toThrow('конфликт');
});

it('preserves penalty directions, shared groups and secondary bonuses', async () => {
  const s = blank(maps.config);
  s.groups = [
    {
      ...group('and'),
      rows: [
        { ...stat(3376488707), lo: 3, hi: 5 },
        { ...stat(941368244), hi: 18 },
        { ...stat(2549889921), lo: 24 },
      ],
    },
  ];
  expect(query(maps, s).stats[0].filters.map((f) => f.value)).toEqual([
    { min: -5, max: -3 },
    { min: -18 },
    { min: 24 },
  ]);
  expect((await decode(categories, await encode(maps, s))).groups[0].rows).toEqual(s.groups[0].rows);
  expect(maps.stats['explicit.stat_92381065'].rewards).toEqual({ map_bonus: 15, map_monster_potency: 16 });
  s.groups = [{ ...group('count'), rows: [stat(349586058), stat(3477720557), stat(133340941)] }];
  expect(analysis(maps, s).maxCount).toBe(1);
});

it('excludes the discontinued Waystone source even when the game export still gives it a weight', () => {
  const sample = atlasSources(
    { map: { item_class: 'Map', name: 'Waystone (Tier 1)', tags: ['map'] } },
    { old: { domain: 'desecrated', generation_type: 'prefix', spawn_weights: [{ tag: 'map', weight: 1 }] } },
    {},
  );
  expect(Object.keys(sample.files)).toEqual(['AtlasWaystones', 'AtlasTablets']);
  expect(maps.config.tabs).not.toHaveProperty('D');
  expect(maps.rows).toHaveLength(34);
  expect(maps.rows.every((r) => r.id.startsWith('explicit.'))).toBe(true);
  expect(Object.keys(maps.stats).some((id) => id.startsWith('desecrated.'))).toBe(false);
  expect(maps.modifiers.some((m) => m.group === 'Desecrated')).toBe(false);
  for (const id of ['rings', 'gloves', 'jewels', 'bows', 'quivers', 'shields', 'foci']) {
    expect(
      category(categories, id).rows.some((r) => r.id.startsWith('desecrated.')),
      id,
    ).toBe(true);
  }
});

it('rejects retired map links but lets a user repair an old draft without losing other filters', async () => {
  const id = 'desecrated.stat_3490187949';
  const s = waystoneExample();
  s.groups[0].rows.push(row(id));
  const draft = migrate(categories, s);
  expect(draft).toEqual(s);
  expect(() => query(maps, draft)).toThrow('Desecrated');
  await expect(
    decode(categories, link({ type: 'Waystone (Tier 15)', stats: [{ type: 'and', filters: [{ id }] }] })),
  ).rejects.toThrow('Desecrated');
  draft.groups[0].rows.pop();
  expect(query(maps, draft)).toEqual(query(maps, waystoneExample()));
});

it('migrates the obsolete fog delay ID to the current tablet filter, retaining bounds and weights', async () => {
  const s = blank(tablets.config);
  s.base = 'delirium';
  const old = stat(1174954559),
    current = stat(3226351972);
  s.groups = [{ ...group('weight'), rows: [{ ...old, lo: 7, hi: 11, w: 3 }] }];
  const q = query(tablets, migrate(categories, s));
  expect(s.groups[0].rows[0].id).toBe(old.id);
  expect(q.stats[0].filters[0]).toMatchObject({ id: current.id, value: { min: 7, max: 11, weight: 3 } });
  const previous = structuredClone(q);
  previous.stats[0].filters[0].id = old.id;
  expect(query(tablets, await decode(categories, link(previous)))).toEqual(q);
  previous.stats[0].filters.push(q.stats[0].filters[0]);
  await expect(decode(categories, link(previous))).rejects.toThrow('повторный');
});

it('pairs each tablet with the shared pool and its own suffixes', async () => {
  const s = blank(tablets.config);
  expect(query(tablets, s).filters.type_filters.filters.category.option).toBe('map.tablet');
  expect(tablets.rows.filter((m) => m.baseIds.length === 8)).toHaveLength(24);
  const counts: Record<string, number> = {
    abyss: 33,
    breach: 31,
    delirium: 33,
    expedition: 37,
    irradiated: 24,
    temple: 31,
    overseer: 32,
    ritual: 33,
  };
  for (const b of tablets.config.bases) {
    s.base = b.id;
    expect(tablets.rows.filter((m) => available(tablets, m, s))).toHaveLength(counts[b.id]);
    expect(query(tablets, s).type).toBe(b.name);
    expect((await decode(categories, await encode(tablets, s))).base).toBe(b.id);
  }
  s.groups = [{ ...group('count'), rows: [stat(2306002879), stat(2017682521), stat(2065500219)] }];
  expect(analysis(tablets, s).maxCount).toBe(2);
  s.rarity = 'magic';
  expect(analysis(tablets, s).maxCount).toBe(1);
});

it('round trips uses, supports mixed AND imports and never silently drops a condition', async () => {
  const s = tabletExample(),
    q = query(tablets, s);
  expect(q.type).toBe('Ritual Tablet');
  expect(q.stats[0].filters[0]).toMatchObject({
    id: 'pseudo.pseudo_number_of_uses_remaining',
    value: { min: 10 },
  });
  expect(tablets.stats['explicit.stat_120737942'].min).toBeNull();
  expect(query(tablets, await decode(categories, await encode(tablets, s)))).toEqual(q);
  const merged = { type: q.type, stats: [{ type: 'and', filters: q.stats.flatMap((g) => g.filters) }] };
  expect(await decode(categories, link(merged))).toMatchObject({
    properties: s.properties,
    groups: [{ rows: s.groups[0].rows }],
  });
  merged.stats[0].type = 'count';
  await expect(decode(categories, link(merged))).rejects.toThrow();
  expect(() => query(tablets, { ...s, base: 'breach' })).toThrow('недоступно');
});
