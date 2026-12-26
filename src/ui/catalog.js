import { renderPanel, renderSections } from './sections';
import { icon, jewel } from '../gems';
import { allRows, levelCap } from '../engine/model';
import { baseSelector, tierView, variantView } from './tiers';
import { available, candidates, visibleTier } from '../catalog/availability';
import { standard, desecrated, groupName, special } from './labels';
import { $, esc, options } from './dom';
const tagNames = {
  map_item_rarity: 'Редкость предметов',
  map_monster_rarity: 'Редкость монстров',
  map_monster_potency: 'Эффективность',
  map_pack_size: 'Размер групп',
  map_rare: 'Редкие монстры',
  map_magic: 'Волшебные монстры',
  map_bonus: 'Выпадение камней',
  abyss: 'Бездна',
  breach: 'Разлом',
  delirium: 'Делириум',
  expedition: 'Экспедиция',
  ritual: 'Ритуал',
  overseer: 'Смотритель',
  temple: 'Храм',
  encounters: 'Встречи',
  rewards: 'Награды',
  monsters: 'Монстры',
  damage: 'Урон',
  attack: 'Атаки',
  critical: 'Критические удары',
  speed: 'Скорость',
  defences: 'Защита',
  caster: 'Чары',
  minion: 'Приспешники',
  ailment: 'Состояния',
  life: 'Здоровье',
  mana: 'Мана',
  armour: 'Броня',
  evasion: 'Уклонение',
  energy_shield: 'Энерг. щит',
  block: 'Блок',
  parry: 'Парирование',
  runic_ward: 'Рунический барьер',
  fire: 'Огонь',
  cold: 'Холод',
  lightning: 'Молния',
  chaos: 'Хаос',
  elemental: 'Стихии',
  physical: 'Физический',
  resistance: 'Сопротивления',
  flask: 'Флаконы',
  charm: 'Обереги',
  curse: 'Проклятия',
  bleed: 'Кровотечение',
  poison: 'Яд',
  attribute: 'Атрибуты',
  aura: 'Ауры',
  skill: 'Умения',
  projectile: 'Снаряды',
  melee: 'Ближний бой',
  trap: 'Ловушки',
  grenade: 'Гранаты',
  totem: 'Тотемы',
  shapeshift: 'Смена формы',
  mark: 'Метки',
  rage: 'Свирепость',
  warcry: 'Боевые кличи',
  glory: 'Слава',
  power_charge: 'Заряды энергии',
  frenzy_charge: 'Заряды ярости',
  spirit: 'Дух',
  thorns: 'Шипы',
  resource: 'Ресурсы',
  small: 'Малые умения',
  notable: 'Значимые умения',
};
const palettes = {
  map_item_rarity: '#f5cb83',
  map_monster_rarity: '#ceacff',
  map_monster_potency: '#ff9c89',
  map_pack_size: '#81dbb4',
  map_magic: '#89baff',
  map_rare: '#f5cb83',
  damage: '#ff8888',
  block: '#f0ce84',
  parry: '#a1debe',
  runic_ward: '#c6a0fa',
  attack: '#ffbb63',
  speed: '#62e5cd',
  ailment: '#80d985',
  critical: '#d8eb6b',
  physical: '#f5d477',
  cold: '#76c3ff',
  fire: '#ff8261',
  lightning: '#fdeb76',
  mana: '#6fc5fa',
  life: '#ff8eaf',
  caster: '#ac9aff',
  skill: '#a4c6ff',
  projectile: '#80d9ac',
  melee: '#eeba92',
  trap: '#dfad78',
  grenade: '#e5bb6e',
  totem: '#d8a780',
  shapeshift: '#c4dd9e',
  mark: '#e6bd77',
  rage: '#ff9575',
  warcry: '#eeb673',
  glory: '#edd584',
  power_charge: '#91bfff',
  frenzy_charge: '#9bda86',
  spirit: '#c7adff',
  thorns: '#b7d774',
  minion: '#dea0fa',
  chaos: '#c397ff',
  poison: '#8ed76b',
  energy_shield: '#91bfff',
  evasion: '#80dbb4',
  armour: '#eab893',
  curse: '#c695fa',
  bleed: '#ff8c90',
  small: '#b1c6df',
  notable: '#f3c88a',
  other: '#a1a7b6',
};
const enTag = (t) =>
  ({
    map_item_rarity: 'Item rarity',
    map_monster_rarity: 'Monster rarity',
    map_monster_potency: 'Effectiveness',
    map_pack_size: 'Pack size',
    map_rare: 'Rare monsters',
    map_magic: 'Magic monsters',
    map_bonus: 'Waystone drop',
    energy_shield: 'Energy Shield',
    runic_ward: 'Runic Ward',
    power_charge: 'Power Charges',
    frenzy_charge: 'Frenzy Charges',
    small: 'Small',
    notable: 'Notable',
    other: 'Untagged',
  })[t] || t[0].toUpperCase() + t.slice(1);
