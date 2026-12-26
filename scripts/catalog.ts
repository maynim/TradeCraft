import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { attributes, type Attribute } from '../src/catalog/model';
import type {
  Base,
  Catalog,
  Category,
  Database,
  DisplayRow,
  DisplayVariant,
  Modifier,
  Slot,
  Source,
  Span,
  TradeStat,
} from '../src/catalog/model';
import { blank, variantRu } from '../src/catalog/availability';
import { equipmentProperties } from '../src/catalog/equipment';
import { meanDamage, rollBounds } from '../src/engine/variants';
import { row } from '../src/engine/model';
import manifest from '../data/manifest.json';
import overrides from '../data/overrides/filters.json';
import { weaponCategory, type WeaponSpec } from './weapons';

const read = <T>(path: string): T => JSON.parse(readFileSync(join('data', path + '.json'), 'utf8'));
type Lookup = Record<string, string>;
interface RawBase {
  tags: Record<string, boolean>;
  implicit?: string;
  armour?: Base['armour'];
  weapon?: Base['weapon'];
  spirit?: number;
  req?: Partial<Record<Attribute | 'level', number>> | [];
}
interface RawMod {
  group: string;
  mapTiers?: Span;
  rewards?: Record<string, number>;
  type: string;
  weightKey: string[];
  weightVal: number[];
  affix: string;
  level: number;
  modTags: string[];
  tags?: string[];
  tradeHashes: Record<string, string[]>;
}
type RawFile = Record<string, RawMod>;
const trade = new Map(
  read<{ entries: { id: string; text: string }[] }[]>('raw/TradeSiteStats')
    .flatMap((g) => g.entries)
    .map((e) => [e.id, e.text]),
);
const lookup = (obj: Lookup, key: string) => (Object.hasOwn(obj, key) ? obj[key] : '');
const skillFilters = [...trade].filter(([id]) => id.startsWith('skill.'));

// Each variant grants one skill. Its level is a Trade roll, independent of the item level.
function grantedSkills(base: Base, implicit = '') {
  const skills = new Map<string, Span>();
  if (base.grantedSkills) {
    for (const id of base.grantedSkills) skills.set(id, [1, 20]);
    return skills;
  }
  for (const line of implicit.split('\n')) {
    if (!line.includes('Grants Skill: Level')) continue;
    const match = line.match(/Grants Skill: Level \((\d+)-(\d+)\) (.+)$/);
    if (!match) throw Error('Unknown granted skill format on ' + base.name);
    const [, lo, hi, name] = match;
    let id = base.skillIds?.[name];
    if (!id) {
      const filters = skillFilters.filter(([, text]) => text === 'Grants Skill: Level # ' + name);
      if (filters.length !== 1) throw Error('Missing or ambiguous Trade skill ' + name);
      id = filters[0][0];
    }
    skills.set(id, [Number(lo), Number(hi)]);
  }
  // Additional variants share the base's level range until they appear in RePoE.
  const extra = base.extraSkills?.filter((id) => !skills.has(id));
  if (extra?.length) {
    const ranges = [...skills.values()];
    if (!ranges.length || ranges.some(([a, z]) => a !== ranges[0][0] || z !== ranges[0][1]))
      throw Error('Ambiguous skill levels on ' + base.name);
    for (const id of extra) skills.set(id, ranges[0]);
  }
  return skills;
}

const token = /\((-?[\d.]+)-([\d.]+)\)|(\d+(?:\.\d+)?)/g;
function values(text: string, count: number, template = '') {
  // A fixed number in the sentence can precede the actual roll, e.g. 1 Tailwind per 10 Combo.
  if (count === 1 && /\d/.test(template)) {
    const [before, after] = template.split('#');
    if (text.startsWith(before) && text.endsWith(after))
      text = text.slice(before.length, text.length - after.length);
  }
  const matches = Array.from(text.matchAll(token));
  // Prefer variable rolls over fixed constants in descriptions (e.g. metres travelled).
  const variable = matches.filter((m) => m[1]);
  const selected = variable.length === count ? variable : matches.slice(0, count);
  const rolls = selected.map((m) => [Number(m[1] ?? m[3]), Number(m[2] ?? m[3])] as Span);
  if (rolls.some(([a, z]) => !Number.isFinite(a + z) || a > z)) throw Error('Invalid roll ' + text);
  return { rolls, number: selected[0]?.[0] };
}

