import type { Category, DisplayRow } from '../catalog/model';
import { icon } from '../gems';
import { $, esc, options } from './dom';
import { desecrated } from './labels';

function source(m: DisplayRow) {
  if (m.slot === 'I' || m.slot === 'E') return m.sourceLabel ?? m.slot;
  if (desecrated(m)) return 'D';
  return m.sourceLabel ?? 'base';
}

const titles = { P: 'префиксы', S: 'суффиксы', I: 'свойства баз', E: 'зачарования' };
type PanelOptions = {
  sourceKey: string;
  slot: keyof typeof titles;
  title: string;
  rows: DisplayRow[];
  selected: Set<string>;
  render: (m: DisplayRow) => string;
  closed: Set<string>;
  tiered?: boolean;
};

export function renderPanel({
  sourceKey,
  slot,
  title,
  rows,
  selected,
  render,
  closed,
  tiered,
}: PanelOptions) {
  const count = rows.filter((m) => selected.has(m.id)).length;
  const id = sourceKey + '-' + slot;
  const kind = sourceKey === 'skills' ? 'от базы' : titles[slot];
  const name = title ? title + ' · ' + kind : kind[0].toUpperCase() + kind.slice(1);
  const caption = title ? '<strong>' + esc(title) + '</strong> ' + kind : '<strong>' + name + '</strong>';
  const level = tiered ? 'Уровень предмета для верхнего доступного тира' : 'Минимальный уровень предмета';
  const map = !!rows[0].rewards;
  const bonus = map
    ? '<span title="Бонус свойства">Бонус</span><span title="Выпадение путевых камней">' +
      icon('waystone') +
      '</span>'
    : '';
  return `<details class="modpanel ${slot}${tiered ? '' : ' modlist'}" data-section="${esc(id)}" data-source="${esc(sourceKey)}" ${closed.has(id) ? '' : 'open'}>
    <summary class="modhead" aria-label="${esc(name)}">
      ${icon('down')}<span class="badge ${slot}">${slot === 'E' ? '✧' : slot}</span>
      <span class="sectionName">${caption}</span>
      <span class="nmods">${rows.length}</span>
      ${count ? '<span class="picked" title="Выбрано">' + icon('check') + count + '</span>' : ''}
      <span class="tierHead" aria-hidden="true">${bonus}<span title="${tiered ? 'Количество тиров' : 'Количество вариантов свойства'}">Tier</span>${map ? '' : '<span title="' + level + '">iLvl</span>'}</span>
    </summary>
    <div class="sectionRows" role="region" aria-label="${esc(name)}">${rows.map(render).join('')}</div>
  </details>`;
}

export function renderSections(
  config: Category,
  pool: DisplayRow[],
  filter: string,
  selected: Set<string>,
  render: (m: DisplayRow) => string,
  closed: Set<string>,
  empty: string,
) {
  const box = $('catalog')!;
  // Keep the entire extra pool together, including implicits and corruptions.
  // The source selector only changes the catalog, never the active Trade query.
  const specials = new Set(Object.values(config.implicitTagSources ?? {}));
  const dedicated = specials.has(filter);
  const filters: Record<string, string> = {};
  const extraFilters: Record<string, string> = {};
  const groups = new Map<string, DisplayRow[]>();
  const counts = new Map<string, number>();
  let general = 0;
  for (const key of Object.keys(config.tabs)) if (key !== 'all') groups.set(key, []);
  for (const m of pool) {
    const key = source(m);
    if (m.baseHint) {
      counts.set(m.baseHint, (counts.get(m.baseHint) ?? 0) + 1);
      if (filter !== m.baseHint) continue;
    } else {
      general++;
      counts.set(key, (counts.get(key) ?? 0) + 1);
      if (filter !== 'all' && filter !== key) continue;
    }
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(m);
  }
  filters.all = config.tabs.all + ' · ' + general;
  const pairs = new Map<string, string[]>();
  const sides = new Set<'left' | 'right'>();
  for (const [key, items] of groups) {
    const title = config.tabs[key] ?? key;
    const runeSource = config.sources.some((src) => src.runes?.[key]);
    const menu = specials.has(key) ? extraFilters : filters;
    menu[key] = (runeSource ? 'Руна · ' : '') + title + ' · ' + (counts.get(key) ?? 0);
    if (!items.length) continue;
    for (const slot of ['P', 'S', 'I', 'E'] as const) {
      const rows = items.filter((m) => m.slot === slot);
      if (!rows.length) continue;
      // Implicits and corruptions share a row, just like the two slots of an affix source.
      const pair = key === 'I' || key === 'E' ? 'implicitAndCorrupted' : key;
      if (!pairs.has(pair)) pairs.set(pair, []);
      sides.add(slot === 'P' || slot === 'I' ? 'left' : 'right');
      pairs
        .get(pair)!
        .push(renderPanel({ sourceKey: key, slot, title, rows, selected, render, closed, tiered: true }));
    }
  }
  $('tabs')!.innerHTML =
    '<select id="modSource" aria-label="Источник свойств"' +
    (dedicated ? ' class="specialSource"' : '') +
    '>' +
    options(filters, filter) +
    (specials.size ? '<optgroup label="Особые базы">' + options(extraFilters, filter) + '</optgroup>' : '') +
    '</select>' +
    '<button type="button" class="foldSources" data-fold-sources>' +
    icon('down') +
    icon('down') +
    '</button>';
  box.classList.toggle('single', sides.size < 2);
  const panels = Array.from(
    pairs.values(),
    (items) => '<div class="sourceRow">' + items.join('') + '</div>',
  ).join('');
  const links =
    filter === 'all'
      ? [...specials]
          .filter((key) => counts.get(key))
          .map(
            (key) =>
              `<button class="specialLink" data-show-source="${esc(key)}">${icon('ring')}<strong>${esc(config.tabs[key])}</strong>
       <span>${counts.get(key)}</span>${icon('down')}</button>`,
          )
          .join('')
      : '';
  box.innerHTML = panels + links || empty;
  updateFoldButton();
}

export function updateFoldButton() {
  const button = $('tabs')!.querySelector<HTMLButtonElement>('[data-fold-sources]');
  if (!button) return;
  const open = !!$('catalog')!.querySelector('[data-section][open]');
  button.disabled = !$('catalog')!.querySelector('[data-section]');
  button.title = open ? 'Свернуть все блоки' : 'Развернуть все блоки';
  button.setAttribute('aria-label', button.title);
  button.classList.toggle('unfold', !open);
}
