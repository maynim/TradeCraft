import { expect, it } from 'vitest';
import { loadDatabase } from '../scripts/catalog';
import { available, blank, category } from '../src/catalog/availability';
import { analysis } from '../src/engine/analysis';
import { group, row } from '../src/engine/model';
import { rollBounds } from '../src/engine/variants';
import { decode, encode, query } from '../src/trade/codec';

const { categories } = loadDatabase();
const weapon = (id: string) => category(categories, id);
const classes = [
  ['daggers', 'dagger', 1, 22],
  ['oneHandMaces', 'onemace', 1, 20],
  ['oneHandSwords', 'onesword', 1, 23],
  ['spears', 'spear', 1, 23],
  ['wands', 'wand', 1, 9],
  ['sceptres', 'sceptre', 1, 7],
  ['twoHandMaces', 'twomace', 2, 20],
  ['twoHandSwords', 'twosword', 2, 25],
  ['crossbows', 'crossbow', 2, 23],
  ['quarterstaves', 'warstaff', 2, 22],
  ['talismans', 'talisman', 2, 22],
  ['staves', 'staff', 2, 11],
  ['traps', 'trap', 2, 22],
] as const;

it.each(classes)(
  'round trips the category, bases and all filters for %s',
  async (id, trade, hands, count) => {
    const c = weapon(id),
      state = blank(c.config);
    const caster = ['wand', 'sceptre', 'staff'].includes(trade);
    expect(c.config.weaponHands).toBe(hands);
    expect(new Set(c.config.bases.map((b) => b.name)).size).toBe(count);
    const s: typeof state = {
      ...state,
      properties: caster
        ? { quality: { min: 15 } }
        : { physicalDps: { min: 260 }, attackSpeed: { min: '1,25' } },
    };
    const q = query(c, s);
    expect(q.filters.type_filters.filters).toMatchObject({
      category: { option: 'weapon.' + trade },
      rarity: { option: 'rare' },
    });
    if (caster) {
      expect(c.config.properties?.dps).toBeUndefined();
      expect(q.filters.type_filters.filters.quality).toEqual({ min: 15 });
    } else expect(q.filters.equipment_filters.filters).toEqual({ pdps: { min: 260 }, aps: { min: 1.25 } });
    expect(await decode(categories, await encode(c, s))).toMatchObject({ category: id, base: '' });
    for (const b of c.config.bases) {
      expect(b.name).not.toMatch(/Runeforged|Runemastered|Energy Blade/);
      expect(b.ru).toMatch(/[а-яё]/i);
      if (caster) expect(b.grantedSkills?.length).toBeGreaterThan(0);
      else {
        expect(b.weapon!.PhysicalMin).toBeGreaterThan(0);
        expect(b.weapon!.PhysicalMax).toBeGreaterThan(b.weapon!.PhysicalMin);
        expect(b.weapon!.AttackRateBase).toBeGreaterThan(0);
        if (['smooth-quarterstaff', 'dreaming-quarterstaff'].includes(b.id))
          expect(b.weapon!.CritChanceBase).toBe(0);
        else expect(b.weapon!.CritChanceBase).toBeGreaterThan(0);
      }
      const exact = { ...state, base: b.id };
      expect(query(c, exact).type).toBe(b.name);
      expect(await decode(categories, await encode(c, exact))).toMatchObject({ category: id, base: b.id });
    }
    for (const m of Object.values(c.stats)) {
      expect(m.ru).toMatch(/[а-яё]/i);
      const search = {
        ...state,
        base: m.baseIds[0],
        groups: [{ ...group(m.min === null ? 'and' : 'weight'), auto: true, rows: [row(m.id)] }],
      };
      expect(query(c, await decode(categories, await encode(c, search)))).toEqual(query(c, search));
    }
  },
);

