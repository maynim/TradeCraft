export type Span = [number, number];
export type Slot = 'P' | 'S' | 'E' | 'I';
export type Limits = { P: number; S: number };
export interface Base {
  id: string;
  name: string;
  ru?: string;
  family: string;
  icon?: number;
  tags?: Record<string, boolean>;
  limits?: Record<string, Limits>;
  implicitMods?: string[];
  skillIds?: Record<string, string>;
  extraSkills?: string[];
  weapon?: Record<string, number>;
  armour?: Record<string, number>;
}
export interface Source {
  file: string;
  kind: string;
  label?: string;
  tagLabels?: Record<string, string>;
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
  aliases?: string[];
  defaultBase: string;
  allBases?: string;
  defaultRarity: string;
  limits: Record<string, Limits>;
  families: Record<string, string>;
  bases: Base[];
  tabs: Record<string, string>;
  showAffix?: boolean;
  tiered?: boolean;
  averageRolls?: string[];
  sources: Source[];
  baseFile?: string;
  // Trade filter sections outside stat groups, e.g. weapon or armour properties.
  properties?: Record<string, { section: string; key: string; label: string }>;
}
export interface Effect {
  statId: string;
  rolls: Span[];
}
export interface Tier {
  id: string;
  itemLevel: number;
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
