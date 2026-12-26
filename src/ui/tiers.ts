import {
  attributes,
  type Attribute,
  type Base,
  type Catalog,
  type DisplayRow,
  type Span,
  type Tier,
} from '../catalog/model';
import type { Requirements, State } from '../engine/model';
import { levelCap } from '../engine/model';
import { meanDamage } from '../engine/variants';
import {
  candidates,
  commonRequirements,
  limitsFor,
  matchesRequirements,
  mapBounds,
  validMapBounds,
  visibleTier,
  variantRu,
} from '../catalog/availability';
import { esc, options } from './dom';
import { icon } from '../gems';

type Language = 'ru' | 'en';
const name = (base: { name: string; ru?: string }, lang: Language) => (lang === 'ru' && base.ru) || base.name;

const defences = {
  BlockChance: { ru: 'Блок', en: 'Block' },
  Armour: { ru: 'Броня', en: 'Armour' },
  Evasion: { ru: 'Уклонение', en: 'Evasion' },
  EnergyShield: { ru: 'Энерг. щит', en: 'Energy Shield' },
  Ward: { ru: 'Рунический барьер', en: 'Runic Ward' },
};
const defenceKeys = Object.keys(defences) as (keyof typeof defences)[];
const shortDefence = { BlockChance: 'Блок', Armour: 'AR', Evasion: 'EV', EnergyShield: 'ES', Ward: 'Ward' };

const attributeNames = { str: 'Сила', dex: 'Ловкость', int: 'Интеллект' };
const ruleLabels = { excluded: 'Исключить', any: 'Неважно', required: 'Обязательно' };
const ruleIcons = { excluded: icon('x'), any: '<span class="anyRule"></span>', required: icon('check') };

function combinationLabel(keys: Attribute[]) {
  const label = keys.join('/').toUpperCase();
  return label === 'DEX/INT' ? 'INT/DEX' : label;
}

export function requirementLabel(rules: Requirements) {
  const required = combinationLabel(attributes.filter((k) => rules[k] === 'required'));
  const excluded = combinationLabel(attributes.filter((k) => rules[k] === 'excluded'));
  if (attributes.every((k) => rules[k])) return required ? 'Только ' + required : 'Без требований';
  return [required && 'С ' + required, excluded && 'Без ' + excluded].filter(Boolean).join(' · ');
}

function requirementButtons(rules: Requirements, bases: Base[]) {
  const buttons = attributes.map((k) => {
    const active = rules[k] ?? 'any';
    const code = k.toUpperCase();
    const controls = (['excluded', 'any', 'required'] as const).map((rule) => {
      const label = code + ' · ' + ruleLabels[rule];
      const next = { ...rules, [k]: rule };
      const disabled = rule !== 'any' && !bases.some((b) => matchesRequirements(b, next));
      const title = disabled
        ? 'Нет баз с таким сочетанием требований'
        : attributeNames[k] + ' · ' + ruleLabels[rule];
      return `<button data-attribute="${k}" data-rule="${rule}" aria-pressed="${active === rule}"
        aria-label="${label}" title="${title}" ${disabled ? 'disabled' : ''}>${ruleIcons[rule]}</button>`;
    });
    return `<div class="attribute ${k}" role="group" aria-label="${attributeNames[k]}" data-state="${active}">
      <div class="attributeLabel"><b>${code}</b><span>${ruleLabels[active]}</span></div>
      <div class="attributeOptions">${controls.join('')}</div>
    </div>`;
  });
  return `<div class="requirements" role="group" aria-label="Требуемые характеристики">${buttons.join('')}</div>`;
}

function defenceSummary(bases: Base[], lang: Language) {
  const parts: string[] = [];
  const profiles = bases.flatMap((b) => (b.alternateArmour ? [b.armour, b.alternateArmour] : [b.armour]));
  for (const k of defenceKeys) {
    const values = profiles.map((profile) => profile?.[k] ?? 0);
    const max = Math.max(...values);
    if (max > 0) {
      const label = defences[k][lang];
      parts.push(
        `<span class="defenceValue" title="${label}" data-short="${k === 'BlockChance' ? label : shortDefence[k]}"><span>${label}</span> <b>${spanValue([Math.min(...values), max])}${k === 'BlockChance' ? '%' : ''}</b></span>`,
      );
    }
  }
  return parts.join(' · ');
}

