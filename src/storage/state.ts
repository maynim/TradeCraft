import { attributes, type Catalog } from '../catalog/model';
import {
  blank,
  candidates,
  category,
  currentStatId,
  exactRequirements,
  retiredStat,
} from '../catalog/availability';
import { allRows, group, modes, type State, type Mode, type Row, type Input } from '../engine/model';
interface OldQuery {
  mode?: Mode;
  rows?: (Row & { mode?: Mode })[];
  count?: Input;
  min?: Input;
  pct?: Input;
  auto?: boolean;
  groups?: State['groups'];
  active?: number;
}
type Legacy = Partial<Omit<State, 'base' | 'groups'>> & OldQuery & { base: number; tl?: boolean };
type SavedState = Omit<State, 'requirements'> & { requirements?: State['requirements'] | string };
export function upgradeGroups(old: OldQuery) {
  if (old.groups?.length) return { groups: old.groups, active: old.active ?? 0 };
  const { mode = 'and', rows = [], count = 1, min = '', pct = 85, auto = false } = old;
  const groups = [];
  for (const type of Object.keys(modes) as Mode[]) {
    const list = rows.filter((r) => (r.mode ?? mode) === type).map(({ mode, ...r }) => r);
    if (list.length)
      groups.push({
        ...group(type),
        rows: list,
        ...(type === 'count' ? { count } : type === 'weight' ? { min, auto, pct } : {}),
      });
  }
  if (!groups.length) groups.push(group(mode));
  return {
    groups,
    active: Math.max(
      0,
      groups.findIndex((g) => g.type === mode),
    ),
  };
}
// The only place where the v1 numeric positions and coin namespace have meaning.
export function migrate(catalogs: Catalog[], input: Legacy | SavedState): State {
  const old = structuredClone(input);
  let s: State;
  if (typeof old.base === 'number') {
    const config = category(catalogs, old.base === 6 ? 'coins' : 'jewels').config;
    const { base, tl, rows, mode, count, min, pct, auto, ...rest } = old as Legacy;
    const family = tl ? 'time-lost' : 'regular';
    const id =
      base === 6
        ? 'prospero'
        : base === -1
          ? ''
          : (tl ? 'time-lost-' : '') + ['ruby', 'emerald', 'sapphire'][base];
    s = { ...blank(config), ...rest, category: config.id, base: id, family, ...upgradeGroups(old) };
    for (const r of allRows(s)) r.id = r.id.replace(/^coin\./, 'explicit.');
  } else s = old as State;
  const c = category(catalogs, s.category);
  // The original dropdown represented an exact combination, including "none".
  const saved = old.requirements;
  if (typeof saved === 'string') {
    const parts = saved.split('-');
    const required = attributes.filter((k) => parts.includes(k));
    if (saved !== (required.join('-') || 'none')) throw Error('Неизвестная группа требований.');
    s.requirements = exactRequirements(required);
  }
  // Preserve discontinued three-attribute gloves as a repairable, invalid
  // selection. Never silently replace an exact search with all gloves.
  if (s.category === 'gloves' && ['grand-manchettes', 'runeforged-grand-manchettes'].includes(s.base)) {
    s.base = '';
    s.requirements = exactRequirements([...attributes]);
  }
  const retiredGloves =
    s.category === 'gloves' &&
    !s.base &&
    s.family === 'regular' &&
    attributes.every((k) => s.requirements?.[k] === 'required');
  if ((!retiredGloves && !candidates(c, s).length) || !s.groups?.length || !s.groups[s.active])
    throw Error('Неизвестная база или группа.');
  for (const g of s.groups) {
    if (!Object.hasOwn(modes, g.type) || !Array.isArray(g.rows)) throw Error('Неизвестная группа.');
    for (const r of g.rows) {
      r.id = currentStatId(c.config, r.id);
      if (!Object.hasOwn(c.stats, r.id) && !retiredStat(c.config, r.id))
        throw Error('Неизвестный фильтр ' + r.id);
    }
  }
  return s;
}

const legacyKey = (key: string) =>
  key === 'draft:coins' ? 'coinDraft' : key === 'draft:jewels' ? 'draft' : key;
export function storage(backend: () => Storage) {
  let ok = true;
  return {
    get ok() {
      return ok;
    },
    get<T>(key: string, fallback: T): T {
      try {
        const value =
          backend().getItem('tradecraft.v2.' + key) ?? backend().getItem('tradecraft.v1.' + legacyKey(key));
        return value === null ? fallback : (JSON.parse(value) ?? fallback);
      } catch {
        ok = false;
        return fallback;
      }
    },
    put(key: string, value: unknown) {
      try {
        backend().setItem('tradecraft.v2.' + key, JSON.stringify(value));
        return true;
      } catch {
        ok = false;
        return false;
      }
    },
  };
}
