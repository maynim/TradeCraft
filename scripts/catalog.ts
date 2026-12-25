import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type {
  Catalog,
  Category,
  Database,
  DisplayRow,
  Modifier,
  Slot,
  Span,
  TradeStat,
} from '../src/catalog/model';
import { blank } from '../src/catalog/availability';
import { rollBounds } from '../src/engine/variants';
import { row } from '../src/engine/model';
import manifest from '../data/manifest.json';
import overrides from '../data/overrides/filters.json';

const read = <T>(path: string): T => JSON.parse(readFileSync(join('data', path + '.json'), 'utf8'));
type Lookup = Record<string, string>;
interface RawMod {
  group: string;
  type: string;
  weightKey: string[];
  weightVal: number[];
  affix: string;
  level: number;
  modTags: string[];
  tradeHashes: Record<string, string[]>;
}
type RawFile = Record<string, RawMod>;
const trade = new Map(
  read<{ entries: { id: string; text: string }[] }[]>('raw/TradeSiteStats')
    .flatMap((g) => g.entries)
    .map((e) => [e.id, e.text]),
);
const lookup = (obj: Lookup, key: string) => (Object.hasOwn(obj, key) ? obj[key] : '');
const token = /\(([\d.]+)-([\d.]+)\)|(\d+(?:\.\d+)?)/g;
function values(text: string, count: number) {
  const matches = Array.from(text.matchAll(token));
  // Prefer variable rolls over fixed constants in descriptions (e.g. metres travelled).
  const variable = matches.filter((m) => m[1]);
  const selected = variable.length === count ? variable : matches.slice(0, count);
  const rolls = selected.map((m) => [Number(m[1] ?? m[3]), Number(m[2] ?? m[3])] as Span);
  if (rolls.some(([a, z]) => !Number.isFinite(a + z) || a > z)) throw Error('Invalid roll ' + text);
  return { rolls, number: selected[0]?.[0] };
}

function combine(a: DisplayRow, b: DisplayRow) {
  const lo = a.min === null ? b.min : b.min === null ? a.min : Math.min(a.min, b.min);
  const hi = lo === null ? null : Math.max(a.max ?? 0, b.max ?? 0);
  const fmt = (s: string) => s.replace(/\([\d.]+[-–][\d.]+\)/, '(' + lo + '–' + hi + ')');
  const source = /\([\d.]+[-–][\d.]+\)/.test(a.full) ? a : b;
  if (!a.extra && b.extra) a.paired = { en: b.en, ru: b.ru, full: b.full, ilvl: b.ilvl };
  a.extra ||= b.extra;
  a.tierText.push(...b.tierText);
  a.ilvl = Math.min(a.ilvl, b.ilvl);
  a.modTags = Array.from(new Set([...a.modTags, ...b.modTags]));
  a.baseIds = Array.from(new Set([...a.baseIds, ...b.baseIds]));
  if (a.min !== b.min || a.max !== b.max) {
    a.en = fmt(source.en);
    a.ru = fmt(source.ru);
    a.full = fmt(source.full);
    a.min = lo;
    a.max = hi;
  }
}

