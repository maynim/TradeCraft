import type { Catalog } from '../catalog/model';
import { category, blank } from '../catalog/availability';
import { group, row } from '../engine/model';

export function examples(catalogs: Catalog[]) {
  const jewels = () => blank(category(catalogs, 'jewels').config);
  const coins = () => blank(category(catalogs, 'coins').config);
  const shields = () => blank(category(catalogs, 'shields').config);
  const stat = (hash: number, w = 1) => row('explicit.stat_' + hash, w);
  const count = (count: number, ids: number[], lo: number | '' = '') => ({
    ...group('count'),
    count,
    rows: ids.map((x) => ({ ...stat(x), lo })),
  });
  return {
    example: () => ({
      ...jewels(),
      groups: [
        {
          ...group('weight'),
          auto: true,
          rows: [stat(2843214518), stat(681332047, 3), stat(4188894176, 1.5)],
        },
      ],
    }),
    doubleCount: () => ({
      ...jewels(),
      groups: [
        count(2, [2843214518, 4188894176, 3141070085, 1839076647]),
        count(1, [3556824919, 2250533757]),
      ],
    }),
    coinExample: () => ({
      ...coins(),
      groups: [{ ...group('and'), rows: [{ ...stat(2843214518), lo: 20 }, stat(2280697754)] }],
    }),
    ringExample: () => ({
      ...blank(category(catalogs, 'rings').config),
      groups: [
        { ...group('and'), rows: [{ ...stat(3299347043), lo: 100 }] },
        count(2, [3372524247, 4220027924, 1671376347], 30),
      ],
    }),
    amuletExample: () => ({
      ...blank(category(catalogs, 'amulets').config),
      groups: [
        {
          ...group('and'),
          rows: [
            { ...stat(3299347043), lo: 100 },
            { ...stat(3981240776), lo: 30 },
            { ...stat(124131830), lo: 2 },
          ],
        },
      ],
    }),
    beltExample: () => ({
      ...blank(category(catalogs, 'belts').config),
      groups: [
        {
          ...group('and'),
          rows: [
            { ...row('implicit.stat_1416292992'), lo: 2 },
            { ...stat(3299347043), lo: 100 },
          ],
        },
        count(2, [3372524247, 4220027924, 1671376347], 30),
      ],
    }),
    projectileExample: () => ({
      ...blank(category(catalogs, 'gloves').config),
      groups: [{ ...group('and'), rows: [{ ...stat(1202301673), lo: 2 }] }],
    }),
    defenceExample: () => ({
      ...blank(category(catalogs, 'gloves').config),
      properties: { evasion: { min: 180 }, energyShield: { min: 50 } },
      groups: [{ ...group('and'), rows: [{ ...stat(3299347043), lo: 100 }] }],
    }),
    gloveExample: () => ({
      ...blank(category(catalogs, 'gloves').config),
      groups: [
        {
          ...group('and'),
          rows: [
            { ...stat(3299347043), lo: 100 },
            { ...stat(681332047), lo: 12 },
            { ...stat(3032590688), lo: 15 },
          ],
        },
      ],
    }),
    bootExample: () => ({
      ...blank(category(catalogs, 'boots').config),
      groups: [
        {
          ...group('and'),
          rows: [
            { ...stat(2250533757), lo: 30 },
            { ...stat(3299347043), lo: 100 },
          ],
        },
        count(2, [3372524247, 4220027924, 1671376347], 30),
      ],
    }),
    chronomancyExample: () => ({
      ...blank(category(catalogs, 'boots').config),
      groups: [
        {
          ...group('and'),
          rows: [
            { ...stat(2250533757), lo: 30 },
            { ...stat(924253255), lo: 21 },
          ],
        },
      ],
    }),
    helmetExample: () => ({
      ...blank(category(catalogs, 'helmets').config),
      properties: { energyShield: { min: 150 } },
      groups: [
        {
          ...group('and'),
          rows: [
            { ...stat(2162097452), lo: 2 },
            { ...stat(3299347043), lo: 100 },
          ],
        },
      ],
    }),
    berserkingExample: () => ({
      ...blank(category(catalogs, 'helmets').config),
      groups: [
        {
          ...group('and'),
          rows: [
            { ...stat(1181501418), lo: 10 },
            { ...stat(3292710273), lo: 6 },
          ],
        },
      ],
    }),
    bodyExample: () => ({
      ...blank(category(catalogs, 'body').config),
      properties: { armour: { min: 1000 } },
      groups: [
        {
          ...group('and'),
          rows: [
            { ...stat(3299347043), lo: 180 },
            { ...stat(3981240776), lo: 50 },
          ],
        },
      ],
    }),
    soulExample: () => ({
      ...blank(category(catalogs, 'body').config),
      groups: [
        {
          ...group('and'),
          rows: [
            { ...row('implicit.stat_3981240776'), lo: 25 },
            { ...stat(3981240776), lo: 55 },
            { ...stat(1416406066), lo: 10 },
          ],
        },
      ],
    }),
    physicalBowExample: () => ({
      ...blank(category(catalogs, 'bows').config),
      properties: { physicalDps: { min: 400 }, attackSpeed: { min: 1.3 } },
    }),
    projectileBowExample: () => ({
      ...blank(category(catalogs, 'bows').config),
      groups: [
        {
          ...group('and'),
          rows: [
            { ...stat(1202301673), lo: 3 },
            { ...stat(2463230181), lo: 100 },
          ],
        },
      ],
    }),
    quiverExample: () => ({
      ...blank(category(catalogs, 'quivers').config),
      groups: [
        {
          ...group('and'),
          rows: [
            { ...stat(1202301673), lo: 1 },
            { ...stat(1241625305), lo: 30 },
            { ...stat(681332047), lo: 10 },
          ],
        },
      ],
    }),
    shieldExample: () => ({
      ...shields(),
      family: 'tower',
      properties: { blockChance: { min: 30 }, armour: { min: 300 } },
      groups: [{ ...group('and'), rows: [{ ...stat(3299347043), lo: 120 }] }],
    }),
    bucklerExample: () => ({
      ...shields(),
      family: 'bucklers',
      properties: { blockChance: { min: 24 }, evasion: { min: 250 } },
      groups: [{ ...group('and'), rows: [row('desecrated.stat_3401186585')] }],
    }),
    focusExample: () => ({
      ...blank(category(catalogs, 'foci').config),
      properties: { energyShield: { min: 140 } },
      groups: [{ ...group('and'), rows: [stat(124131830), { ...stat(2891184298), lo: 20 }] }],
    }),
    waystoneExample: () => ({
      ...blank(category(catalogs, 'waystones').config),
      properties: { mapTier: { min: 15 }, packSize: { min: 15 } },
      groups: [{ ...group('count'), count: 0, countMax: 0, rows: [stat(3376488707), stat(4181072906)] }],
    }),
    tabletExample: () => ({
      ...blank(category(catalogs, 'tablets').config),
      base: 'ritual',
      properties: { uses: { min: 10 } },
      groups: [{ ...group('and'), rows: [stat(120737942), { ...stat(159726667), lo: 25 }] }],
    }),
  };
}