function baseSelect(c: Catalog, s: State, lang: Language, list: Base[]) {
  const { tradeFamilies, families } = c.config;
  const family = tradeFamilies?.[s.family];
  const all = family ? 'Все ' + families[s.family].toLowerCase() : (c.config.allBases ?? 'Все базы');
  const collator = new Intl.Collator(lang);
  const sorted = [...list].sort((a, b) => collator.compare(name(a, lang), name(b, lang)));
  const choices = (bs: Base[]) => options(Object.fromEntries(bs.map((b) => [b.id, name(b, lang)])), s.base);
  const groups =
    tradeFamilies && !family
      ? Object.keys(tradeFamilies)
          .map(
            (key) =>
              `<optgroup label="${esc(families[key])}">${choices(sorted.filter((b) => b.family === key))}</optgroup>`,
          )
          .join('')
      : choices(sorted);
  const selected = list.find((b) => b.id === s.base);
  return `<div class="baseChoice">${icon(family?.shortcutIcon ?? c.config.icon)}
    <select aria-label="База предмета" title="${esc(selected ? name(selected, lang) : all)}">${options({ '': all }, s.base)}${groups}</select></div>`;
}

function weaponSummary(weapon: NonNullable<Base['weapon']>, lang: Language) {
  const damage = { Physical: 'Физ.', Fire: 'Огонь', Cold: 'Холод', Lightning: 'Молния', Chaos: 'Хаос' };
  const parts: string[] = [];
  const format = (n: number) => n.toLocaleString(lang);
  for (const [type, ru] of Object.entries(damage)) {
    const min = weapon[type + 'Min'],
      max = weapon[type + 'Max'];
    if (max > 0)
      parts.push(
        `<span class="${type.toLowerCase()}">${lang === 'ru' ? ru : type} <b>${spanValue([min, max])}</b></span>`,
      );
  }
  if (weapon.AttackRateBase)
    parts.push(`<span><b>${format(weapon.AttackRateBase)}</b> ${lang === 'ru' ? 'атак/с' : 'APS'}</span>`);
  if (weapon.CritChanceBase !== undefined)
    parts.push(`<span>${lang === 'ru' ? 'Крит' : 'Crit'} <b>${format(weapon.CritChanceBase)}%</b></span>`);
  if (weapon.ReloadTimeBase)
    parts.push(
      `<span>${lang === 'ru' ? 'Перезарядка' : 'Reload'} <b>${format(weapon.ReloadTimeBase)} ${lang === 'ru' ? 'с' : 's'}</b></span>`,
    );
  if (weapon.Range && weapon.Range < 100)
    parts.push(
      `<span>${lang === 'ru' ? 'Дальность' : 'Range'} <b>${format(weapon.Range / 10)} ${lang === 'ru' ? 'м' : 'm'}</b></span>`,
    );
  return `<span class="weaponStats" title="Базовые характеристики без качества и модификаторов">${parts.join('')}</span>`;
}

// Hybrid affixes can share the same primary line.
function pairedEffect(c: Catalog, m: DisplayRow, tier: Tier, lang: Language) {
  if (!m.extra || !c.config.equipment) return '';
  if (tier.effects.length === 3) {
    // A hybrid can grant two flat defences and a percentage bonus to both.
    return tier.effects
      .filter((e) => e.statId !== m.id)
      .map(({ statId }) => {
        const stat = c.stats[statId];
        const keys = defenceKeys.filter((k) => stat.en.includes(defences[k].en));
        return (stat.percent ? '% ' : '+') + keys.map((k) => shortDefence[k]).join('/');
      })
      .join(', ');
  }
  const other = tier.effects.find((e) => e.statId !== m.id);
  if (!other) return '';
  const text = c.stats[other.statId].en;
  if (text.includes('all Attributes')) return lang === 'ru' ? 'Характеристики' : 'Attributes';
  if (text.includes('Spell Damage')) return lang === 'ru' ? 'Урон чар' : 'Spell damage';
  if (text.includes('Spell Skills')) return lang === 'ru' ? 'Уровень чар' : 'Spell level';
  if (text.includes('Minions')) return lang === 'ru' ? 'Приспешники' : 'Minions';
  if (text.includes('Cast Speed')) return lang === 'ru' ? 'Скорость чар' : 'Cast speed';
  if (text.includes('Extra Cold Damage')) return lang === 'ru' ? 'Доп. холод' : 'Extra cold';
  if (text.includes('Critical Hit Chance')) return lang === 'ru' ? 'Шанс крита' : 'Crit chance';
  if (text.includes('Mana Regeneration')) return lang === 'ru' ? 'Реген. маны' : 'Mana regen';
  if (text.includes('increased Physical Damage')) return lang === 'ru' ? 'Физ. урон' : 'Phys. damage';
  if (text.includes('Companions')) return lang === 'ru' ? 'Спутники' : 'Companions';
  if (text.includes('while your Companion')) return lang === 'ru' ? 'Рядом со спутником' : 'With companion';
  if (text.includes('Attack Speed (Local)')) return lang === 'ru' ? 'Скорость атаки' : 'Attack speed';
  if (text.includes('Spirit')) return lang === 'ru' ? 'Дух' : 'Spirit';
  if (text.includes('maximum Life')) return lang === 'ru' ? 'Здоровье' : 'Life';
  if (text.includes('maximum Mana')) return lang === 'ru' ? 'Мана' : 'Mana';
  if (text.includes('Light Radius')) return lang === 'ru' ? 'Обзор' : 'Light Radius';
  if (text.includes('Accuracy Rating')) return lang === 'ru' ? 'Меткость' : 'Accuracy';
  if (text.includes('Stun Threshold')) return lang === 'ru' ? 'Порог оглушения' : 'Stun Threshold';
  return defenceKeys
    .filter((k) => text.includes(defences[k].en))
    .map((k) => defences[k][lang])
    .join(' + ');
}

