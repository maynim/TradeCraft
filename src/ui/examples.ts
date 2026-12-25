import type { Catalog } from '../catalog/model';
import { category, blank } from '../catalog/availability';
import { group, row } from '../engine/model';

export function examples(catalogs: Catalog[]) {
  const jewels = () => blank(category(catalogs, 'jewels').config);
  const coins = () => blank(category(catalogs, 'coins').config);
  const stat = (hash: number, w = 1) => row('explicit.stat_' + hash, w);
  const count = (count: number, ids: number[]) => ({
    ...group('count'),
    count,
    rows: ids.map((x) => stat(x)),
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
  };
}