export function compile(
  config: Category,
  files: Record<string, RawFile>,
  labels: Lookup,
  strict = true,
): Catalog {
  const rows = new Map<string, DisplayRow>(),
    stats: Record<string, TradeStat> = {},
    mods = new Map<string, Modifier>();
  const tags = config.baseFile
    ? read<Record<string, { tags: Record<string, boolean> }>>('raw/' + config.baseFile)
    : {};
  if (
    new Set(config.bases.map((b) => b.id)).size !== config.bases.length ||
    config.bases.some((b) => !b.id || !Object.hasOwn(config.families, b.family)) ||
    !config.tabs.all ||
    !config.bases.some((b) => b.id === config.defaultBase)
  )
    throw Error('Invalid bases ' + config.id);
  for (const rules of [config.limits, ...config.bases.map((b) => b.limits ?? config.limits)]) {
    if (
      !(rules.rare || rules.magic) ||
      Object.values(rules).some((rule) => [rule.P, rule.S].some((n) => !Number.isInteger(n) || n < 0))
    )
      throw Error('Invalid affix limits ' + config.id);
  }
  for (const src of config.sources)
    for (const [key, m] of Object.entries(files[src.file])) {
      if (src.tagContains && !m.weightKey.some((t) => t.includes(src.tagContains!))) continue;
      const bases = config.bases
        .filter((b) => {
          const baseTags = b.tags ?? tags[b.name].tags;
          return m.weightVal[m.weightKey.findIndex((t) => baseTags[t])] > 0;
        })
        .map((b) => b.id);
      if (!bases.length) continue;
      if (
        !m.group ||
        !Number.isFinite(m.level) ||
        m.weightKey.length !== m.weightVal.length ||
        (src.kind !== 'enchant' && !['Prefix', 'Suffix'].includes(m.type))
      )
        throw Error('Invalid modifier ' + key);
      const slot: Slot = src.kind === 'enchant' ? 'E' : m.type === 'Prefix' ? 'P' : 'S';
      const affix = m.affix.replace(/^-\s*/, '');
      const ilvl = Math.max(1, m.level);
      const effects = [];
      for (const [h, strings] of Object.entries(m.tradeHashes)) {
        const binding = key + ':' + h;
        if (overrides.ignore.includes(binding)) continue;
        const id = src.kind + '.stat_' + h + lookup(overrides.variants, binding);
        const template = trade.get(id);
        if (!template) throw Error('Unknown Trade filter ' + id + ' in ' + key);
        const full = strings.join(' '),
          arity = (template.match(/#/g) || []).length;
        const { rolls, number } = values(full, arity);
        if (rolls.length !== arity && !overrides.mismatch.includes(h) && !lookup(overrides.blocked, h))
          throw Error('Unexpected number of values in ' + binding);
        const scalar = arity === 1 && rolls.length === 1;
        const [a, z] = scalar ? rolls[0] : [null, null];
        const label = labels[binding] ?? labels[id];
        if (!label && strict) throw Error('Missing translation ' + binding + ' ' + id);
        const ru = label?.replace('#', number ?? '#') ?? full;
        const n = full.startsWith('Notable Passive') ? 2 : full.startsWith('Small Passive') ? 1 : 0;
        const en = config.showAffix
          ? full
          : full
              .replace(/^(Small|Notable) Passive Skills in Radius also grant /, '')
              .replace(/\([\d.]+-[\d.]+\)|\d+(?:\.\d+)?/, '#')
              .replace(/^#% increased /, '')
              .replace(/^\+?#%? to /, '')
              .replace(/^#% (faster |reduced |Surpassing )/, '$1')
              .replace(/^./, (m) => m.toUpperCase());
        const inv =
          (full.includes('reduced') && template.includes('increased')) ||
          (full.includes('slower') && template.includes('faster'));
        const blocked = lookup(overrides.blocked, h);
        const caveat = [
          blocked,
          src.legacy ? 'Фильтр прежней версии монеты. Проверьте результаты на Trade.' : '',
          overrides.mismatch.includes(h) ? 'Название в Trade отличается: ' + template : '',
          lookup(overrides.warnings, h),
        ]
          .filter(Boolean)
          .join(' ');
        const extra = Object.entries(m.tradeHashes)
          .filter(([hash]) => hash !== h && !overrides.ignore.includes(key + ':' + hash))
          .map(([, s]) => s.join(' '))
          .join(' ');
        const item: DisplayRow = {
          group: m.group,
          id,
          baseIds: bases,
          en,
          ru,
          full,
          nodeType: n,
          slot,
          min: a,
          max: z,
          percent: !!number && full.includes(number + '%'),
          inverted: inv,
          affix: affix,
          modTags: m.modTags.filter((t) => !t.endsWith('_mod')),
          ilvl,
          tierText: [full],
          legacy: src.legacy,
          ...(extra && { extra }),
          ...(caveat && { caveat }),
          ...(blocked && { blocked: true }),
        };
        const displayKey = config.showAffix ? [id, slot, affix].join(':') : id;
        const prev = rows.get(displayKey);
        if (prev) combine(prev, item);
        else rows.set(displayKey, { ...item, tierText: [full] });
        const stat = stats[id];
        if (!stat) stats[id] = { ...item, tradeId: id, arity };
        else {
          if (stat.inverted !== inv) throw Error('Conflicting Trade direction ' + id);
          if (stat.slot !== slot || stat.affix !== affix) stat.shared = true;
          if (stat.slot !== slot) stat.slot = 'PS';
          combine(stat, item);
        }
        if (!blocked) effects.push({ statId: id, rolls });
      }
      if (!effects.length) continue;
      const group = src.exclusive ?? (lookup(overrides.groups, key) || m.group);
      const modKey = JSON.stringify([src.file, group, slot, bases, effects.map((e) => e.statId)]);
      if (!mods.has(modKey))
        mods.set(modKey, { group, slot, bases, tiers: [], corrupted: src.corrupted, legacy: src.legacy });
      mods.get(modKey)!.tiers.push({ id: key, itemLevel: ilvl, affix, effects });
    }
  const catalog = { config, modifiers: [...mods.values()], rows: [...rows.values()], stats };
  if (!catalog.rows.length) throw Error('Empty catalog ' + config.id);
  for (const m of catalog.rows) if (stats[m.id].shared) m.shared = true;
  for (const m of Object.values(stats))
    if (m.shared && m.min !== null) {
      const spans = Object.keys(config.families)
        .map((family) => rollBounds(catalog, { ...blank(config), base: '', family }, row(m.id)))
        .filter((r): r is Span => !!r);
      if (!spans.length) throw Error('Unreachable stat ' + m.id);
      m.min = Math.min(...spans.map((r) => r[0]));
      m.max = Math.max(...spans.map((r) => r[1]));
      m.en = m.full = trade.get(m.tradeId)!;
      m.ru = m.ru.replace(/\([\d.]+[-–][\d.]+\)|\d+(?:\.\d+)?/, '#');
    }
  return catalog;
}
export function loadDatabase(): Database {
  const ids = read<string[]>('categories/index');
  if (!ids.length || new Set(ids).size !== ids.length) throw Error('Invalid category registry');
  const categories = ids.map((id) => {
    const config = read<Category>('categories/' + id);
    if (config.id !== id) throw Error('Unexpected category ID ' + config.id);
    const sources = config.sources.filter((src) => !src.legacy).map((src) => src.file);
    if (config.baseFile) sources.push(config.baseFile);
    for (const file of sources)
      if (!manifest.files.includes(file)) throw Error('Missing source in manifest ' + file);
    const files = Object.fromEntries(
      config.sources.map((src) => [src.file, read<RawFile>(src.legacy ? src.file : 'raw/' + src.file)]),
    );
    return compile(config, files, read('translations/' + id));
  });
  return { categories, patch: manifest.patch, date: manifest.date };
}