tagNames.other = 'Без тега';
tagNames.gem = 'Камни';
const weaponTopics = {
  trap: /\btraps?\b/i,
  grenade: /\bgrenades?\b/i,
  totem: /\btotems?\b/i,
  melee: /\b(melee|slams?|strikes)\b/i,
  shapeshift: /shapeshift|werewolf|wyvern/i,
};
const topics = {
  projectile: /projectile/i,
  mark: /\bmark skills/i,
  attack: /\battacks?\b/i,
  damage: /damage/i,
  critical: /critical/i,
  caster: /spells?/i,
  speed: /speed/i,
  minion: /minions?|companions?/i,
  life: /\blife\b/i,
  mana: /mana/i,
  fire: /\bfire\b|ignite/i,
  cold: /\bcold\b|freeze/i,
  lightning: /lightning|shock/i,
  poison: /poison/i,
  energy_shield: /energy shield/i,
  armour: /armour/i,
  chaos: /chaos/i,
  block: /\bblock/i,
  flask: /flask/i,
  curse: /curs(e|ed)/i,
  physical: /physical/i,
  elemental: /elemental/i,
};

export function prepareSearch(catalog) {
  const mods = catalog.rows;
  const runes = new Map(
    Object.values(catalog.stats)
      .filter((m) => m.slot === 'R')
      .map((m) => [m.sourceLabel, m]),
  );
  for (const m of mods) {
    if (m.nodeType) m.modTags.push(m.nodeType === 1 ? 'small' : 'notable');
    const rune = runes.get(m.sourceLabel);
    const tiers = catalog.modifiers[m.modifierIndex]?.tiers ?? [];
    m.text = [
      m.full,
      m.en,
      m.ru,
      m.affix,
      m.sourceLabel,
      catalog.config.tabs[m.sourceLabel],
      catalog.config.tabs[m.baseHint],
      ...(rune ? [rune.en, rune.ru, 'rune руна руны'] : []),
      ...tiers.map((t) => t.affix),
      ...(m.slot === 'I' ||
      m.baseHint ||
      ((catalog.config.weaponHands || catalog.config.tradeCategory === 'map.tablet') &&
        m.baseIds.length === 1)
        ? catalog.config.bases.filter((b) => m.baseIds.includes(b.id)).flatMap((b) => [b.name, b.ru])
        : []),
      m.group,
      special(m),
      groupName(m),
      ...m.modTags,
      ...m.modTags.map((t) => tagNames[t]),
    ]
      .join(' ')
      .toLowerCase()
      .replaceAll('ё', 'е');
  }
  for (let m of mods) {
    m.tags = m.modTags.filter((k) => Object.hasOwn(tagNames, k));
    if (m.rewards) m.tags = Object.keys(m.rewards).filter((t) => t !== 'map_bonus');
    if (catalog.config.tradeCategory === 'map.tablet') {
      m.tags = [
        m.baseIds.length === 1
          ? m.baseIds[0]
          : /Monsters?|Pack Size/.test(m.en)
            ? 'monsters'
            : /Rarity|Chests?|Experience|Gold|Waystones/.test(m.en)
              ? 'rewards'
              : 'encounters',
      ];
    }
    if (!m.tags.length) m.tags = Object.keys(topics).filter((t) => topics[t].test(m.en));
    if (/\brage\b/i.test(m.en)) m.tags.push('rage');
    if (/\bwarcr(y|ies)\b/i.test(m.en)) m.tags.push('warcry');
    if (/\bglory\b/i.test(m.en)) m.tags.push('glory');
    if (/\bspirit\b/i.test(m.en) && !m.en.includes('Azmeri') && !m.tags.includes('spirit'))
      m.tags.push('spirit');
    if (/\bfrenzy charge\b/i.test(m.en) && !m.tags.includes('frenzy_charge')) m.tags.push('frenzy_charge');
    if (catalog.config.offHand) {
      if (/\bblock(?:ed|ing)?\b/i.test(m.en) && !m.tags.includes('block')) m.tags.push('block');
      if (/\bparr(y|ied)\b/i.test(m.en) && !m.tags.includes('parry')) m.tags.push('parry');
      if (/runic ward/i.test(m.en) && !m.tags.includes('runic_ward')) m.tags.push('runic_ward');
    }
    if (catalog.config.weaponHands || catalog.config.offHand) {
      for (const [key, pattern] of Object.entries(weaponTopics)) {
        if (pattern.test(m.en) && !m.tags.includes(key)) m.tags.push(key);
      }
    }
    if (
      (catalog.config.equipment === 'damage' || catalog.config.offHand) &&
      /projectile|arrow|pierce a target/i.test(m.en) &&
      !m.tags.includes('projectile')
    )
      m.tags.push('projectile');
    if (/\bthorns\b/i.test(m.en) && !m.tags.includes('thorns')) m.tags.push('thorns');
    if (!m.tags.length) m.tags = ['other'];
    m.text +=
      ' ' +
      m.tags
        .map((t) => enTag(t) + ' ' + tagNames[t])
        .join(' ')
        .toLowerCase();
  }
}
export function updateTags(c, s, lang) {
  let tags = new Set(c.rows.filter((m) => available(c, m, s)).flatMap((m) => m.tags)),
    before = $('tag').value;
  const list = Object.keys(tagNames)
    .filter((k) => tags.has(k))
    .map((k) => [k, lang === 'ru' ? tagNames[k] : enTag(k)])
    .sort((a, b) => a[1].localeCompare(b[1], lang));
  $('tag').innerHTML = options({ '': 'Все теги', ...Object.fromEntries(list) }, before);
}
const rewardIcons = {
  map_monster_potency: 'map_magic_monsters',
  map_monster_rarity: 'map_rare_monsters',
  map_item_rarity: 'map_iir',
  map_pack_size: 'map_packsize',
  map_magic: 'map_packsize',
  map_rare: 'map_packsize',
};
function rewardColumns(rewards, lang, tag) {
  const bonuses = Object.entries(rewards)
    .filter(([id]) => id !== 'map_bonus')
    .map(([id, value]) => {
      const title = (lang === 'ru' ? tagNames[id] : enTag(id)) + ' +' + value + '%';
      return `<button class="mapReward" style="--ink:${palettes[id]}" data-tag="${id}" title="${title}" aria-label="${title}" aria-pressed="${tag === id}">${icon(rewardIcons[id])}${value}%</button>`;
    });
  return `<span class="mapRewards">${bonuses.join('')}</span><span class="mapDrop">${rewards.map_bonus}%</span>`;
}
export function renderCatalog(c, s, tab, lang, preserve) {
  function bases() {
    if (c.config.icon === 'coin') return;
    $('any').classList.toggle('on', !s.base);
    const list = candidates(c, { ...s, base: '', requirements: undefined });
    const useSelect =
      c.config.groupByRequirements || c.config.tradeCategory === 'map.waystone' || list.length > 6;
    $('any').hidden = useSelect;
    if (useSelect) {
      $('bases').innerHTML = c.config.tiered
        ? baseSelector(c, s, lang, list)
        : '<select aria-label="База предмета">' +
          options({ '': 'Все базы', ...Object.fromEntries(list.map((b) => [b.id, b.name])) }, s.base) +
          '</select>';
      return;
    }
    $('bases').innerHTML = list
      .map(({ id, name, icon: i }) => {
        const on = s.base === id,
          amt = c.rows.filter((m) => standard(m) && m.baseIds.includes(id)).length;
        const lost = allRows(s).filter((r) => !c.stats[r.id].baseIds.includes(id)).length;
        const description =
          name + ' · ' + amt + ' базовых свойств' + (lost ? ' · недоступно из выбранных: ' + lost : '');
        return (
          '<button class="base g' +
          (i ?? 0) +
          (on ? ' on' : '') +
          '" data-base="' +
          esc(id) +
          '" aria-pressed="' +
          on +
          '" title="' +
          esc(description) +
          '">' +
          (i === undefined ? '' : jewel(i)) +
          '<strong>' +
          esc(name.replace(/^Time-Lost /, '')) +
          '</strong><small>' +
          amt +
          '</small>' +
          (on ? '<span class="tick">' + icon('check') + '</span>' : '') +
          '</button>'
        );
      })
      .join('');
  }
  function affixRow(m, chosen, tag) {
    const on = s.groups[s.active].rows.some((r) => r.id === m.id);
    const used = chosen ? s.groups.flatMap((g, i) => (g.rows.some((r) => r.id === m.id) ? [i + 1] : [])) : [];
    const tags = (m.rewards || m.sourceLabel === 'specific' ? [] : m.tags)
      .map((t) => {
        const name = lang === 'ru' ? tagNames[t] : enTag(t);
        return (
          '<button type="button" class="chip" data-tag="' +
          t +
          '" style="--ink:' +
          (palettes[t] || '#c6cddd') +
          '" aria-pressed="' +
          (tag === t) +
          '" title="' +
          (tag === t ? 'Снять фильтр' : 'Фильтровать') +
          ' · ' +
          tagNames[t] +
          '">' +
          name +
          '</button>'
        );
      })
      .join(' ');
    const view =
      m.modifierIndex === undefined ? variantView(c, m, lang, tab === 'pair') : tierView(c, s, m, lang);
    const bs = c.config.bases.filter(
      (b) =>
        m.baseIds.includes(b.id) &&
        (b.family === s.family || (c.config.tradeFamilies && s.family === 'regular')),
    );
    const hint = [
      used.length ? 'В группах ' + used.join(', ') : '',
      view.hint,
      ...Object.entries(m.rewards ?? {}).map(
        ([t, value]) => (lang === 'ru' ? tagNames[t] : enTag(t)) + ' +' + value + '%',
      ),
      view.ru ?? m.ru,
      m.affix,
      m.tags.map((t) => (lang === 'ru' ? tagNames[t] : enTag(t))).join(' · '),
      m.caveat,
      m.shared ? 'Общий фильтр Trade для нескольких аффиксов' : '',
      bs.length < 10 ? bs.map((b) => b.name).join(', ') : '',
    ]
      .filter(Boolean)
      .join('\n');
    const dots =
      !s.base && bs.some((b) => b.icon !== undefined)
        ? '<span class="dots">' +
          bs
            .filter((b) => b.icon !== undefined)
            .map((b) => '<i class="g' + b.icon + '"></i>')
            .join('') +
          '</span>'
        : '';
    const status = m.legacy
      ? '<span class="tierWarning">до 1.0.1</span> '
      : m.caveat
        ? '<span class="tierWarning" title="' + esc(m.caveat) + '">!</span> '
        : '';
    const pair = m.extra ? '<span class="paired" title="Парный эффект">' + icon('link') + '</span> ' : '';
    return `<div class="modrow${on ? ' chosen' : chosen ? ' elsewhere' : ''}" title="${esc(hint)}">
      <div class="tierMain">
        <button class="hit" draggable="${!m.blocked}" ${m.blocked ? 'disabled' : ''} aria-pressed="${on}"
          data-add="${esc(m.id)}" aria-label="${esc((c.config.showAffix ? m.affix + ' ' : '') + groupName(m) + view.description)}">
          ${status}${pair}${view.label}<span class="desc">${view.line}</span>${view.average ?? ''}${dots}<span class="mark">${m.blocked ? '!' : on ? icon('check') : chosen ? '№' + used[0] : icon('plus')}</span>
        </button>
        ${m.rewards ? rewardColumns(m.rewards, lang, tag) : tags ? '<span class="tierTags">' + tags + '</span>' : ''}
      </div>
      ${view.details}
    </div>`;
  }
  function catalog(preserve = false) {
    bases();

    const box = $('catalog');
    const top = preserve ? box.scrollTop : 0;
    const tops = new Map();
    const closed = new Set();
    const expanded = new Set();
    if (preserve) {
      for (const panel of box.querySelectorAll('[data-section]')) {
        if (!panel.open) closed.add(panel.dataset.section);
        tops.set(panel.dataset.section, panel.scrollTop);
      }
      for (const row of box.querySelectorAll('[data-tiers][open]')) expanded.add(row.dataset.tiers);
    }
    let words = $('search')
        .value.toLowerCase()
        .replaceAll('ё', 'е')
        .trim()
        .split(/\s+/)
        .map((w) =>
          w.length > 4
            ? w
                .replace(/(ического|ический|ических|ическая|ическое|ические|ической)$/, 'ич')
                .replace(/(ого|ыми|ами|ая|ия|ам|ов|ый|ой|еи|ые|ом|а|и|ы|у|е)$/, '')
            : w,
        ),
      tag = $('tag').value,
      selected = new Set(allRows(s).map((r) => r.id));
    $('clearTag').hidden = !tag;
    $('tag').classList.toggle('active', !!tag);
    $('language').innerHTML = ['en', 'ru']
      .map(
        (v) =>
          '<button data-lang="' +
          v +
          '" class="' +
          (v === lang ? 'on' : '') +
          '" aria-pressed="' +
          (v === lang) +
          '">' +
          v.toUpperCase() +
          '</button>',
      )
      .join('');
    const cap = levelCap(s);
    // Match exact bonuses only on tiers available for this search.
    const matches = (m, word) => {
      const percent = m.percent && /^[+-]?\d+%$/.test(word);
      const bonus =
        !m.percent && /^\+\d+$/.test(word) && (m.ru.startsWith('+#') || m.en.includes('to Level of'));
      if (m.modifierIndex === undefined || (!percent && !bonus)) return m.text.includes(word);
      const value = Number(percent ? word.slice(0, -1) : word);
      return c.modifiers[m.modifierIndex].tiers.some(
        (tier) =>
          tier.itemLevel <= cap &&
          visibleTier(c, s, tier) &&
          tier.effects.some(
            (e) => e.statId === m.id && e.rolls.some(([lo, hi]) => lo <= value && value <= hi),
          ),
      );
    };
    const pool = c.rows.filter(
      (m) =>
        available(c, m, s) &&
        !(m.ilvl > cap) &&
        (!tag || m.tags.includes(tag)) &&
        words.every((w) => matches(m, w)),
    );
    const render = (m) => affixRow(m, selected.has(m.id), tag);
    if (c.config.tiered) {
      const sortText = (m) => m[lang].replace(/^\+?#%? (?:increased |to |к )?/, '');
      const collator = new Intl.Collator(lang, { ignorePunctuation: true, numeric: true });
      pool.sort((a, b) => {
        const type = collator.compare(
          a.sourceLabel === 'specific' ? a.baseIds[0] : '',
          b.sourceLabel === 'specific' ? b.baseIds[0] : '',
        );
        return type || collator.compare(sortText(a), sortText(b));
      });
      const noImplicit = tab === 'I' && !words[0] && !tag && !pool.some((m) => m.slot === 'I');
      const empty =
        '<div class="empty">' +
        (noImplicit ? 'Лимиты этой базы учтены в расчёте автоматически.' : 'Нет совпадений') +
        '<button class="bare" data-clear="1">Сбросить фильтры</button></div>';
      // Typing the base name is a temporary shortcut. Clearing the search
      // restores the general catalog without changing the saved selection.
      const named =
        tab === 'all' &&
        Object.values(c.config.implicitTagSources ?? {}).find((key) =>
          words.some(
            (word) =>
              word.length >= 4 && (key.startsWith(word) || c.config.tabs[key].toLowerCase().startsWith(word)),
          ),
        );
      renderSections(c.config, pool, named || tab, selected, render, closed, empty);
    } else {
      renderTabs(pool, selected, render, closed, !!words[0] || !!tag);
    }
    for (const row of box.querySelectorAll('[data-tiers]'))
      if (expanded.has(row.dataset.tiers)) row.open = true;
    for (const panel of box.querySelectorAll('.modlist'))
      panel.scrollTop = tops.get(panel.dataset.section) || 0;
    box.scrollTop = top;
  }

  function renderTabs(pool, selected, render, closed, filtered) {
    const sub = {
      all: pool.filter(standard),
      D: pool.filter(desecrated),
      E: pool.filter((m) => m.slot === 'E'),
      I: pool.filter((m) => m.slot === 'I'),
      pair: pool.filter((m) => m.extra),
      picked: pool.filter((m) => selected.has(m.id)),
    };
    const tabs = c.config.tabs;
    $('tabs').innerHTML = Object.entries(tabs)
      .map(
        ([k, v]) =>
          '<button data-tab="' +
          k +
          '" class="' +
          (k === tab ? 'on' : '') +
          '" aria-pressed="' +
          (tab === k) +
          '">' +
          v +
          ' <small>' +
          sub[k].length +
          '</small></button>',
      )
      .join('');
    const kinds = ['P', 'S', 'I', 'E'].filter((slot) => sub[tab].some((m) => m.slot === slot));
    $('catalog').classList.toggle('single', kinds.length < 2);
    if (!kinds.length) {
      $('catalog').innerHTML =
        '<div class="empty">' +
        (tab === 'I' && !filtered ? 'Лимиты этой базы учтены в расчёте автоматически.' : 'Нет совпадений') +
        (filtered ? '<button class="bare" data-clear="1">Сбросить фильтры</button>' : '') +
        '</div>';
      return;
    }
    $('catalog').innerHTML = kinds
      .map((k) => {
        const sortText = (m) =>
          c.config.showAffix
            ? m[lang].replace(
                /^[+-]?(?:\([\d.]+[-–][\d.]+\)|[\d.]+)%? (?:increased |to |увеличение |повышение |к )?/i,
                '',
              )
            : m[lang];
        const rows = sub[tab]
          .filter((m) => m.slot === k)
          .sort(
            (a, b) =>
              (c.config.showAffix ? a.affix.localeCompare(b.affix, 'en') : 0) ||
              sortText(a).localeCompare(sortText(b), lang, { ignorePunctuation: true, numeric: true }),
          );
        return renderPanel({
          sourceKey: tab,
          slot: k,
          title: c.config.showAffix ? '' : tabs[tab],
          rows,
          selected,
          render,
          closed,
        });
      })
      .join('');
  }

  catalog(preserve);
}