// Some rolls select a named Trade option. Each choice is an alternative, not a numeric stat.
function expandOptions(file: RawFile, src: Source): RawFile {
  if (!src.optionMods?.length) return file;
  const expanded = { ...file };
  for (const key of src.optionMods) {
    const mod = file[key];
    if (!mod || Object.keys(mod.tradeHashes).length !== 1) throw Error('Invalid option modifier ' + key);
    const [[hash, lines]] = Object.entries(mod.tradeHashes);
    const [range] = values(lines.join(' '), 1).rolls;
    if (!range?.every(Number.isInteger)) throw Error('Invalid option range ' + key);
    delete expanded[key];
    for (let n = range[0]; n <= range[1]; n++) {
      const option = hash + '|' + n;
      const name = trade.get(src.kind + '.stat_' + option);
      if (!name || name.includes('#')) throw Error('Invalid Trade option ' + option);
      expanded[key + '|' + n] = { ...mod, tradeHashes: { [option]: [name] } };
    }
  }
  return expanded;
}

// Only pair an upgraded enchantment with its ordinary counterpart. The exclusive
// file also contains unrelated mods (including jewel upgrades with a default weight).
function withUpgrades(file: RawFile, upgrades: RawFile, affix = 'Kopec'): RawFile {
  const expanded = { ...file };
  for (const [key, mod] of Object.entries(file)) {
    const id = key.replace(/^Corruption/, 'CorruptionUpgrade');
    const upgrade = upgrades[id];
    if (!upgrade || !upgrade.modTags.includes('upgraded_corruption_mod')) continue;
    if (
      upgrade.weightKey.join() !== mod.weightKey.join() ||
      upgrade.weightVal.join() !== mod.weightVal.join()
    )
      continue;
    const same =
      upgrade.group === mod.group &&
      Object.keys(upgrade.tradeHashes).join() === Object.keys(mod.tradeHashes).join();
    // On caster weapons Yaomac replaces chance/flammability with ailment magnitude.
    const changed =
      affix === 'Yaomac' &&
      ['CorruptionIgniteChanceIncrease1', 'CorruptionShockChanceIncrease1'].includes(key);
    if (!same && !changed) continue;
    expanded[key] = { ...mod, affix: 'Vaal' };
    expanded[id] = { ...upgrade, affix };
  }
  return expanded;
}

function variant({ full, ru, affix, ilvl, extra, extraRu, min, max, percent }: DisplayRow): DisplayVariant {
  return { full, ru, affix, ilvl, extra, extraRu, min, max, percent };
}

