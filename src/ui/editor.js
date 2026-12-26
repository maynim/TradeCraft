import { icon } from '../gems';
import { range, retiredStat } from '../catalog/availability';
import { modes, row } from '../engine/model';
import { rollBounds } from '../engine/variants';
import { badge, groupName, special } from './labels';
import { esc, options } from './dom';
export const groupLabel = (g, i) => '№' + (i + 1) + ' · ' + modes[g.type];
export function renderGroups(s, catalog, lang, balanceControls) {
  function groupRow(g, i, r, j) {
    if (!catalog.stats[r.id]) {
      return `<div class="rule" data-j="${j}"><span class="error" title="${esc(r.id)}">${esc(retiredStat(catalog.config, r.id))} · недоступно</span>
        <button class="bare remove" data-op="remove" aria-label="Убрать недоступное свойство">${icon('x')}</button></div>`;
    }
    const m = catalog.stats[r.id],
      weight = g.type === 'weight',
      bounds = catalog.config.tiered && m.min !== null && rollBounds(catalog, s, row(m.id)),
      values = bounds ? range({ min: bounds[0], max: bounds[1], percent: m.percent }) : range(m),
      title = esc(m.en + ' · ' + values);
    const field = (k, l, ph) =>
      '<input autocomplete="off" inputmode="decimal" title="' +
      l +
      ' · ' +
      title +
      '" aria-label="Группа ' +
      (i + 1) +
      ' · ' +
      esc(m.en) +
      ' · ' +
      l +
      '" data-field="' +
      k +
      '" value="' +
      esc(r[k]) +
      '" placeholder="' +
      ph +
      '">';
    const move =
      s.groups.length > 1
        ? '<button class="bare move" data-op="move" title="Перенести в другую группу" aria-label="Перенести ' +
          esc(m.en) +
          '"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5v8q0 2 2 2h12m-5-5 5 5-5 5"/></svg></button>'
        : '';
    return (
      '<div class="rule" data-j="' +
      j +
      '"><div class="dragname" draggable="true" title="' +
      esc(m.full) +
      ' · ' +
      values +
      '">' +
      badge(m) +
      '<span>' +
      (m.baseHint ? esc(catalog.config.tabs[m.baseHint]) + ' · ' : '') +
      special(m) +
      groupName(m) +
      (m.average ? 'Средний урон · ' : '') +
      esc(m.slot === 'R' ? (lang === 'ru' ? catalog.config.tabs[m.sourceLabel] : m.affix) : m[lang]) +
      (m.min === null && m[lang].includes('#') ? ' · только наличие' : '') +
      '</span></div>' +
      (m.min === null
        ? ''
        : '<div class="bounds">' +
          (weight
            ? '<label>Вес ' + field('w', 'Вес', 'Вес') + '</label><span class="contribution"></span>'
            : '') +
          field('lo', 'Мин', 'Мин') +
          field('hi', 'Макс', 'Макс') +
          '</div>') +
      move +
      '<button class="bare remove" data-op="remove" title="Убрать свойство" aria-label="Убрать ' +
      esc(m.en) +
      '">' +
      icon('x') +
      '</button></div>'
    );
  }
  function groupBox(g, i) {
    const n = g.rows.length,
      on = i === s.active,
      title = groupLabel(g, i);
    const field = (k, l) =>
      '<input inputmode="' +
      (g.type === 'count' ? 'numeric' : 'decimal') +
      '" autocomplete="off" aria-label="' +
      title +
      ' · ' +
      l +
      '" title="' +
      l +
      '" data-param="' +
      k +
      '" value="' +
      esc(g[k]) +
      '" placeholder="' +
      l +
      '">';
    const summary =
      g.type === 'and'
        ? 'Все ' + n
        : g.type === 'count'
          ? (g.count || '0') + (g.countMax !== '' ? '–' + g.countMax : '') + ' из ' + n
          : 'Σ · ' + n;
    const details =
      g.type === 'count'
        ? '<div class="conditions"><span>Совпадения <small data-cap></small></span>' +
          field('count', 'Мин') +
          field('countMax', 'Макс') +
          '</div>'
        : g.type === 'weight'
          ? '<div class="conditions"><span>Сумма <small data-cap></small></span><button class="bare ratio" data-op="auto">' +
            (g.auto ? 'Числом' : 'В %') +
            '</button>' +
            (g.auto ? '<strong data-score></strong>' : field('min', 'Мин')) +
            field('max', 'Макс') +
            '</div>' +
            (g.auto
              ? '<div class="score progress"><input type="range" min="0" max="100" step="1" data-param="pct" aria-label="' +
                title +
                ' · Процент от максимума" value="' +
                esc(g.pct) +
                '"><strong data-pct></strong></div>'
              : '')
          : '';
    return (
      '<div class="groupbox' +
      (on ? ' active' : '') +
      (g.collapsed ? ' collapsed' : '') +
      '" data-g="' +
      i +
      '">' +
      '<div class="grouphead"><button class="bare choose" data-op="select" aria-pressed="' +
      on +
      '" title="Добавлять в группу ' +
      (i + 1) +
      '" aria-label="Выбрать группу ' +
      (i + 1) +
      '">' +
      (i + 1) +
      '</button>' +
      '<select data-type aria-label="Тип группы ' +
      (i + 1) +
      '" class="kind ' +
      g.type +
      '">' +
      options(modes, g.type) +
      '</select>' +
      '<button class="bare target" data-op="select" title="Выбрать группу ' +
      (i + 1) +
      '">' +
      (g.collapsed ? summary : on ? 'Активная' : n + ' св.') +
      '</button>' +
      '<button class="bare fold" data-op="fold" aria-expanded="' +
      !g.collapsed +
      '" title="' +
      (g.collapsed ? 'Развернуть' : 'Свернуть') +
      ' группу">' +
      icon('down') +
      '</button>' +
      '<button class="bare remove" data-op="delete" title="Удалить группу" aria-label="Удалить группу ' +
      (i + 1) +
      '">' +
      icon('trash') +
      '</button></div>' +
      (g.collapsed
        ? ''
        : details +
          balanceControls(g, i) +
          (n
            ? g.rows.map((r, j) => groupRow(g, i, r, j)).join('')
            : '<button class="bare droptext" data-op="select">' +
              icon('plus') +
              (on ? 'Выберите свойства в каталоге' : 'Добавлять свойства сюда') +
              '</button>')) +
      '</div>'
    );
  }

  return s.groups.map(groupBox).join('');
}
