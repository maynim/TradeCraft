import type { Base, Catalog, Category, DisplayRow, DisplayVariant } from './model';
import type { Selection, State } from '../engine/model';
import { group, leagues } from '../engine/model';

export function blank(config: Category): State {
  const base = config.bases.find((b) => b.id === config.defaultBase) ?? config.bases[0];
  return {
    category: config.id,
    base: config.defaultBase,
    family: base.family,
    rarity: config.defaultRarity,
    league: leagues[0],
    status: 'available',
    price: '',
    currency: 'divine',
    corrupt: '',
    active: 0,
    groups: [group('and')],
  };
}
export function candidates({ config }: Catalog, s: Selection) {
  return config.bases.filter(
    (b) =>
      s.category === config.id &&
      b.family === s.family &&
      (!s.base || s.base === b.id) &&
      (!s.rarity || s.rarity === 'nonunique' || Object.hasOwn(b.limits ?? config.limits, s.rarity)),
  );
}
export function available(c: Catalog, m: DisplayRow, s: Selection) {
  return candidates(c, s).some((b) => m.baseIds.includes(b.id));
}
export function limitsFor(c: Catalog, base: Base, rarity: string) {
  const limits = base.limits ?? c.config.limits;
  return limits[rarity] ?? limits.rare ?? limits.magic;
}
export function supportsRarity(c: Catalog, s: Selection) {
  return (
    !s.rarity ||
    s.rarity === 'nonunique' ||
    candidates(c, s).some((b) => Object.hasOwn(b.limits ?? c.config.limits, s.rarity))
  );
}
export function category(catalogs: Catalog[], id: string) {
  const c = catalogs.find((c) => c.config.id === id);
  if (!c) throw Error('Неизвестная категория предмета.');
  return c;
}
export const range = (m: Pick<DisplayRow, 'min' | 'max' | 'percent'>) =>
  m.min === null ? 'Есть' : (m.min === m.max ? String(m.min) : m.min + '–' + m.max) + (m.percent ? '%' : '');
export const variantRu = (config: Category, m: DisplayVariant) =>
  !config.showAffix && m.min !== null ? range(m) + ' ' + m.ru : m.ru;