it('respects base-specific weapon tags and skill level caps', () => {
  const crossbow = weapon('crossbows'),
    any = blank(crossbow.config);
  const cannon = { ...any, base: 'trarthan-cannon' },
    simple = { ...any, base: 'tense-crossbow' };
  const uses = row('explicit.stat_2250681686'),
    bolt = crossbow.stats['explicit.stat_1967051901'];
  expect(available(crossbow, bolt, cannon)).toBe(false);
  expect(available(crossbow, bolt, simple)).toBe(true);
  expect(rollBounds(crossbow, simple, uses)).toEqual([1, 2]);
  expect(rollBounds(crossbow, cannon, uses)).toEqual([1, 3]);
  expect(rollBounds(crossbow, { ...cannon, itemLevel: 80 }, uses)).toEqual([1, 2]);
  expect(rollBounds(crossbow, any, uses)).toEqual([1, 3]);
  const spear = weapon('spears');
  expect(spear.stats['explicit.stat_1202301673'].max).toBe(4);
  expect(spear.stats['explicit.stat_9187492'].max).toBe(4);
  expect(crossbow.stats['explicit.stat_1202301673'].max).toBe(5);
  expect(weapon('oneHandMaces').stats['explicit.stat_9187492'].max).toBe(4);
  expect(weapon('twoHandMaces').stats['explicit.stat_9187492'].max).toBe(5);
});

it('separates base skills, conflicting spell schools and upgraded enchantments', () => {
  const wand = weapon('wands'),
    fire = { ...blank(wand.config), base: 'searing-wand' };
  expect(available(wand, wand.stats['skill.flame_effigy'], fire)).toBe(true);
  expect(available(wand, wand.stats['explicit.stat_591105508'], fire)).toBe(true);
  expect(available(wand, wand.stats['explicit.stat_2254480358'], fire)).toBe(false);
  expect(available(wand, wand.stats['skill.chaosbolt'], fire)).toBe(false);
  const chaos = { ...fire, base: 'withered-wand' };
  const exposure = row('explicit.stat_2074866941');
  expect(rollBounds(wand, chaos, exposure)).toEqual([40, 50]);
  expect(rollBounds(wand, { ...chaos, rarity: 'magic' }, exposure)).toBeNull();
  expect(rollBounds(wand, fire, exposure)).toEqual([25, 55]);
  const ignite = row('enchant.stat_3791899485');
  expect(rollBounds(wand, fire, ignite)).toEqual([45, 65]);
  expect(rollBounds(wand, { ...fire, rarity: 'magic' }, ignite)).toBeNull();
  const staff = weapon('staves');
  expect(staff.stats['skill.lightning_bolt'].baseIds).toEqual(['voltaic-staff']);
  expect(staff.stats['skill.crushing_earth'].baseIds).toEqual(['druidic-staff']);
  expect(weapon('quarterstaves').stats['skill.lightning_bolt']).toBeUndefined();
});

it('allows exactly one of the four Shrine Sceptre skills and keeps the Puppet Master crafts separate', () => {
  const c = weapon('sceptres'),
    s = { ...blank(c.config), base: 'shrine-sceptre' };
  const skills = c.rows.filter((m) => m.id.startsWith('skill.') && available(c, m, s));
  expect(skills.map((m) => m.id)).toEqual([
    'skill.purity_of_fire',
    'skill.purity_of_ice',
    'skill.purity_of_lightning',
    'skill.impurity',
  ]);
  s.groups[0].rows = [row('skill.impurity'), row('skill.purity_of_ice')];
  expect(analysis(c, s).max).toBeNull();
  const puppet = row('explicit.stat_2840930496');
  expect(rollBounds(c, { ...s, itemLevel: 25 }, puppet)).toEqual([30, 50]);
  expect(rollBounds(c, { ...s, itemLevel: 55, rarity: 'magic' }, puppet)).toEqual([20, 35]);
  expect(rollBounds(c, s, puppet)).toEqual([20, 50]);
  expect(c.rows.some((m) => m.id.startsWith('desecrated.'))).toBe(false);
});

it('reads fixed numbers correctly and preserves the direction of less movement penalty', () => {
  const c = weapon('oneHandSwords'),
    s = blank(c.config);
  s.groups[0].rows = [{ ...row('implicit.stat_3596849253'), lo: 25 }];
  expect(query(c, s).stats[0].filters[0].value).toEqual({ max: -25 });
  expect(c.rows.filter((m) => m.id === 'skill.parry')).toHaveLength(1);
  expect(c.stats['skill.parry'].baseIds).toHaveLength(23);
  expect(weapon('quarterstaves').stats['implicit.stat_518587835'].min).toBe(10);
  expect(weapon('traps').stats['desecrated.stat_3417757416'].max).toBe(25);
  expect(weapon('daggers').stats['implicit.stat_1811733220'].max).toBe(100);
  expect(weapon('daggers').stats['implicit.stat_435806025'].min).toBeNull();
  expect(weapon('talismans').stats['implicit.stat_1531223780'].max).toBe(2);
});
