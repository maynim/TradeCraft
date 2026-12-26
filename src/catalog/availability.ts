import {
  attributes,
  type Attribute,
  type Base,
  type Catalog,
  type Category,
  type DisplayRow,
  type DisplayVariant,
  type Tier,
} from './model';
import type { Requirements, Selection, State } from '../engine/model';
import { group, leagues, num } from '../engine/model';

export function blank(config: Category): State {
  const base = config.bases.find((b) => b.id === config.defaultBase) ?? config.bases[0];
  return {
    category: config.id,
    base: config.defaultBase,
    family: config.tradeFamilies && !config.defaultBase ? 'regular' : base.family,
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
export function currentStatId(config: Category, id: string) {
  const aliases = config.statAliases;
  return aliases && Object.hasOwn(aliases, id) ? aliases[id] : id;
}

// Keep an obsolete condition removable in saved drafts. It must not be sent
// to Trade or silently discarded from a COUNT, AND or weighted group.
export function retiredStat(config: Category, id: string) {
  if (config.tradeCategory === 'map.waystone' && /^desecrated\.stat_\d+$/.test(id))
    return 'Desecrated на путевых камнях';
  if (config.tradeCategory === 'armour.gloves' && id === 'explicit.stat_3523867985')
    return 'Броня, уклонение и энергетический щит на перчатках';
  return '';
}
export function exactRequirements(required: Attribute[]): Requirements {
  return Object.fromEntries(attributes.map((k) => [k, required.includes(k) ? 'required' : 'excluded']));
}

// A Trade type can cover several variants with different attribute requirements.
export function commonRequirements(bases: Base[]): Requirements {
  const rules = exactRequirements(bases[0]?.requirements ?? []);
  for (const key of attributes) {
    if (bases.some((b) => b.requirements?.includes(key) !== (rules[key] === 'required'))) delete rules[key];
  }
  return rules;
}

export function matchesRequirements(base: Base, rules: Requirements) {
  return attributes.every((k) => !rules[k] || base.requirements?.includes(k) === (rules[k] === 'required'));
}

export function mapBounds(s: Selection): [number, number] {
  const range = s.properties?.mapTier;
  return [num(range?.min) ?? 1, num(range?.max) ?? 16];
}

export function validMapBounds(s: Selection) {
  const [lo, hi] = mapBounds(s);
  return Number.isInteger(lo) && Number.isInteger(hi) && lo >= 1 && hi <= 16 && lo <= hi;
}

export function candidates({ config }: Catalog, s: Selection) {
  const rules = s.requirements;
  if (
    rules &&
    (!config.groupByRequirements ||
      s.base ||
      typeof rules !== 'object' ||
      Array.isArray(rules) ||
      Object.entries(rules).some(
        ([k, v]) => !attributes.includes(k as Attribute) || (v !== 'required' && v !== 'excluded'),
      ))
  )
    return [];
  const type = config.groupByRequirements && s.base && config.bases.find((b) => b.id === s.base)?.name;
  const bounds = s.properties?.mapTier && validMapBounds(s) ? mapBounds(s) : undefined;
  return config.bases.filter(
    (b) =>
      s.category === config.id &&
      (!bounds || !b.mapTier || (bounds[0] <= b.mapTier && b.mapTier <= bounds[1])) &&
      (b.family === s.family || (config.tradeFamilies && s.family === 'regular')) &&
      (!s.base || b.id === s.base || b.name === type) &&
      (!rules || matchesRequirements(b, rules)) &&
      (!s.rarity || s.rarity === 'nonunique' || Object.hasOwn(b.limits ?? config.limits, s.rarity)),
  );
}
export function available(c: Catalog, m: DisplayRow, s: Selection) {
  if (m.rareOnly && s.rarity === 'magic') return false;
  return candidates(c, s).some((b) => m.baseIds.includes(b.id));
}
export function tierApplies(tier: Tier, baseId: string, rarity: string) {
  return !tier.excludeBases?.includes(baseId) && !(tier.rareOnly && rarity === 'magic');
}
export function visibleTier(c: Catalog, s: Selection, tier: Tier) {
  if (!tier.mapTiers) return tierApplies(tier, s.base, s.rarity);
  return candidates(c, s).some((b) => tierApplies(tier, b.id, s.rarity));
}
export function limitsFor(c: Catalog, base: Base, rarity: string) {
  const limits = base.limits ?? c.config.limits;
  return limits[rarity] ?? limits.rare ?? limits.magic;
}
// Base defence values are sent to Trade separately. Only the available tiers and
// affix limits affect the local optimiser, so evaluate identical pools once.
const pools = new WeakMap<Catalog, Map<Base, number>>();
const poolsWithoutImplicits = new WeakMap<Catalog, Map<Base, number>>();
export function calculationBases(c: Catalog, s: Selection, includeImplicits = true) {
  const bases = candidates(c, s);
  if (bases.length < 2) return bases;
  // Distinct innate bonuses do not consume affix slots. They only distinguish
  // two otherwise equivalent bases when the search uses an implicit filter.
  const cache = includeImplicits ? pools : poolsWithoutImplicits;
  let ids = cache.get(c);
  if (!ids) {
    ids = new Map<Base, number>();
    const signatures = new Map<string, number>();
    const modifiers = includeImplicits ? c.modifiers : c.modifiers.filter((m) => m.slot !== 'I');
    for (const base of c.config.bases) {
      const signature = modifiers
        .map((m) =>
          m.bases.includes(base.id)
            ? m.tiers.map((t) => (t.excludeBases?.includes(base.id) ? '0' : '1')).join('')
            : '',
        )
        .join(',');
      if (!signatures.has(signature)) signatures.set(signature, signatures.size);
      ids.set(base, signatures.get(signature)!);
    }
    cache.set(c, ids);
  }
  const seen = new Set<string>();
  return bases.filter((b) => {
    const { P, S } = limitsFor(c, b, s.rarity);
    const key = [ids.get(b), P, S].join('/');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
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
