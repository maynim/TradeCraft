import { expect, it } from 'vitest';
import { compile, loadDatabase } from '../scripts/catalog';
import { available, blank, category } from '../src/catalog/availability';
import { analysis } from '../src/engine/analysis';
import { group, row } from '../src/engine/model';
import { rollBounds } from '../src/engine/variants';
import { decode, encode, query } from '../src/trade/codec';
import { examples } from '../src/ui/examples';

const { categories } = loadDatabase();
const c = category(categories, 'quivers');
const quiver = () => blank(c.config);
const level = row('explicit.stat_1202301673');
const arrow = row('explicit.stat_2463230181');
const damage = row('explicit.stat_1241625305');
const attackSpeed = row('explicit.stat_681332047');
const innateSpeed = row('implicit.stat_681332047');

it('searches rare quivers by default with independent bow and projectile modifiers', async () => {
  const s = examples(categories).quiverExample();
  const q = query(c, s);
  expect(q.type).toBeUndefined();
  expect(q.filters).toEqual({
    type_filters: {
      filters: {
        category: { option: 'armour.quiver' },
        rarity: { option: 'rare' },
      },
    },
  });
  expect(q.stats[0].filters.map((f) => [f.id, f.value.min])).toEqual([
    [level.id, 1],
    [damage.id, 30],
    [attackSpeed.id, 10],
  ]);
  expect(analysis(c, s).max).not.toBeNull();
  const restored = await decode(categories, await encode(c, s));
  expect(restored.category).toBe('quivers');
  expect(query(c, restored)).toEqual(q);
});

it('matches each of the 11 quiver bases with its own current implicit and Trade name', async () => {
  expect(new Set(c.config.bases.map((b) => b.name)).size).toBe(11);
  for (const b of c.config.bases) {
    const s = { ...quiver(), base: b.id };
    expect(b.ru).toMatch(/^Колчан /);
    expect(query(c, s).type).toBe(b.name);
    expect(c.rows.filter((m) => m.slot === 'I' && available(c, m, s))).toHaveLength(1);
    expect(await decode(categories, await encode(c, s))).toMatchObject({ category: 'quivers', base: b.id });
  }
  expect(c.stats['implicit.stat_2487305362']).toMatchObject({ baseIds: ['toxic-quiver'], min: 15, max: 25 });
  expect(c.stats['implicit.stat_1510714129']).toMatchObject({
    baseIds: ['serrated-quiver'],
    min: 15,
    max: 20,
  });
  expect(c.stats['implicit.stat_3954735777']).toBeUndefined();
  expect(c.stats['implicit.stat_2055966527']).toBeUndefined();
  expect(rollBounds(c, quiver(), row('implicit.stat_1573130764'))).toEqual([4, 4]);
});

it('round trips every translated quiver stat including the shared Abyss mark and presence filters', async () => {
  expect(Object.keys(c.stats)).toHaveLength(46);
  for (const m of Object.values(c.stats)) {
    expect(m.ru).toMatch(/[а-яё]/i);
    const s = { ...quiver(), base: m.baseIds[0] };
    s.groups = [{ ...group(m.min === null ? 'and' : 'weight'), auto: true, rows: [row(m.id)] }];
    expect(query(c, await decode(categories, await encode(c, s)))).toEqual(query(c, s));
  }
});

it('uses quiver-specific tiers, damage averages and level caps even for stats shared with bows', () => {
  const s = quiver();
  expect(rollBounds(c, s, level)).toEqual([1, 1]);
  expect(rollBounds(c, { ...s, itemLevel: 45 }, arrow)).toBeNull();
  expect(rollBounds(c, { ...s, itemLevel: 79 }, arrow)).toEqual([25, 40]);
  expect(rollBounds(c, { ...s, itemLevel: 80 }, arrow)).toEqual([25, 60]);
  expect(rollBounds(c, s, damage)).toEqual([11, 45]);
  expect(rollBounds(c, s, row('explicit.stat_3759663284'))).toEqual([10, 40]);
  expect(rollBounds(c, s, row('explicit.stat_3032590688'))).toEqual([2, 25.5]);
  expect(rollBounds(c, s, row('explicit.stat_4067062424'))).toEqual([1.5, 25.5]);
  expect(rollBounds(c, s, row('explicit.stat_1573130764'))).toEqual([2, 30]);
  expect(rollBounds(c, s, row('explicit.stat_1754445556'))).toEqual([2.5, 31]);
});

it('stacks base and rolled attack speed without spending a suffix on the implicit', () => {
  const s = quiver();
  s.groups = [{ ...group('weight'), rows: [innateSpeed, attackSpeed] }];
  expect(analysis(c, s).max).toBe(26);
  expect(analysis(c, { ...s, base: 'volant-quiver' }).errors).toHaveLength(1);
  s.groups = [{ ...group('and'), rows: [innateSpeed, attackSpeed, level, arrow] }];
  expect(analysis(c, s).max).not.toBeNull();
  expect(analysis(c, { ...s, rarity: 'magic' }).max).toBeNull();
  s.groups[0].rows.push(row('explicit.stat_3261801346'));
  expect(analysis(c, s).max).toBeNull();
});

it('limits corruption and desecration to one each and reserves Yaomac upgrades for rares', () => {
  const s = quiver();
  const pierce = row('enchant.stat_2321178454');
  const projectile = row('desecrated.stat_414821772');
  expect(rollBounds(c, s, pierce)).toEqual([20, 75]);
  expect(rollBounds(c, { ...s, rarity: 'magic' }, pierce)).toEqual([20, 30]);
  expect(rollBounds(c, { ...s, corrupt: 'false' }, pierce)).toBeNull();
  s.groups[0].rows = [pierce, projectile, row('explicit.stat_2321178454'), row('implicit.stat_2321178454')];
  expect(analysis(c, s).max).not.toBeNull();
  s.groups[0].rows.push(row('enchant.stat_970213192'));
  expect(analysis(c, s).max).toBeNull();
  s.groups[0].rows = [projectile, row('desecrated.stat_3932115504')];
  expect(analysis(c, s).max).toBeNull();
});

it('includes only the designated rare crafts and checks their IDs during compilation', () => {
  const s = quiver();
  const chain = row('explicit.stat_1028592286');
  const mark = row('explicit.stat_335885735');
  expect(c.rows.filter((m) => m.sourceLabel)).toHaveLength(3);
  expect(rollBounds(c, { ...s, itemLevel: 44 }, chain)).toBeNull();
  expect(rollBounds(c, { ...s, itemLevel: 45 }, chain)).toEqual([25, 35]);
  expect(rollBounds(c, { ...s, rarity: 'magic' }, chain)).toBeNull();
  expect(c.stats[mark.id]).toMatchObject({ slot: 'PS', shared: true, rareOnly: true });
  s.groups[0].rows = [mark, chain, level, attackSpeed];
  expect(analysis(c, s).max).not.toBeNull();
  s.groups[0].rows.push(damage, row('explicit.stat_3759663284'), row('explicit.stat_803737631'));
  expect(analysis(c, s).max).toBeNull();
  expect(() => compile(c.config, { ModItem: {} }, {})).toThrow('Review guaranteed craft');
});
