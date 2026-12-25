import type { Attribute } from '../catalog/model';

// Missing keys leave that attribute unrestricted in both the catalog and Trade.
export type Requirements = Partial<Record<Attribute, 'required' | 'excluded'>>;
export type Input = number | string;
export type Mode = 'and' | 'count' | 'weight';
export interface Row {
  id: string;
  w: Input;
  lo: Input;
  hi: Input;
}
export interface Group {
  type: Mode;
  rows: Row[];
  count: Input;
  countMax: Input;
  min: Input;
  max: Input;
  auto: boolean;
  pct: Input;
  balanceBy?: 'mid' | 'max';
  collapsed?: boolean;
}
export interface Selection {
  category: string;
  family: string;
  base: string;
  requirements?: Requirements;
  rarity: string;
  corrupt: string;
  itemLevel?: number;
  properties?: Record<string, { min?: Input; max?: Input }>;
}
export interface State extends Selection {
  league: string;
  status: string;
  price: Input;
  currency: string;
  groups: Group[];
  active: number;
}
export const num = (v?: Input | null) =>
  v === '' || v == null ? null : Number(String(v).trim().replace(',', '.'));
// A lower bound on the item level doesn't exclude low-level modifiers.
export const levelCap = (s: Selection) => s.itemLevel ?? num(s.properties?.itemLevel?.max) ?? Infinity;
export const round = (n: number) => Math.round(n * 1e5) / 1e5;
export const group = (type: Mode): Group => ({
  type,
  rows: [],
  count: 1,
  countMax: '',
  min: '',
  max: '',
  auto: false,
  pct: 85,
});
export const row = (id: string, w: Input = 1): Row => ({ id, w, lo: '', hi: '' });
export const allRows = (s: State) => s.groups.flatMap((g) => g.rows);
export const modes = { and: 'AND', count: 'COUNT', weight: 'Weighted Sum' };
export const leagues = ['Conquerors of Wraeclast', 'HC Conquerors of Wraeclast', 'Standard', 'Hardcore'];
export const currencies = {
  divine: 'Divine Orb',
  exalted: 'Exalted Orb',
  chaos: 'Chaos Orb',
  mirror: 'Mirror of Kalandra',
};
export const statuses = {
  available: 'Мгновенный выкуп и онлайн',
  securable: 'Только мгновенный выкуп',
  online: 'Продавец онлайн',
  onlineleague: 'Онлайн в лиге',
  any: 'Любой статус',
};
