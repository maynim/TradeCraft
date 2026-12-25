import { row, num } from '../engine/model';
import { icon } from '../gems';
export const scoreNumber = (n) =>
  Number(n.toFixed(3)).toLocaleString('ru-RU', { useGrouping: false, maximumFractionDigits: 3 });
export function groupControls({ state, byId, redraw, notify, calc, $, balancedWeights, options }) {
  const previousWeights = new WeakMap();

  function balanceControls(g, i) {
    if (g.type !== 'weight') return '';
    const title =
      g.rows.length < 2
        ? 'Добавьте хотя бы два числовых свойства'
        : 'Выровнять вклад свойств в сумму. Знаки весов сохранятся.';
    return (
      '<div class="weightTools"><button data-op="balance" title="' +
      title +
      '" ' +
      (g.rows.length < 2 ? 'disabled' : '') +
      '><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18m-5 0h10M4 7l8-2 8 2M5 7l-4 8h8L5 7zm14 0-4 8h8l-4-8zM1 15q4 5 8 0m6 0q4 5 8 0"/></svg>Сбалансировать веса</button>' +
      '<select data-basis aria-label="Группа ' +
      (i + 1) +
      ' · Способ балансировки" title="По максимуму — равный вклад лучших значений. По середине — равный вклад в середине диапазона.">' +
      options({ max: 'По максимуму', mid: 'По середине' }, g.balanceBy || 'max') +
      '</select></div>' +
      '<div class="balanceNotice" ' +
      (previousWeights.has(g) ? '' : 'hidden') +
      '><span>Веса изменены' +
      ((!g.auto && g.min !== '') || g.max !== '' ? ' · Проверьте порог суммы' : '') +
      '</span><button class="bare" data-op="revert">' +
      icon('undo') +
      'Вернуть веса</button></div>'
    );
  }
  function applyBalance(g, el, revert) {
    let weights;
    if (revert) {
      weights = previousWeights.get(g);
      if (!weights) return;
      previousWeights.delete(g);
    } else {
      try {
        weights = balancedWeights(g);
      } catch (err) {
        notify(err.message);
        return;
      }
      if (weights.every((v, j) => v === num(g.rows[j].w))) {
        notify('Веса уже сбалансированы');
        return;
      }
      previousWeights.set(
        g,
        g.rows.map((r) => r.w),
      );
    }
    g.rows.forEach((r, j) => (r.w = weights[j]));
    el.querySelectorAll('[data-field="w"]').forEach((input, j) => (input.value = weights[j]));
    el.querySelector('.balanceNotice').hidden = revert;
    calc();
  }

  function addTo(i, id, from = null, toggle = false) {
    const s = state();
    const g = s.groups[i],
      m = byId.get(id);
    if (!g || !m || m.blocked || from?.i === i) return;
    if (g.type === 'weight' && m.min === null) {
      notify('Для свойства без числа выберите AND или COUNT');
      return;
    }
    const j = g.rows.findIndex((r) => r.id === id);
    if (j < 0 || toggle) previousWeights.delete(g);
    if (from && j < 0) previousWeights.delete(s.groups[from.i]);
    if (j >= 0) {
      if (!toggle) {
        notify('Это свойство уже есть в группе ' + (i + 1));
        return;
      }
      g.rows.splice(j, 1);
    } else {
      const r = from ? s.groups[from.i].rows.splice(from.j, 1)[0] : row(id);
      g.rows.push(r);
    }
    s.active = i;
    g.collapsed = false;
    redraw(j < 0);
  }

  function bindGroupDrag() {
    let drag = null;
    function dragEnd() {
      drag = null;
      document
        .querySelectorAll('.dropping,.dragging')
        .forEach((el) => el.classList.remove('dropping', 'dragging'));
    }
    document.addEventListener('dragstart', (e) => {
      const hit = e.target.closest('[data-add]'),
        source = e.target.closest('.dragname');
      if (hit && !hit.disabled) drag = { id: hit.dataset.add };
      else if (source) {
        const i = +source.closest('[data-g]').dataset.g,
          j = +source.closest('[data-j]').dataset.j;
        drag = { id: state().groups[i].rows[j].id, from: { i, j } };
      } else return;
      e.dataTransfer.effectAllowed = drag.from ? 'move' : 'copy';
      e.dataTransfer.setData('text/plain', byId.get(drag.id).en);
      (source || hit).classList.add('dragging');
    });
    document.addEventListener('dragend', dragEnd);
    $('selection').ondragover = (e) => {
      if (!drag) return;
      const box = e.target.closest('[data-g]'),
        area = $('selection'),
        rect = area.getBoundingClientRect();
      if (e.clientY < rect.top + 25) area.scrollTop -= 10;
      else if (e.clientY > rect.bottom - 25) area.scrollTop += 10;
      for (const el of area.querySelectorAll('.dropping')) if (el !== box) el.classList.remove('dropping');
      if (!box) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = drag.from ? 'move' : 'copy';
      box.classList.add('dropping');
    };
    $('selection').ondragleave = (e) => {
      if (!$('selection').contains(e.relatedTarget))
        $('selection').querySelector('.dropping')?.classList.remove('dropping');
    };
    $('selection').ondrop = (e) => {
      if (!drag) return;
      e.preventDefault();
      const box = e.target.closest('[data-g]'),
        { id, from } = drag;
      dragEnd();
      if (box) addTo(+box.dataset.g, id, from);
    };
  }
  return { balanceControls, previousWeights, applyBalance, addTo, bindGroupDrag };
}
