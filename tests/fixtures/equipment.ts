import { compile } from '../../scripts/catalog';
import data from './equipment.json';
import { blank } from '../../src/catalog/availability';
export function equipment(id: keyof typeof data) {
  const { name, base, mods } = data[id];
  const catalog = compile(
    {
      id,
      title: name,
      tradeCategory: id,
      defaultBase: id,
      defaultRarity: 'rare',
      limits: { rare: { P: 3, S: 3 }, magic: { P: 1, S: 1 } },
      families: { normal: 'Normal' },
      bases: [{ id, family: 'normal', name, ...base }],
      tabs: { all: 'All' },
      sources: [{ kind: 'explicit', file: 'ModItem' }],
      equipment: id === 'bow' ? 'damage' : id === 'body' ? 'defence' : undefined,
    },
    { ModItem: mods },
    {},
    false,
  );
  return { catalog, state: blank(catalog.config) };
}
