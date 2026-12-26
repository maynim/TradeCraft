export type Span = [number, number];
export const attributes = ['str', 'dex', 'int'] as const;
export type Attribute = (typeof attributes)[number];
export type Slot = 'P' | 'S' | 'E' | 'I' | 'R';
export type Limits = { P: number; S: number };
export type DefenceStat = 'armour' | 'evasion' | 'energyShield' | 'ward' | 'blockChance';
export interface TradeFamily {
  category: string;
  defenceStats?: DefenceStat[];
  shortcutIcon?: string;
}
export interface Base {
  id: string;
  name: string;
  sourceName?: string;
  requirements?: Attribute[];
  ru?: string;
  family: string;
  mapTier?: number;
  icon?: number;
  tags?: Record<string, boolean>;
  limits?: Record<string, Limits>;
  implicitMods?: string[];
  skillIds?: Record<string, string>;
  extraSkills?: string[];
  grantedSkills?: string[];
  spirit?: number;
  weapon?: Record<string, number>;
  armour?: Record<string, number>;
  // Two defence profiles can have the same Trade name and attribute requirements.
  alternateArmour?: Record<string, number>;
}
export interface Source {
  file: string;
  upgradeFile?: string;
  upgradeAffix?: string;
  kind: string;
  label?: string;
  rareCrafts?: Record<string, string>;
  rareOnly?: boolean;
  tagLabels?: Record<string, string>;
  groups?: Record<string, string[]>;
  implicitTagsOnUpgradeOnly?: boolean;
  runes?: Record<string, { name: string; filter: string }>;
  sharedImplicits?: Record<string, { itemLevel: number; excludeBases?: string[] }>;
  optionMods?: string[];
  exclusive?: string;
  tagContains?: string;
  corrupted?: boolean;
  legacy?: boolean;
}
export interface Category {
  id: string;
  title: string;
  icon?: string;
  tradeCategory: string;
  // Superseded identifiers in saved searches with the same meaning and bounds.
  statAliases?: Record<string, string>;
  aliases?: string[];
  defaultBase: string;
  allBases?: string;
  defaultRarity: string;
  limits: Record<string, Limits>;
  families: Record<string, string>;
  // With Trade subcategories "regular" is the entire pool, including every family.
  tradeFamilies?: Record<string, TradeFamily>;
  bases: Base[];
  tabs: Record<string, string>;
  showAffix?: boolean;
  tiered?: boolean;
  averageRolls?: string[];
  sources: Source[];
  implicitTagSources?: Record<string, string>;
  baseFile?: string;
  groupByRequirements?: boolean;
  equipment?: 'defence' | 'damage' | 'caster';
  defenceStats?: DefenceStat[];
  weaponHands?: 1 | 2;
  offHand?: boolean;
  // Standalone ranges, including numeric stats like remaining tablet uses.
  properties?: Record<string, Property>;
}
export interface Property {
  section: string;
  key: string;
  label: string;
  decimal?: boolean;
}
export interface Effect {
  statId: string;
  rolls: Span[];
}
export interface Tier {
  id: string;
  mapTiers?: Span;
  itemLevel: number;
  rareOnly?: boolean;
  excludeBases?: string[];
  affix: string;
  effects: Effect[];
}
export interface Modifier {
  group: string;
  affixGroup?: string;
  slot: Slot;
  bases: string[];
  tiers: Tier[];
  corrupted?: boolean;
  legacy?: boolean;
}
// Rows describe individual affixes. A stat aggregates all sources of one Trade filter within a category.
export interface DisplayRow {
  group: string;
  rewards?: Record<string, number>;
  id: string;
  baseIds: string[];
  en: string;
  ru: string;
  full: string;
  min: number | null;
  max: number | null;
  percent: boolean;
  inverted: boolean;
  slot: Slot | 'PS';
  nodeType: number;
  affix: string;
  modTags: string[];
  ilvl: number;
  variants?: DisplayVariant[];
  modifierIndex?: number;
  sourceLabel?: string;
  baseHint?: string;
  rareOnly?: boolean;
  average?: boolean;
  blocked?: boolean;
  caveat?: string;
  shared?: boolean;
  extra?: string;
  extraRu?: string;
  legacy?: boolean;
}
export type DisplayVariant = Pick<
  DisplayRow,
  'full' | 'ru' | 'affix' | 'ilvl' | 'extra' | 'extraRu' | 'min' | 'max' | 'percent'
>;
export interface TradeStat extends DisplayRow {
  tradeId: string;
  arity: number;
}
export interface Catalog {
  config: Category;
  modifiers: Modifier[];
  rows: DisplayRow[];
  stats: Record<string, TradeStat>;
}
export interface Database {
  categories: Catalog[];
  patch: string;
  date: string;
}