function combine(a: DisplayRow, b: DisplayRow) {
  const lo = a.min === null ? b.min : b.min === null ? a.min : Math.min(a.min, b.min);
  const hi = lo === null ? null : Math.max(a.max ?? 0, b.max ?? 0);
  const fmt = (s: string) => s.replace(/\([\d.]+[-–][\d.]+\)/, '(' + lo + '–' + hi + ')');
  const source = /\([\d.]+[-–][\d.]+\)/.test(a.full) ? a : b;
  a.extra ||= b.extra;
  a.extraRu ||= b.extraRu;
  if (a.baseHint !== b.baseHint) delete a.baseHint;
  if (!b.rareOnly) delete a.rareOnly;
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
    mods = new Map<string, number>();
  const modifiers: Modifier[] = [];
  const baseData = config.baseFile ? read<Record<string, RawBase>>('raw/' + config.baseFile) : {};
  const rawBase = (b: Base) => baseData[b.name] ?? (b.sourceName ? baseData[b.sourceName] : undefined);
  config = {
    ...config,
    ...(config.equipment && {
      properties: { ...equipmentProperties(config.equipment, config.defenceStats), ...config.properties },
    }),
    bases: config.bases.map((b) => {
      const { armour, weapon, req, spirit } = rawBase(b) ?? {};
      if (spirit && !b.spirit) b = { ...b, spirit };
      if (!b.armour && armour && !Array.isArray(armour)) b = { ...b, armour };
      if (weapon && !Array.isArray(weapon)) b = { ...b, weapon: { ...weapon, ...b.weapon } };
      if (!config.groupByRequirements || b.requirements) return b;
      if (!req) throw Error('Missing attribute requirements for ' + b.name);
      const requirements = attributes.filter((k) => !Array.isArray(req) && (req[k] ?? 0) > 0);
      return { ...b, requirements };
    }),
  };
  if (
    new Set(config.bases.map((b) => b.id)).size !== config.bases.length ||
    config.bases.some((b) => !b.id || !Object.hasOwn(config.families, b.family)) ||
    !config.tabs.all ||
    !config.bases.length ||
    (config.defaultBase !== '' && !config.bases.some((b) => b.id === config.defaultBase))
  )
    throw Error('Invalid bases ' + config.id);
  if (config.tradeFamilies) {
    const subtypes = Object.values(config.tradeFamilies);
    if (
      !config.families.regular ||
      new Set(subtypes.map((f) => f.category)).size !== subtypes.length ||
      config.bases.some((b) => !Object.hasOwn(config.tradeFamilies!, b.family)) ||
      subtypes.some((f) => !f.category || f.defenceStats?.some((id) => !config.properties?.[id]))
    )
      throw Error('Invalid trade families ' + config.id);
  }
  for (const p of Object.values(config.properties ?? {})) {
    if (p.section === 'stats' && trade.get(p.key)?.split('#').length !== 2)
      throw Error('Expected numeric Trade property ' + p.key);
  }
  for (const rules of [config.limits, ...config.bases.map((b) => b.limits ?? config.limits)]) {
    if (
      !(rules.rare || rules.magic) ||
      Object.values(rules).some((rule) => [rule.P, rule.S].some((n) => !Number.isInteger(n) || n < 0))
    )
      throw Error('Invalid affix limits ' + config.id);
  }
  // Grasping Mail grants extra spawn tags to the item. These tags must still
  // respect the weight order, including any earlier body armour exclusions.
  const granted = new Map<Base, Set<string>>();
  const specialBases = new Map<string, Set<string>>();
  for (const [key, section] of Object.entries(config.implicitTagSources ?? {})) {
    const implicit = config.sources.find((s) => s.kind === 'implicit' && files[s.file][key]);
    const tags = implicit && files[implicit.file][key].tags;
    if (!tags?.length || !config.tabs[section]) throw Error('Invalid implicit tag source ' + key);
    for (const b of config.bases) {
      if (!b.implicitMods?.includes(key)) continue;
      if (!specialBases.has(section)) specialBases.set(section, new Set());
      specialBases.get(section)!.add(b.id);
      if (!granted.has(b)) granted.set(b, new Set());
      for (const tag of tags) granted.get(b)!.add(tag);
    }
  }
  for (const src of config.sources) {
    const families = new Map<string, string>();
    for (const [family, groups] of Object.entries(src.groups ?? {})) {
      for (const group of groups) {
        if (families.has(group)) throw Error('Duplicate modifier family for ' + group);
        families.set(group, family);
      }
    }
    const implicit = src.kind === 'implicit';
    const source = expandOptions(files[src.file], src);
    const file = src.upgradeFile ? withUpgrades(source, files[src.upgradeFile], src.upgradeAffix) : source;
    // Guaranteed crafts have no natural spawn weight. Opt in by exact ID per item class.
    for (const [id, label] of Object.entries(src.rareCrafts ?? {})) {
      if (
        src.kind !== 'explicit' ||
        !config.tabs[label] ||
        !Object.hasOwn(file, id) ||
        file[id].weightVal.some((weight) => weight > 0)
      )
        throw Error('Review guaranteed craft ' + id + ' on ' + config.id);
    }
    if (implicit) {
      for (const base of config.bases)
        for (const id of base.implicitMods ?? [])
          if (!Object.hasOwn(file, id)) throw Error('Missing implicit ' + id);
      for (const [id, tier] of Object.entries(src.sharedImplicits ?? {})) {
        if (
          !Object.hasOwn(file, id) ||
          !Number.isInteger(tier.itemLevel) ||
          tier.itemLevel < 1 ||
          tier.excludeBases?.some((key) => !config.bases.some((b) => b.id === key))
        )
          throw Error('Invalid shared implicit ' + id);
      }
    }
    for (const [key, m] of Object.entries(file)) {
      if (src.tagContains && !m.weightKey.some((t) => t.includes(src.tagContains!))) continue;
      const shared = src.sharedImplicits?.[key];
      // Only a configured rune supplies a conditional spawn tag. Preserve earlier base exclusions.
      const runeTag = m.weightKey.find((tag) => src.runes && Object.hasOwn(src.runes, tag));
      const matched = new Set<string>();
      const upgraded = !!src.upgradeFile && m.modTags.includes('upgraded_corruption_mod');
      const craft = src.rareCrafts?.[key];
      const rareOnly = upgraded || !!craft || src.rareOnly;
      const bases = config.bases
        .filter((b) => {
          if (craft) return true;
          if (implicit) return !!shared || b.implicitMods?.includes(key);
          const baseTags = b.tags ?? rawBase(b)?.tags;
          if (!baseTags) throw Error('Missing base tags for ' + b.name);
          const extra = !src.implicitTagsOnUpgradeOnly || upgraded ? granted.get(b) : undefined;
          const index = m.weightKey.findIndex((t) => baseTags[t] || t === runeTag || extra?.has(t));
          if (!(m.weightVal[index] > 0)) return false;
          matched.add(m.weightKey[index]);
          return true;
        })
        .map((b) => b.id);
      if (!bases.length) continue;
      if (
        !m.group ||
        !Number.isFinite(m.level) ||
        m.weightKey.length !== m.weightVal.length ||
        (!implicit && src.kind !== 'enchant' && !['Prefix', 'Suffix'].includes(m.type))
      )
        throw Error('Invalid modifier ' + key);
      const slot: Slot = implicit ? 'I' : src.kind === 'enchant' ? 'E' : m.type === 'Prefix' ? 'P' : 'S';
      const affix = m.affix.replace(/^-\s*/, '');
      const ilvl = implicit ? (shared?.itemLevel ?? 1) : Math.max(1, m.level);
      const sourceLabels = new Set([...matched].map((tag) => src.tagLabels?.[tag]));
      // Include the base's own implicits as well as affixes granted by its tags.
      // Classify individual rows before merging shared Trade stats such as mana.
      const addedSource = [...specialBases].find(([, ids]) => bases.every((id) => ids.has(id)))?.[0];
      const sourceLabel =
        runeTag ??
        craft ??
        src.label ??
        (src.kind === 'explicit' ? addedSource : undefined) ??
        (sourceLabels.size === 1 ? [...sourceLabels][0] : undefined);
      const tierRows: DisplayRow[] = [];
      const entries: { item: DisplayRow; arity: number; full: string }[] = [];
      const effects = [];
      for (const [h, strings] of Object.entries(m.tradeHashes)) {
        const binding = key + ':' + h;
        if (overrides.ignore.includes(binding)) continue;
        const id = src.kind + '.stat_' + h + lookup(overrides.variants, binding);
        const tradeText = trade.get(id);
        if (!tradeText) throw Error('Unknown Trade filter ' + id + ' in ' + key);
        // Some tiers have numerical rolls even though Trade can only test for presence.
        const template = lookup(overrides.displayOnlyRolls, id) || tradeText;
        const rawText = strings.join(' ');
        const repair = (overrides.rollText as Record<string, { from: string; to: string }>)[binding];
        if (repair && rawText !== repair.from) throw Error('Review roll text ' + binding);
        const full = repair?.to ?? rawText,
          arity = (tradeText.match(/#/g) || []).length,
          rollCount = (template.match(/#/g) || []).length;
        if (arity && template !== tradeText) throw Error('Review display-only override for ' + id);
        // Negative ranges in RePoE run from e.g. -25 to -15. Show the magnitude
        // and let the Trade codec invert both the bounds and the weight.
        const negativeRange = config.tiered && arity === 1 && /-\([\d.]+-[\d.]+\)/.test(full);
        const { rolls, number } = values(
          negativeRange ? full.replace(/-\(([\d.]+)-([\d.]+)\)/, '($2-$1)') : full,
          rollCount,
          template,
        );
        // Some numeric Trade stats are worded as "an additional" or "always" in RePoE.
        const fixed = (overrides.fixedRolls as Record<string, number>)[binding];
        if (fixed !== undefined) {
          if (rolls.length || arity !== 1) throw Error('Review fixed roll for ' + binding);
          rolls.push([fixed, fixed]);
        }
        if (rolls.length !== rollCount && !overrides.mismatch.includes(h) && !lookup(overrides.blocked, h))
          throw Error('Unexpected number of values in ' + binding);
        const scalar = arity === 1 && rolls.length === 1;
        // Decay rolls both faster and slower leech under the same signed Trade stat.
        const signedSlower = runeTag && scalar && full.includes('slower') && template.includes('faster');
        if (signedSlower) rolls[0] = [-rolls[0][1], -rolls[0][0]];
        let reduced = full.includes('reduced') && template.includes('increased');
        const less = full.includes('less') && template.includes('more');
        // A Bloodmark can shorten or extend curses. Express its signed roll as
        // increased duration, in the same direction as the Trade filter.
        if (reduced && scalar && rolls[0][0] < 0 && rolls[0][1] > 0) {
          rolls[0] = [-rolls[0][1], -rolls[0][0]];
          reduced = false;
        }
        const average = config.averageRolls?.includes(id);
        if (average && (rolls.length !== 2 || !rolls.flat().every(Number.isInteger)))
          throw Error('Expected two integer damage rolls ' + id);
        const [a, z] = average ? meanDamage(rolls) : scalar ? rolls[0] : [null, null];
        const label = labels[binding] ?? labels[id];
        if (!label && strict) throw Error('Missing translation ' + binding + ' ' + id);
        if (config.tiered && label && (label.match(/#/g) ?? []).length !== rollCount)
          throw Error('Unexpected translation placeholders ' + id);
        const ru = config.tiered ? (label ?? template) : (label?.replace('#', number ?? '#') ?? full);
        const n = full.startsWith('Notable Passive') ? 2 : full.startsWith('Small Passive') ? 1 : 0;
        const en = config.tiered
          ? negativeRange
            ? template.replace('#', '−#')
            : reduced
              ? template.replace('increased', 'reduced')
              : less
                ? template.replace('more', 'less')
                : full.includes('slower') && !signedSlower
                  ? template.replace('faster', 'slower')
                  : template
          : config.showAffix
            ? full
            : full
                .replace(/^(Small|Notable) Passive Skills in Radius also grant /, '')
                .replace(/\([\d.]+-[\d.]+\)|\d+(?:\.\d+)?/, '#')
                .replace(/^#% increased /, '')
                .replace(/^\+?#%? to /, '')
                .replace(/^#% (faster |reduced |Surpassing )/, '$1')
                .replace(/^./, (m) => m.toUpperCase());
        const inv =
          !!negativeRange ||
          reduced ||
          less ||
          (!signedSlower && full.includes('slower') && template.includes('faster'));
        const blocked = lookup(overrides.blocked, h);
        const caveat = [
          blocked,
          src.legacy ? 'Фильтр прежней версии монеты. Проверьте результаты на Trade.' : '',
          overrides.mismatch.includes(h) ? 'Название в Trade отличается: ' + template : '',
          lookup(overrides.warnings, binding) || lookup(overrides.warnings, h),
        ]
          .filter(Boolean)
          .join(' ');
        const item: DisplayRow = {
          group: m.group,
          ...(m.rewards && { rewards: m.rewards }),
          id,
          baseIds: bases,
          en,
          ru,
          full: config.tiered ? en : full,
          nodeType: n,
          slot,
          min: a,
          max: z,
          percent: config.tiered ? template.includes('#%') : !!number && full.includes(number + '%'),
          inverted: inv,
          affix: affix,
          modTags: m.modTags.filter((t) => !t.endsWith('_mod')),
          ilvl,
          sourceLabel,
          ...(addedSource && { baseHint: addedSource }),
          ...(rareOnly && { rareOnly: true }),
          ...(average && { average }),
          legacy: src.legacy,
          ...(caveat && { caveat }),
          ...(blocked && { blocked: true }),
        };
        entries.push({ item, arity, full });
        if (!blocked) effects.push({ statId: id, rolls });
      }
      for (const { item, arity } of entries) {
        const { id, inverted: inv } = item;
        if (entries.length > 1) {
          const others = entries.filter((entry) => entry.item !== item);
          item.extra = others.map((entry) => entry.full).join(' ');
          if (!config.tiered) item.extraRu = others.map((entry) => variantRu(config, entry.item)).join(' ');
        }
        const displayKey = config.tiered
          ? JSON.stringify([id, slot, m.group, runeTag, craft, bases])
          : config.showAffix
            ? [id, slot, affix].join(':')
            : id;
        const prev = rows.get(displayKey);
        if (prev) {
          if (m.rewards && JSON.stringify(prev.rewards) !== JSON.stringify(m.rewards))
            throw Error('Review tier-specific rewards on ' + key);
          // A single Trade filter can represent several rolls with different paired effects.
          if (!config.tiered) (prev.variants ??= [variant(prev)]).push(variant(item));
          combine(prev, item);
        } else rows.set(displayKey, { ...item });
        if (config.tiered) tierRows.push(rows.get(displayKey)!);
        const stat = stats[id];
        if (!stat) stats[id] = { ...item, tradeId: id, arity };
        else {
          if (stat.inverted !== inv) throw Error('Conflicting Trade direction ' + id);
          // A single Trade filter can have a different ceiling on a specific base
          // even if its tiers have the same affix group (e.g. Trarthan Cannon).
          const differentPool =
            config.tiered &&
            slot !== 'I' &&
            (stat.baseIds.length !== bases.length || bases.some((base, i) => base !== stat.baseIds[i]));
          if (
            differentPool ||
            stat.slot !== slot ||
            (config.tiered ? stat.group !== m.group : stat.affix !== affix)
          )
            stat.shared = true;
          if (stat.slot !== slot) stat.slot = 'PS';
          combine(stat, item);
        }
      }
      if (!effects.length) continue;
      const natural = lookup(overrides.groups, key) || families.get(m.group) || m.group;
      const group = shared ? natural : (src.exclusive ?? natural);
      const affixGroup = config.tiered && (slot === 'P' || slot === 'S') ? natural : undefined;
      const modKey = JSON.stringify([
        src.file,
        group,
        affixGroup,
        slot,
        runeTag,
        craft,
        bases,
        effects.map((e) => e.statId),
      ]);
      let index = mods.get(modKey);
      if (index === undefined) {
        index = modifiers.length;
        mods.set(modKey, index);
        modifiers.push({
          group,
          affixGroup,
          slot,
          bases,
          tiers: [],
          corrupted: src.corrupted,
          legacy: src.legacy,
        });
      }
      modifiers[index].tiers.push({
        id: key,
        itemLevel: ilvl,
        affix,
        effects,
        ...(rareOnly && { rareOnly: true }),
        ...(m.mapTiers && { mapTiers: m.mapTiers }),
        excludeBases: m.mapTiers
          ? config.bases
              .filter((b) => !b.mapTier || b.mapTier < m.mapTiers![0] || b.mapTier > m.mapTiers![1])
              .map((b) => b.id)
          : shared?.excludeBases,
      });
      for (const r of tierRows) r.modifierIndex = index;
    }
    // Keep old Trade links and saved groups readable. Only the unlocked affixes
    // belong in the picker, so the rune itself never gets a catalog row.
    for (const [tag, { name, filter: id }] of Object.entries(src.runes ?? {})) {
      const full = trade.get(id);
      const title = config.tabs[tag];
      const unlocked = [...rows.values()].filter((r) => r.sourceLabel === tag);
      if (
        !title ||
        !name ||
        !id.startsWith('rune.stat_') ||
        !full ||
        full.includes('#') ||
        !labels[id] ||
        stats[id] ||
        !unlocked.length
      )
        throw Error('Invalid rune source ' + config.id + ' ' + tag);
      const baseIds = [...new Set(unlocked.flatMap((r) => r.baseIds))];
      const group = 'rune:' + tag;
      const item: DisplayRow = {
        group,
        id,
        baseIds,
        full,
        affix: name,
        sourceLabel: tag,
        slot: 'R',
        en: name + ' · ' + full,
        ru: title + ' · ' + labels[id],
        ilvl: 1,
        min: null,
        max: null,
        percent: false,
        inverted: false,
        nodeType: 0,
        modTags: ['rune'],
        modifierIndex: modifiers.length,
      };
      modifiers.push({
        group,
        bases: baseIds,
        slot: 'R',
        tiers: [{ id, affix: name, itemLevel: 1, effects: [{ statId: id, rolls: [] }] }],
      });
      stats[id] = { ...item, tradeId: id, arity: 0 };
    }
  }
  for (const base of config.bases) {
    for (const [id, [min, max]] of grantedSkills(base, rawBase(base)?.implicit)) {
      const en = trade.get(id);
      const ru = labels[id] ?? (strict ? undefined : en);
      if (
        !id.startsWith('skill.') ||
        !en?.startsWith('Grants Skill: Level # ') ||
        !ru ||
        ru.split('#').length !== 2 ||
        min > max
      )
        throw Error('Invalid granted skill ' + id + ' on ' + base.name);
      const group = 'BaseImplicit';
      // Multiple weapons can grant the same skill at the same levels (e.g. Parry).
      // Preserve separate rows for variants with different level ranges.
      const rowKey = base.grantedSkills ? JSON.stringify([id, min, max]) : base.id + ':' + id;
      const existing = rows.get(rowKey);
      if (existing) {
        existing.baseIds.push(base.id);
        continue;
      }
      const item: DisplayRow = {
        group,
        id,
        baseIds: [base.id],
        en,
        full: en,
        ru,
        slot: 'I',
        min,
        max,
        ilvl: 1,
        nodeType: 0,
        percent: false,
        inverted: false,
        affix: '',
        modTags: ['skill'],
        modifierIndex: modifiers.length,
        sourceLabel: 'skills',
      };
      modifiers.push({
        group,
        slot: 'I',
        bases: item.baseIds,
        tiers: [{ id, itemLevel: 1, affix: '', effects: [{ statId: id, rolls: [[min, max]] }] }],
      });
      rows.set(rowKey, item);
      if (stats[id]) combine(stats[id], item);
      else stats[id] = { ...item, tradeId: id, arity: 1 };
    }
  }
  const catalog = { config, modifiers, rows: [...rows.values()], stats };
  // Keep the extra incompatibility only when two distinct sources share a natural affix group.
  // Two exclusive sources can also collide without a natural tier, e.g.
  // maximum block chance from either Bloodmark or Desecrated.
  const sourcesByAffix = new Map<string, Set<string>>();
  for (const { affixGroup, group } of modifiers) {
    if (!affixGroup) continue;
    if (!sourcesByAffix.has(affixGroup)) sourcesByAffix.set(affixGroup, new Set());
    sourcesByAffix.get(affixGroup)!.add(group);
  }
  for (const m of modifiers)
    if (m.affixGroup && sourcesByAffix.get(m.affixGroup)!.size === 1) delete m.affixGroup;
  for (const mod of catalog.modifiers) mod.tiers.sort((a, b) => a.itemLevel - b.itemLevel);
  // The tier of a Waystone determines both the roll and whether the affix exists.
  if (config.tradeCategory === 'map.waystone') {
    for (const r of catalog.rows) {
      const mod = modifiers[r.modifierIndex!];
      r.baseIds = mod.bases.filter((id) => mod.tiers.some((t) => !t.excludeBases?.includes(id)));
    }
    for (const stat of Object.values(stats))
      stat.baseIds = [...new Set(catalog.rows.filter((r) => r.id === stat.id).flatMap((r) => r.baseIds))];
  }
  if (!catalog.rows.length) throw Error('Empty catalog ' + config.id);
  for (const [old, current] of Object.entries(config.statAliases ?? {})) {
    if (stats[old] || !stats[current] || trade.get(old) !== trade.get(current))
      throw Error('Review Trade alias ' + old + ' on ' + config.id);
  }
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
  const cache: Record<string, RawFile> = {};
  const source = (key: string) => (cache[key] ??= read<RawFile>(key));
  const categories = ids.map((id) => {
    const spec = read<Category | WeaponSpec>('categories/' + id);
    const config = 'profile' in spec ? weaponCategory(spec) : spec;
    if (config.id !== id) throw Error('Unexpected category ID ' + config.id);
    const sources = config.sources
      .filter((src) => !src.legacy)
      .flatMap((src) => (src.upgradeFile ? [src.file, src.upgradeFile] : [src.file]));
    if (config.baseFile) sources.push(config.baseFile);
    for (const file of sources)
      if (!manifest.files.includes(file) && !manifest.atlas.files.includes(file))
        throw Error('Missing source in manifest ' + file);
    const files: Record<string, RawFile> = {};
    for (const src of config.sources) {
      files[src.file] = source(src.legacy ? src.file : 'raw/' + src.file);
      if (src.upgradeFile) files[src.upgradeFile] = source('raw/' + src.upgradeFile);
    }
    if (id === 'sceptres') {
      // The current RePoE snapshot omits the two natural Puppet Master tiers and Adaptive Alloy.
      if (Object.values(files.ModItem).some((m) => Object.hasOwn(m.tradeHashes, '2840930496')))
        throw Error('Review Puppet Master overrides in sceptres');
      files.ModItem = { ...files.ModItem, ...source('overrides/sceptres') };
    }
    return compile(config, files, read('translations/' + ('profile' in spec ? 'weapons' : id)));
  });
  return { categories, patch: manifest.patch, date: manifest.date };
}
