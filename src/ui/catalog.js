import { icon, jewel } from '../gems';
import { allRows } from '../engine/model';
import { available, range, candidates } from '../catalog/availability';
import { standard, desecrated, groupName, special } from './labels';
import { $, esc, options } from './dom';
const tagNames = {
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
  resource: 'Ресурсы',
  small: 'Малые умения',
  notable: 'Значимые умения',
};
const palettes = {
  damage: '#ff8888',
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
  ({ energy_shield: 'Energy Shield', small: 'Small', notable: 'Notable', other: 'Untagged' })[t] ||
  t[0].toUpperCase() + t.slice(1);
tagNames.other = 'Без тега';
tagNames.gem = 'Камни';
const topics = {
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

export function prepareSearch(mods) {
  for (const m of mods) {
    if (m.nodeType) m.modTags.push(m.nodeType === 1 ? 'small' : 'notable');
    m.text = [
      m.full,
      m.en,
      m.ru,
      m.affix,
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
    if (!m.tags.length) m.tags = Object.keys(topics).filter((t) => topics[t].test(m.en));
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
export function renderCatalog(c, s, tab, lang, preserve) {
  function bases() {
    if (c.config.icon === 'coin') return;
    $('any').classList.toggle('on', !s.base);
    const list = candidates(c, { ...s, base: '' });
    if (list.length > 6) {
      $('bases').innerHTML =
        '<select aria-label="База предмета">' +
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
    if (tab === 'pair' && m.paired) m = { ...m, ...m.paired };
    const bs = c.config.bases.filter((b) => m.baseIds.includes(b.id) && b.family === s.family);
    const hint = [
      used.length ? 'В группах ' + used.join(', ') : '',
      m.tierText?.join(' / ') || m.full,
      m.ru,
      m.affix,
      m.extra ? 'В паре с ' + m.extra : '',
      m.caveat,
      m.shared ? 'Общий фильтр Trade для нескольких аффиксов' : '',
      bs.map((b) => b.name).join(', '),
    ]
      .filter(Boolean)
      .join('\n');
    const dots = !s.base
      ? '<span class="dots">' +
        bs
          .filter((b) => b.icon !== undefined)
          .map((b) => '<i class="g' + b.icon + '"></i>')
          .join('') +
        '</span>'
      : '';
    let line =
      lang === 'ru'
        ? esc(m.ru)
        : esc(m.full.replace(/^(Small|Notable) Passive Skills in Radius also grant /, ''));
    if (c.config.showAffix)
      line = line.replace(/(\+?\([\d.]+[-–][\d.]+\)%?|[+-]?\d+(?:\.\d+)?%?)/, '<b>$1</b>');
    else if (lang === 'ru' && m.min !== null) line = '<b>' + range(m) + '</b> ' + line;
    else if (m.min !== null) line = line.replace(/(\+?(?:\([\d.]+-[\d.]+\)|\d+(?:\.\d+)?)%?)/, '<b>$1</b>');
    const tags = m.tags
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
    const caption =
      c.config.showAffix && m.affix
        ? '<span class="affixname">' +
          esc(m.affix) +
          (m.ilvl > 1 ? ' · iLvl ' + m.ilvl + '+' : '') +
          (m.extra ? ' · Парный эффект' : '') +
          '</span>'
        : '';
    const detail = m.legacy
      ? '<span class="mismatch">Старый фильтр · до 1.0.1</span>'
      : m.blocked
        ? '<span class="mismatch">' + esc(m.caveat) + '</span>'
        : m.caveat
          ? '<span class="mismatch">См. описание Trade</span>'
          : '';
    return (
      '<div class="modrow' +
      (on ? ' chosen' : chosen ? ' elsewhere' : '') +
      '" title="' +
      esc(hint) +
      '"><button class="hit" draggable="' +
      !m.blocked +
      '" ' +
      (m.blocked ? 'disabled' : '') +
      ' aria-pressed="' +
      on +
      '" data-add="' +
      esc(m.id) +
      '" aria-label="' +
      esc(
        (c.config.showAffix ? m.affix + ' ' : '') +
          groupName(m) +
          m[lang] +
          (c.config.showAffix ? '' : ' ' + range(m)),
      ) +
      '">' +
      caption +
      '<span class="desc">' +
      line +
      '</span><span class="mark">' +
      (m.blocked ? '!' : on ? icon('check') : chosen ? '№' + used[0] : icon('plus')) +
      '</span></button> ' +
      dots +
      tags +
      detail +
      '</div>'
    );
  }
  function catalog(preserve = false) {
    bases();

    const tops = {};
    if (preserve)
      for (let el of $('catalog').querySelectorAll('.modlist')) tops[el.dataset.kind] = el.scrollTop;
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
    const pool = c.rows.filter(
      (m) => available(c, m, s) && (!tag || m.tags.includes(tag)) && words.every((w) => m.text.includes(w)),
    );
    const sub = {
      all: pool.filter(standard),
      D: pool.filter(desecrated),
      E: pool.filter((m) => m.slot === 'E'),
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
    const kinds = tab === 'E' ? ['E'] : ['P', 'S'];
    $('catalog').classList.toggle('single', tab === 'E');
    $('catalog').innerHTML = kinds
      .map((k) => {
        const label = { P: 'Префиксы', S: 'Суффиксы', E: 'Зачарования' }[k];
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
        const n = rows.filter((m) => selected.has(m.id)).length;
        const empty =
          '<div class="empty">Нет совпадений' +
          (words[0] || tag ? '<button class="bare" data-clear="1">Сбросить фильтры</button>' : '') +
          '</div>';
        return (
          '<div class="modpanel ' +
          k +
          '"><div class="modhead"><span class="badge ' +
          k +
          '">' +
          (k === 'E' ? '✧' : k) +
          '</span><h2>' +
          label +
          '</h2><span class="nmods">' +
          rows.length +
          '</span>' +
          (n ? '<span class="picked">Выбрано ' + n + '</span>' : '') +
          '</div><div class="modlist" data-kind="' +
          k +
          '" role="region" aria-label="' +
          label +
          '">' +
          (rows.map((m) => affixRow(m, selected.has(m.id), tag)).join('') || empty) +
          '</div></div>'
        );
      })
      .join('');
    for (let el of $('catalog').querySelectorAll('.modlist')) el.scrollTop = tops[el.dataset.kind] || 0;
  }

  catalog(preserve);
}