function ranges(tiers: Tier[], id: string) {
  const values = tiers.map((t) => t.effects.find((e) => e.statId === id)!.rolls);
  return values[0].map((_, i): Span => [
    Math.min(...values.map((v) => v[i][0])),
    Math.max(...values.map((v) => v[i][1])),
  ]);
}

function spanValue([lo, hi]: Span) {
  if (lo < 0 && lo !== hi) return lo + '…' + hi;
  return lo === hi ? String(lo) : lo + '–' + hi;
}

function format(template: string, rolls: Span[], bold = true) {
  // Split before HTML escaping so the # in an encoded apostrophe isn't a roll.
  return template
    .split(/(#%?)/)
    .map((text, i) => {
      if (i % 2 === 0) return bold ? esc(text) : text;
      const value = spanValue(rolls[(i - 1) / 2]) + text.slice(1);
      return bold ? '<b>' + value + '</b>' : value;
    })
    .join('');
}

const plurals = new Intl.PluralRules('ru');
function baseCount(n: number) {
  const form = plurals.select(n);
  return n + (form === 'one' ? ' база' : form === 'few' ? ' базы' : ' баз');
}

function requirementSelector(
  bases: Base[],
  list: Base[],
  s: State,
  lang: Language,
  selected: Base | undefined,
  slots: string,
  allBases = 'Все базы',
) {
  const rules = selected ? commonRequirements(bases) : (s.requirements ?? {});
  const combinations = [
    ...new Set(bases.map((b) => combinationLabel(b.requirements ?? []) || 'Без требований')),
  ].sort((a, b) => a.length - b.length);
  const label = selected
    ? name(selected, lang)
    : !s.requirements
      ? allBases
      : combinations.length > 0 && combinations.length <= 2
        ? combinations.join(' или ')
        : requirementLabel(rules);
  const count = baseCount(new Set(bases.map((b) => b.name)).size);
  const summary = defenceSummary(bases, lang);
  const title = [count, ...combinations].join(' · ');
  return (
    requirementButtons(rules, list) +
    `
    <div class="requirementInfo">
      <button class="bare clearRules" data-clear-rules aria-label="Сбросить требования" title="Сбросить требования" ${!selected && !s.requirements ? 'disabled' : ''}>${icon('undo')}</button>
      <div class="requirementResult" aria-live="polite">
        <div class="requirementMatch">${slots}<strong title="${esc(selected ? label : title)}">${esc(label)}</strong><span>${count}</span></div>
        <div class="baseSummary" title="Базовая защита без качества и модификаторов">${summary}</div>
      </div>
    </div>`
  );
}

export function baseSelector(c: Catalog, s: State, lang: Language, list: Base[]) {
  const selected = list.find((b) => b.id === s.base);
  const matching = selected || s.requirements ? candidates(c, s) : list;
  const innate = c.rows.filter((m) => m.slot === 'I');
  const common = innate.filter((m) => list.length > 1 && m.baseIds.length === c.config.bases.length);
  const implicit = innate.filter((m) => selected && !common.includes(m) && m.baseIds.includes(selected.id));
  const caps = selected
    ? limitsFor(c, selected, s.rarity)
    : (c.config.limits[s.rarity] ?? c.config.limits.rare ?? c.config.limits.magic);
  const varies =
    !selected &&
    matching.some((b) => {
      const v = limitsFor(c, b, s.rarity);
      return v.P !== caps.P || v.S !== caps.S;
    });
  const slots = `<span class="slotLimits">${varies ? 'Обычно ' : ''}<span class="badge P">P</span>${caps.P}<span class="badge S">S</span>${caps.S}</span>`;
  if (c.config.tradeCategory === 'map.waystone') {
    const [min, max] = mapBounds(s);
    const valid = validMapBounds(s);
    const buttons = [
      [1, 16],
      [1, 5],
      [6, 10],
      [11, 15],
      [15, 15],
      [16, 16],
    ].map(([lo, hi], i) => {
      const on = valid && lo === min && hi === max;
      const label = i ? 'T' + spanValue([lo, hi]) : 'Все';
      return `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-tiers-min="${lo}" data-tiers-max="${hi}">${label}</button>`;
    });
    const range = valid ? 'T' + spanValue([min, max]) : 'Проверьте тир';
    return `<div class="switch mapBands" role="group" aria-label="Тир путевого камня">${buttons.join('')}</div>
      <div class="baseInfo">${slots}<span class="baseSummary">${range}${valid ? ' · ' + (lang === 'ru' ? 'Уровень области ' : 'Area level ') + spanValue([min + 64, max + 64]) : ''}</span></div>`;
  }
  if (c.config.groupByRequirements)
    return requirementSelector(matching, list, s, lang, selected, slots, c.config.allBases);
  const choice = baseSelect(c, s, lang, list);
  if (c.config.offHand && c.config.equipment === 'defence') {
    const stats = defenceSummary(matching, lang);
    const bonus = implicit
      .filter((m) => m.sourceLabel !== 'skills')
      .map((m) => tierView(c, s, m, lang).line)
      .join(' · ');
    const skills = innate.filter(
      (m) => m.sourceLabel === 'skills' && matching.every((b) => m.baseIds.includes(b.id)),
    );
    const details = [
      !selected && baseCount(matching.length),
      ...skills.map((m) => tierView(c, s, m, lang).line),
      bonus,
    ]
      .filter(Boolean)
      .join(' · ');
    return (
      choice +
      `<div class="baseInfo">${slots}<div class="baseSummary offHandStats"><div title="Базовая защита без качества и модификаторов">${stats}</div>${details ? `<div>${details}</div>` : ''}</div></div>`
    );
  }
  if (selected?.weapon) {
    const bonuses = [...common, ...implicit].map((m) => tierView(c, s, m, lang).line).join(' · ');
    return (
      choice +
      `<div class="baseInfo">${slots}<div class="baseSummary">
      ${weaponSummary(selected.weapon, lang)}
      ${bonuses ? `<span class="innate">${bonuses}</span>` : ''}
    </div></div>`
    );
  }
  const summary = !selected
    ? 'Поиск по всем базам · ' + list.length
    : implicit.length === 1
      ? tierView(c, s, implicit[0], lang).line
      : implicit.length > 1
        ? (implicit.every((m) => m.sourceLabel === 'skills')
            ? 'Одно умение из '
            : 'Варианты собственного свойства · ') + implicit.length
        : c.config.tradeCategory === 'map.tablet'
          ? lang === 'ru'
            ? 'Общие свойства и свойства выбранной таблички'
            : 'Shared and tablet-specific modifiers'
          : selected.armour
            ? defenceSummary([selected], lang)
            : 'Особые лимиты аффиксов';
  return (
    choice +
    '<div class="baseInfo">' +
    slots +
    '<span class="baseSummary"' +
    (selected?.armour ? ' title="Базовая защита без качества и модификаторов"' : '') +
    '>' +
    [
      selected?.spirit && (lang === 'ru' ? 'Дух ' : 'Spirit ') + selected.spirit,
      summary,
      ...common.map((m) => tierView(c, s, m, lang).line),
    ]
      .filter(Boolean)
      .join(' · ') +
    '</span></div>'
  );
}

function damageLabel(rolls: Span[], lang: Language) {
  const value = spanValue(meanDamage(rolls));
  return `<span class="tierAverage">Средний урон <b>${lang === 'ru' ? value.replaceAll('.', ',') : value}</b></span>`;
}

function singleTier(level: number) {
  return `<span class="tierMetrics"><span class="tierCount">1</span><span class="tierLevel">${level}</span></span>`;
}

// Preserve distinct ranges for upgrades, disjoint signed rolls and presence-only filters.
function tierRange(tiers: Tier[], id: string, template: string, bold = false) {
  const rolls = ranges(tiers, id);
  if (rolls.length !== 1 || tiers.length < 2) return format(template, rolls, bold);
  const spans = tiers.map((t) => ranges([t], id)[0]);
  const separate =
    tiers.some((t) => t.rareOnly) ||
    (rolls[0][0] < 0 && rolls[0][1] > 0) ||
    (spans.length === 2 && spans[1][0] > spans[0][1] + 1);
  if (!separate) return format(template, rolls, bold);
  return (bold ? esc(template) : template).replace(/(\+?)#(%?)/, (_, sign, unit) => {
    const value = spans.map((span) => sign + spanValue(span) + unit).join(' / ');
    return bold ? '<b>' + value + '</b>' : value;
  });
}

export function tierView(c: Catalog, s: State, m: DisplayRow, lang: Language) {
  const tiers = c.modifiers[m.modifierIndex!].tiers.filter((t) => visibleTier(c, s, t));
  const cap = levelCap(s);
  const allowed = tiers.filter((t) => t.itemLevel <= cap);
  const active = allowed.length ? allowed : tiers;
  const line = tierRange(active, m.id, m[lang], true);
  const names =
    (m.slot === 'I' ||
      ((c.config.weaponHands || c.config.tradeCategory === 'map.tablet') &&
        !s.base &&
        m.baseIds.length === 1)) &&
    m.baseIds.length < c.config.bases.length
      ? [
          ...new Set(
            candidates(c, s)
              .filter((b) => m.baseIds.includes(b.id))
              .map((b) => name(b, lang)),
          ),
        ]
      : [];
  const baseNames = names.join(', ');
  const families =
    c.config.tradeFamilies &&
    !s.base &&
    s.family === 'regular' &&
    m.baseIds.length > 1 &&
    m.baseIds.length < c.config.bases.length
      ? [
          ...new Set(
            c.config.bases.filter((b) => m.baseIds.includes(b.id)).map((b) => c.config.families[b.family]),
          ),
        ]
      : [];
  const shortName =
    families.length && families.length <= 2
      ? families.join(' / ')
      : (c.config.groupByRequirements || names.length > 2) && names.length > 1
        ? names[0] + ' и ещё ' + (names.length - 1)
        : baseNames;
  const start = tiers[0].mapTiers?.[0];
  const mapHint = start && start > 1 && mapBounds(s)[0] < start ? 'T' + start + '+' : '';
  const prefix = shortName || mapHint || pairedEffect(c, m, active[0], lang);
  const description = [prefix, tierRange(active, m.id, m[lang])].filter(Boolean).join(' · ');
  const label = prefix ? '<span class="tierHint">' + esc(prefix) + '</span> ' : '';
  const annotations: string[] = [];
  if (baseNames !== shortName) annotations.push(baseNames);
  if (m.extra) {
    for (const { statId } of active[0].effects) {
      if (statId !== m.id) annotations.push('В паре с ' + tierRange(active, statId, c.stats[statId][lang]));
    }
  }
  if (m.shared) annotations.push('Общий фильтр Trade');
  if (!m.average && (c.stats[m.id].arity > 1 || (!c.stats[m.id].arity && m.en.includes('#'))))
    annotations.push('Только наличие');
  const hint = [m.en, ...annotations].join(' · ');
  const level = active[active.length - 1].itemLevel;
  // Some map bands have individual records but give exactly the same Trade rolls.
  const identical =
    m.rewards && tiers.every((t) => JSON.stringify(t.effects) === JSON.stringify(tiers[0].effects));
  if (tiers.length === 1 || identical) {
    const average = m.average
      ? damageLabel(tiers[0].effects.find((e) => e.statId === m.id)!.rolls, lang)
      : '';
    return { line, label, details: singleTier(level), hint, average, description };
  }
  const count = allowed.length === tiers.length ? tiers.length : allowed.length + '/' + tiers.length;
  const title = 'Тиры · ' + count + ' · ' + description;
  const lines = tiers
    .slice()
    .reverse()
    .map((t) => {
      const values = t.effects
        .map(({ statId, rolls }) => {
          const template = c.stats[statId][lang];
          if (statId !== m.id) return '<small>' + format(template, rolls) + '</small>';
          if (!m.average) return format(template, rolls);
          const title = format(template, rolls, false);
          return `<span class="tierDamage" title="${esc(title)}"><b>${rolls.map(spanValue).join(' → ')}</b>${damageLabel(rolls, lang)}</span>`;
        })
        .join(' ');
      return (
        '<div class="tierLine' +
        (t.itemLevel > cap ? ' excluded' : '') +
        '"><span>' +
        esc(t.affix || baseNames || '—') +
        '</span><span>' +
        (t.mapTiers ? 'T' + spanValue(t.mapTiers) : 'iLvl ' + t.itemLevel) +
        '</span><span>' +
        values +
        '</span></div>'
      );
    })
    .join('');
  const key = m.modifierIndex + '-' + m.id;
  const details = rowDetails(key, title, count, level, [...annotations, m.caveat], lines);
  return { line, label, details, hint, description };
}

function rowDetails(
  key: string,
  title: string,
  count: string | number,
  level: number,
  notes: (string | undefined)[],
  lines: string,
) {
  return `<details class="tiers" data-tiers="${esc(key)}">
    <summary class="tierMetrics" aria-label="${esc(title)}" title="${esc(title)}">
      <span class="tierCount">${count}${icon('down')}</span><span class="tierLevel">${level}</span>
    </summary>
    <div class="tierBody">
      ${notes
        .filter(Boolean)
        .map((note) => '<div class="tierNote">' + esc(note) + '</div>')
        .join('')}
      ${lines}
    </div>
  </details>`;
}

function highlight(text: string) {
  // Format the numbers before escaping so entities like &#39; stay intact.
  return text
    .split(/([+-]?(?:\([\d.]+[-–][\d.]+\)|\d+(?:\.\d+)?)%?)/g)
    .map((part, i) =>
      i % 2 ? '<b>' + part.replace(/\(([\d.]+)[-–]([\d.]+)\)/, '$1–$2') + '</b>' : esc(part),
    )
    .join('');
}

export function variantView(c: Catalog, m: DisplayRow, lang: Language, paired: boolean) {
  const variants = (m.variants ?? [m]).filter((v) => !paired || v.extra);
  const primary = variants.length === 1 ? variants[0] : m;
  const en = primary.full.replace(/^(Small|Notable) Passive Skills in Radius also grant /, '');
  const description = lang === 'ru' ? variantRu(c.config, primary) : en;
  const line = highlight(description);
  const node =
    m.nodeType === 1 ? (lang === 'ru' ? 'Малые' : 'Small') : lang === 'ru' ? 'Значимые' : 'Notable';
  const prefix = m.nodeType ? node : c.config.showAffix ? m.affix : '';
  const label = prefix ? '<span class="tierHint">' + esc(prefix) + '</span> ' : '';
  const hint = variants
    .map((v) => {
      const extra = lang === 'ru' ? (v.extraRu ?? v.extra) : v.extra;
      return v.full + (extra ? ' · В паре с ' + extra : '');
    })
    .join('\n');
  const view = { line, label, hint, description, ru: primary.ru };
  if (variants.length === 1) return { ...view, details: singleTier(primary.ilvl) };
  const notes = [
    m.extra ? 'Парный эффект' : '',
    m.shared ? 'Общий фильтр Trade для нескольких аффиксов' : '',
    m.caveat,
  ];
  const lines = variants
    .map((v) => {
      const value = lang === 'ru' ? variantRu(c.config, v) : v.full;
      const extra = lang === 'ru' ? (v.extraRu ?? v.extra) : v.extra;
      return `<div class="tierLine"><span>${esc(v.affix || '—')}</span><span>iLvl ${v.ilvl}</span>
      <span>${highlight(value)}${extra ? '<small>↳ ' + highlight(extra) + '</small>' : ''}</span></div>`;
    })
    .join('');
  const key = [m.slot, m.id, m.affix].join('-');
  const title =
    'Варианты · ' +
    variants.length +
    ' · ' +
    (m.affix ? m.affix + ' · ' : '') +
    (lang === 'ru' ? primary.ru : en);
  const details = rowDetails(key, title, variants.length, primary.ilvl, notes, lines);
  return { ...view, details };
}
