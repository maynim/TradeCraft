import { prepareSearch, renderCatalog, updateTags as renderTags } from './catalog';
import { updateFoldButton } from './sections';
import { requirementLabel } from './tiers';
import { familyDefences, isTotal } from '../catalog/equipment';
import { renderProperties, setTotalsOpen, updateTotals } from './properties';
import { groupLabel, renderGroups } from './editor';
import { $, esc, options } from './dom';
import {
  category,
  available as supports,
  blank,
  candidates,
  mapBounds,
  commonRequirements,
} from '../catalog/availability';
import { allRows, group, modes, statuses, currencies, leagues, num } from '../engine/model';
import { rollBounds, balancedWeights } from '../engine/variants';
import { analysis } from '../engine/analysis';
import { encode, decode } from '../trade/codec';
import { storage, migrate } from '../storage/state';
import { examples } from './examples';
import { icon } from '../gems';
import { groupControls, scoreNumber } from './groups';
import { itemPicker, pickerEntries } from './itemPicker';

export function mount(db) {
  const { categories } = db;
  const {
    example,
    doubleCount,
    coinExample,
    ringExample,
    amuletExample,
    beltExample,
    gloveExample,
    defenceExample,
    projectileExample,
    bootExample,
    chronomancyExample,
    helmetExample,
    berserkingExample,
    bodyExample,
    soulExample,
    physicalBowExample,
    projectileBowExample,
    quiverExample,
    shieldExample,
    bucklerExample,
    focusExample,
    waystoneExample,
    tabletExample,
  } = examples(categories);
  const store = storage(() => localStorage),
    { get, put } = store;
  const currentCatalog = () => category(categories, s.category);
  const config = () => currentCatalog().config;
  const byId = { get: (id) => currentCatalog().stats[id] };
  const available = (m, state) => supports(category(categories, state.category), m, state);
  categories.forEach(prepareSearch);
  function catalog(preserve = false) {
    renderCatalog(currentCatalog(), s, tab, lang, preserve);
  }
  function updateTags() {
    renderTags(currentCatalog(), s, lang);
  }
  const entries = pickerEntries(categories);
  const items = new Map(entries.map(({ item }) => [item.id, item]));
  const itemId = (state) =>
    items.get(state.category).tradeFamilies?.[state.family]?.shortcutIcon ? state.family : state.category;
  const draftKey = (s) => 'draft:' + itemId(s);
  let notifyTimer;
  let s,
    tab = 'all',
    presets = get('saved', []);
  const { balanceControls, previousWeights, applyBalance, addTo, bindGroupDrag } = groupControls({
    state: () => s,
    byId,
    redraw,
    notify,
    calc,
    $,
    options,
    balancedWeights: (g) => balancedWeights(currentCatalog(), s, g),
  });
  function baseName(state) {
    const { config: c } = category(categories, state.category);
    if (c.properties?.mapTier) {
      const [min, max] = mapBounds(state);
      return (
        c.title +
        ' · ' +
        (state.properties?.mapTier ? 'T' + (min === max ? min : min + '–' + max) : c.allBases)
      );
    }
    if (state.requirements) return c.title + ' · ' + requirementLabel(state.requirements);
    if (state.base) {
      const base = c.bases.find((b) => b.id === state.base);
      return (lang === 'ru' && base.ru) || base.name;
    }
    if (c.tradeFamilies?.[state.family]) return c.families[state.family];
    return c.allBases ?? (state.family === 'regular' ? 'Все базы' : 'Все ' + c.families[state.family]);
  }
  function notify(t) {
    $('toast').textContent = t;
    $('toast').className = 'visible';
    clearTimeout(notifyTimer);
    notifyTimer = setTimeout(() => ($('toast').className = ''), 3000);
  }
  function draft(id) {
    const { category: parent, family } = entries.find(({ item }) => item.id === id);
    const initial = parent === 'jewels' ? example() : blank(items.get(parent));
    if (family) initial.family = family;
    try {
      return migrate(categories, get(draftKey(initial), initial));
    } catch (err) {
      notify('Не удалось прочитать черновик. ' + err.message);
      return initial;
    }
  }
  const last = get('lastCategory', 'coins');
  s = draft(items.has(last) ? last : categories[0].config.id);
  const selectItem = itemPicker([...items.values()], categoryChange);
  for (let e of document.querySelectorAll('[data-icon]'))
    e.insertAdjacentHTML('afterbegin', icon(e.dataset.icon));
  $('leagues').innerHTML = leagues.map((l) => '<option value="' + l + '"></option>').join('');
  $('currency').innerHTML = options(currencies);
  $('status').innerHTML = options(statuses);
  $('corrupt').innerHTML = options({ '': 'Любое', true: 'Да', false: 'Нет' });
  const controls = ['league', 'price', 'status', 'currency', 'rarity', 'corrupt'];
  function resetView() {
    const c = currentCatalog();
    const base = c.config.bases.find((b) => b.id === s.base);
    const source = base?.implicitMods?.map((key) => c.config.implicitTagSources?.[key]).find(Boolean);
    tab =
      source ||
      allRows(s)
        .map((r) => c.stats[r.id]?.baseHint)
        .find(Boolean) ||
      'all';
    $('search').value = '';
    $('tag').value = '';
    $('catalog').scrollTop = 0;
    $('selection').scrollTop = 0;
  }
  const coinArt =
    '<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="golden" x2=".85" y2="1"><stop stop-color="#f8dfa1"/><stop offset=".23" stop-color="#b7792d"/><stop offset=".45" stop-color="#ffe6aa"/><stop offset=".73" stop-color="#99591d"/><stop offset="1" stop-color="#ecc273"/></linearGradient><radialGradient id="face" cx=".28" cy=".2" r=".92"><stop stop-color="#98632c"/><stop offset="1" stop-color="#392113"/></radialGradient></defs><g transform="rotate(13 32 32)"><circle cx="32" cy="33" r="30" fill="#844918"/><circle cx="32" cy="31" r="29" fill="url(#golden)" stroke="#ffda91"/><circle cx="32" cy="31" r="25" fill="url(#face)" stroke="#482807"/><circle cx="32" cy="31" r="22.6" fill="none" stroke="#f4c578" stroke-width="1.5" stroke-dasharray="1.2 2.2"/><path fill="url(#golden)" stroke="#5a3310" stroke-width=".6" d="M32 11l5 5-2 2v5l9 1-3 5-5-2v12l-4 12-4-12V27l-5 2-3-5 9-1v-5l-2-2Z"/><path stroke="#ffdb92" fill="none" d="M32 27v18M24 42q-10-6-7-17M40 42q10-6 7-17M17 33l4-4M47 33l-4-4M21 39l1-5M43 39l-1-5"/></g></svg>';
  $('coinArt').innerHTML = coinArt;
  function categoryUI() {
    const c = config();
    document.body.classList.toggle('coin', c.icon === 'coin');
    document.body.classList.toggle('tiered', !!c.tiered);
    $('catalog').classList.toggle('waystoneList', c.tradeCategory === 'map.waystone');
    $('catalog').classList.toggle('tabletList', c.tradeCategory === 'map.tablet');
    selectItem(items.get(itemId(s)));
    $('search').placeholder = c.showAffix ? 'Свойство или суффикс' : 'Поиск свойств';
    const rarities = { nonunique: 'Не уникальные', rare: 'Редкие', magic: 'Магические', '': 'Любая' };
    $('rarity').innerHTML = options(
      Object.fromEntries(
        Object.entries(rarities).filter(([id]) => !id || id === 'nonunique' || c.limits[id]),
      ),
      s.rarity,
    );
    $('families').hidden = Object.keys(c.families).length < 2 || itemId(s) !== s.category;
    $('families').classList.toggle('tradeFamilies', !!c.tradeFamilies);
    $('families').innerHTML = Object.entries(c.families)
      .filter(([id]) => !c.tradeFamilies?.[id]?.shortcutIcon)
      .map(
        ([id, l]) =>
          '<button data-family="' +
          esc(id) +
          '" aria-pressed="' +
          (s.family === id) +
          '" class="' +
          (s.family === id ? 'on' : '') +
          '">' +
          esc(l) +
          '</button>',
      )
      .join('');
  }
  function categoryChange(id) {
    if (id === itemId(s)) return;
    put(draftKey(s), s);
    const prevLeague = s.league;
    s = draft(id);
    if (!allRows(s).length && !Object.keys(s.properties ?? {}).length) s.league = prevLeague;
    resetView();
    full();
  }
  function full() {
    categoryUI();
    for (let k of controls) $(k).value = s[k];
    renderProperties(config(), s);
    updateTags();
    catalog();
    selection();
    reveal(s.active);
  }
  let lang = get('language', 'en') === 'ru' ? 'ru' : 'en',
    folded = false;
  function updateToggle(count = $('amount').textContent) {
    $('toggle').setAttribute('aria-expanded', !folded);
    $('toggle').innerHTML =
      icon('filter') + (folded ? 'Показать запрос' : 'Скрыть запрос') + '<b>' + count + '</b>';
  }
  $('toggle').onclick = () => {
    folded = !folded;
    document.querySelector('.workspace').classList.toggle('folded', folded);
    updateToggle();
  };
  $('language').onclick = (e) => {
    let v = e.target.dataset.lang;
    if (v && lang !== v) {
      lang = v;
      put('language', v);
      updateTags();
      catalog(true);
      selection();
    }
  };
  $('clearTag').onclick = () => {
    $('tag').value = '';
    catalog();
  };

  const current = () => s.groups[s.active];
  const selectGroupOptions = () =>
    Object.fromEntries(s.groups.map((g, i) => [i, groupLabel(g, i) + ' (' + g.rows.length + ')']));
  function quickUI() {
    $('destination').innerHTML = options(selectGroupOptions(), String(s.active));
    $('jumpTo').innerHTML = $('destination').innerHTML;
    $('jump').hidden = s.groups.length < 2;
    $('hint').hidden = s.groups.length >= 2;
  }
  function reveal(i, last = false) {
    const box = $('selection'),
      el = box.children[i];
    if (!el) return;
    const dy = el.getBoundingClientRect().top - box.getBoundingClientRect().top;
    const end = dy + el.offsetHeight - box.clientHeight;
    if (last && end > 0) box.scrollTop += end;
    else if (dy < 0 || end > 0) box.scrollTop += Math.min(dy, Math.max(0, end));
  }
  function redraw(last = false) {
    catalog(true);
    selection();
    reveal(s.active, last);
  }
  function activate(i, expand = true) {
    s.active = i;
    if (expand) current().collapsed = false;
    redraw();
  }
  function createGroup(type) {
    s.groups.push(group(type));
    activate(s.groups.length - 1);
  }
  $('modes').innerHTML = Object.entries(modes)
    .map(
      ([k, v]) =>
        '<button data-new="' +
        k +
        '" title="Добавить группу ' +
        v +
        '" aria-label="Добавить группу ' +
        v +
        '">' +
        icon('plus') +
        v +
        '</button>',
    )
    .join('');
  $('modes').onclick = (e) => {
    const b = e.target.closest('[data-new]');
    if (b) createGroup(b.dataset.new);
  };
  $('jumpTo').onchange = $('destination').onchange = (e) => activate(+e.target.value);
  $('quickNew').onclick = () => {
    modal('Добавить группу', $('modes').innerHTML.replaceAll('data-new', 'class="newQuick" data-new'));
    $('modalContent').onclick = (e) => {
      const b = e.target.closest('[data-new]');
      if (b) {
        closeBox();
        createGroup(b.dataset.new);
      }
    };
  };
  function selection() {
    quickUI();
    $('selection').innerHTML = renderGroups(s, currentCatalog(), lang, balanceControls);
    calc();
  }
  function calc() {
    const a = analysis(currentCatalog(), s);
    const count = allRows(s).length + updateTotals(config(), s, a.invalidProperties);
    $('mobile').textContent = 'К запросу · ' + count;
    $('amount').textContent = count;
    updateToggle(count);
    for (const [i, g] of s.groups.entries()) {
      const el = $('selection').children[i],
        info = a.info[i],
        cap = el.querySelector('[data-cap]');
      if (cap) cap.textContent = info.max === null ? '' : '· макс. ' + info.max;
      if (g.type === 'weight')
        el.querySelectorAll('.contribution').forEach((cell) => {
          const r = g.rows[Number(cell.closest('[data-j]').dataset.j)],
            bounds = rollBounds(currentCatalog(), s, r),
            w = num(r.w);
          if (!bounds || !Number.isFinite(w) || w === 0) {
            cell.textContent = '—';
            cell.title = 'Проверьте вес и границы';
            return;
          }
          const [lo, hi] = bounds,
            values = [...new Set(bounds.map((n) => scoreNumber(n * w)))];
          cell.textContent = '→ ' + values.join('…');
          cell.title =
            'Вклад в сумму при значениях ' +
            [...new Set([lo, hi])].join('–') +
            ' и весе ' +
            r.w +
            '. Середина диапазона даёт ' +
            scoreNumber(((lo + hi) * w) / 2);
        });
      if (el.querySelector('[data-score]')) {
        el.querySelector('[data-score]').textContent = 'от ' + (info.min ?? '—');
        el.querySelector('[data-pct]').textContent = g.pct + '%';
      }
    }
    for (let k of ['copy', 'open', 'save']) $(k).disabled = !!a.errors.length;
    let notes = a.notes.slice();
    if (!store.ok) notes.push('Браузер ограничил локальное хранение. Сохраните ссылку вручную.');
    $('messages').innerHTML =
      [...new Set(a.errors)].map((t) => '<div class="error">' + esc(t) + '</div>').join('') +
      [...new Set(notes)].map((t) => '<div class="warning">' + esc(t) + '</div>').join('');
    put(draftKey(s), s);
    put('lastCategory', itemId(s));
  }
  function moveDialog(i, j) {
    const r = s.groups[i].rows[j],
      m = byId.get(r.id);
    modal(
      'Перенести свойство',
      '<p>' +
        esc(m[lang]) +
        '</p>' +
        s.groups
          .map((g, k) =>
            k === i
              ? ''
              : '<button class="newQuick" data-dest="' +
                k +
                '" ' +
                (g.rows.some((x) => x.id === r.id) || (m.min === null && g.type === 'weight')
                  ? 'disabled'
                  : '') +
                '>' +
                groupLabel(g, k) +
                '</button>',
          )
          .join(''),
    );
    $('modalContent').onclick = (e) => {
      const b = e.target.closest('[data-dest]');
      if (b) {
        closeBox();
        addTo(+b.dataset.dest, r.id, { i, j });
      }
    };
  }
  $('selection').onclick = (e) => {
    const el = e.target.closest('[data-g]');
    if (!el) return;
    const i = +el.dataset.g,
      g = s.groups[i],
      op = e.target.closest('[data-op]')?.dataset.op,
      j = +e.target.closest('[data-j]')?.dataset.j;
    if (op === 'balance' || op === 'revert') {
      applyBalance(g, el, op === 'revert');
      return;
    }
    if (op === 'remove') {
      previousWeights.delete(g);
      g.rows.splice(j, 1);
      catalog(true);
      selection();
      return;
    }
    if (op === 'move') {
      moveDialog(i, j);
      return;
    }
    if (op === 'delete') {
      const old = structuredClone(s);
      s.groups.splice(i, 1);
      if (!s.groups.length) s.groups.push(group('and'));
      s.active = Math.min(s.groups.length - 1, s.active - (i < s.active ? 1 : 0));
      redraw();
      undo(old, 'Группа удалена');
      return;
    }
    if (op === 'fold') {
      g.collapsed = !g.collapsed;
      selection();
      return;
    }
    if (op === 'auto') {
      const a = analysis(currentCatalog(), s).info[i];
      if (g.auto) g.min = a.min ?? '';
      else if (a.max > 0 && g.min !== '')
        g.pct = Math.min(100, Math.max(0, Math.round((num(g.min) / a.max) * 100))) || 0;
      g.auto = !g.auto;
      selection();
      return;
    }
    if (e.target.closest('input,select,label')) return;
    if (i !== s.active || g.collapsed) activate(i);
  };
  $('selection').oninput = (e) => {
    const d = e.target.dataset,
      g = s.groups[+e.target.closest('[data-g]').dataset.g];
    if (d.field) {
      g.rows[+e.target.closest('[data-j]').dataset.j][d.field] = e.target.value;
      if (d.field === 'w' && previousWeights.delete(g))
        e.target.closest('[data-g]').querySelector('.balanceNotice').hidden = true;
    } else if (d.param) g[d.param] = e.target.value;
    else return;
    calc();
  };
  $('selection').onchange = (e) => {
    if (e.target.matches('[data-basis]')) {
      s.groups[+e.target.closest('[data-g]').dataset.g].balanceBy = e.target.value;
      calc();
      return;
    }
    if (!e.target.matches('[data-type]')) return;
    const i = +e.target.closest('[data-g]').dataset.g,
      g = s.groups[i];
    if (e.target.value === 'weight' && g.rows.some((r) => byId.get(r.id)?.min == null)) {
      e.target.value = g.type;
      notify('В группе есть свойства без числа. Для них нужен AND или COUNT');
      return;
    }
    previousWeights.delete(g);
    g.type = e.target.value;
    activate(i);
  };
  function changeBase(base, family, requirements, focus) {
    const next = { ...s, base, family, requirements },
      keep = allRows(s).filter((r) => byId.get(r.id) && available(byId.get(r.id), next));
    const allowed = familyDefences(config(), next);
    const lostTotals = Object.keys(s.properties ?? {}).filter(
      (id) => allowed && isTotal(config().properties[id]) && !allowed.includes(id),
    );
    const lostRows = allRows(s).length - keep.length;
    function apply() {
      if (lostTotals.length) {
        next.properties = { ...s.properties };
        for (const id of lostTotals) delete next.properties[id];
      }
      s = { ...next, groups: s.groups.map((g) => ({ ...g, rows: g.rows.filter((r) => keep.includes(r)) })) };
      if (config().groupByRequirements) {
        updateTags();
        catalog(true);
        selection();
        if (focus) $('bases').querySelector(focus)?.focus({ preventScroll: true });
        return;
      }
      resetView();
      full();
    }
    if (!lostRows && !lostTotals.length) apply();
    else
      confirmBox(
        config().groupByRequirements ? 'Сменить требования?' : 'Сменить базу?',
        lostTotals.length
          ? 'При переходе на «' +
              baseName(next) +
              '» будут убраны фильтры итоговых характеристик (' +
              lostTotals.map((id) => config().properties[id].label).join(', ') +
              ')' +
              (lostRows ? ' и недоступные свойства (' + lostRows + ')' : '') +
              '.'
          : 'Для варианта «' +
              baseName(next) +
              '» недоступны выбранные свойства (' +
              (allRows(s).length - keep.length) +
              '). При переходе они будут убраны из запроса.',
        config().groupByRequirements ? 'Применить требования' : 'Перейти на ' + baseName(next),
        apply,
      );
  }
  $('families').onclick = (e) => {
    const family = e.target.closest('[data-family]')?.dataset.family;
    if (!family) return;
    if (config().tradeFamilies) return changeBase('', family);
    const active = config().bases.find((b) => b.id === s.base);
    const next = active && config().bases.find((b) => b.family === family && b.icon === active.icon);
    changeBase(next?.id ?? '', family);
  };
  $('bases').onclick = (e) => {
    const band = e.target.closest('[data-tiers-min]');
    if (band) {
      const min = Number(band.dataset.tiersMin),
        max = Number(band.dataset.tiersMax);
      s.properties ??= {};
      if (min === 1 && max === 16) delete s.properties.mapTier;
      else s.properties.mapTier = { min, max };
      renderProperties(config(), s);
      updateTags();
      redraw();
      $('bases').querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
      return;
    }
    if (e.target.closest('[data-clear-rules]')) return changeBase('', s.family);
    const option = e.target.closest('[data-attribute]');
    if (option) {
      const { attribute, rule } = option.dataset;
      const rules = s.base ? commonRequirements(candidates(currentCatalog(), s)) : { ...s.requirements };
      if ((rules[attribute] ?? 'any') === rule) return;
      if (rule === 'any') delete rules[attribute];
      else rules[attribute] = rule;
      return changeBase(
        '',
        s.family,
        Object.keys(rules).length ? rules : undefined,
        '[data-attribute="' + attribute + '"][data-rule="' + rule + '"]',
      );
    }
    const b = e.target.closest('[data-base]');
    if (b) changeBase(b.dataset.base, s.family);
  };
  $('bases').onchange = (e) => {
    const value = e.target.value;
    e.target.value = s.base;
    changeBase(value, s.family);
  };
  $('any').onclick = () => changeBase('', s.family);
  $('catalog').addEventListener(
    'toggle',
    (e) => {
      if (e.target.matches('[data-section]')) updateFoldButton();
    },
    true,
  );
  function showSource(key) {
    tab = key;
    catalog();
    $('modSource').focus({ preventScroll: true });
  }
  $('tabs').onchange = (e) => {
    if (e.target.id !== 'modSource') return;
    if (tab === 'all' && e.target.value === 'all') $('search').value = '';
    showSource(e.target.value);
  };
  $('tabs').onclick = (e) => {
    if (e.target.closest('[data-fold-sources]')) {
      const open = !$('catalog').querySelector('[data-section][open]');
      for (const section of $('catalog').querySelectorAll('[data-section]')) section.open = open;
      $('catalog').scrollTop = 0;
      updateFoldButton();
      return;
    }
    const b = e.target.closest('[data-tab]');
    if (!b) return;
    tab = b.dataset.tab;
    catalog();
    $('catalog').scrollTop = 0;
  };
  for (let k of ['search', 'tag'])
    $(k).oninput = () => {
      catalog();
      $('catalog').scrollTop = 0;
    };
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !$('dialog').open && !e.target.matches('input,select')) {
      e.preventDefault();
      $('search').focus();
    }
  });
  $('catalog').onclick = (e) => {
    const shortcut = e.target.closest('[data-show-source]');
    if (shortcut) return showSource(shortcut.dataset.showSource);
    if (e.target.closest('[data-clear]')) {
      $('search').value = '';
      $('tag').value = '';
      if (config().tiered) tab = 'all';
      catalog();
      return;
    }
    const t = e.target.closest('[data-tag]');
    if (t) {
      $('tag').value = $('tag').value === t.dataset.tag ? '' : t.dataset.tag;
      catalog();
      return;
    }
    let b = e.target.closest('[data-add]');
    if (!b) return;
    const id = b.dataset.add;
    addTo(s.active, id, null, true);
    if (e.detail === 0)
      $('catalog')
        .querySelector('[data-add="' + id + '"]')
        ?.focus({ preventScroll: true });
  };
  $('toggleTotals').onclick = () => setTotalsOpen($('totalFields').hidden);
  $('clearTotals').onclick = () => {
    for (const [id, p] of Object.entries(config().properties)) if (isTotal(p)) delete s.properties[id];
    for (const el of $('totalFields').querySelectorAll('input')) el.value = '';
    setTotalsOpen(true);
    if (config().properties.mapTier) {
      updateTags();
      return redraw();
    }
    calc();
  };
  $('properties').oninput = $('totalFields').oninput = (e) => {
    const { property, bound } = e.target.dataset;
    if (!property) return;
    s.properties ??= {};
    const limits = (s.properties[property] ??= {});
    limits[bound] = e.target.value;
    if ([limits.min, limits.max].every((v) => v == null || v === '')) delete s.properties[property];
    if (property === 'mapTier') updateTags();
    if (property === 'mapTier' || (property === 'itemLevel' && bound === 'max')) {
      catalog(true);
      selection();
    } else calc();
  };
  for (let k of controls)
    $(k).oninput = (e) => {
      s[k] = e.target.value;
      if (k === 'rarity') {
        catalog(true);
        selection();
      } else calc();
    };
  $('league').onfocus = (e) => e.target.select();
  $('reset').onclick = () => {
    let old = s;
    s = {
      ...blank(config()),
      base: s.base,
      family: s.family,
      requirements: s.requirements,
      league: s.league,
    };
    resetView();
    full();
    undo(old, 'Запрос сброшен');
  };
  function undo(old, t) {
    notify(t);
    let b = document.createElement('button');
    b.style.cssText =
      'display:inline;margin-left:12px;background:none;border:0;color:#3a2a19;text-decoration:underline;height:20px;padding:0';
    b.textContent = 'Отменить';
    b.onclick = () => {
      s = old;
      resetView();
      full();
      $('toast').className = '';
    };
    $('toast').append(b);
  }
  function modal(title, html) {
    $('modalTitle').textContent = title;
    $('modalContent').innerHTML = html;
    if (!$('dialog').open) $('dialog').showModal();
  }
  function closeBox() {
    $('dialog').close();
  }
  $('close').onclick = closeBox;
  $('dialog').onclick = (e) => {
    if (e.target === $('dialog')) {
      const r = $('dialog').getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeBox();
    }
  };
  function confirmBox(title, body, act, fn) {
    modal(
      title,
      '<p>' +
        esc(body) +
        '</p><button id="yes" class="gold">' +
        esc(act) +
        '</button><button class="bare" style="margin:14px auto 0" id="no">Отмена</button>',
    );
    $('yes').onclick = () => {
      closeBox();
      fn();
    };
    $('no').onclick = closeBox;
  }
  function form(title, prompt, label, def, action, fn) {
    modal(
      title,
      '<p>' +
        prompt +
        '</p><form class="form" id="form"><label>' +
        label +
        '<input autocomplete="off" id="field" required value="' +
        esc(def) +
        '"></label><div id="issue"></div><button class="gold">' +
        action +
        '</button></form>',
    );
    $('field').focus();
    $('field').select();
    $('form').onsubmit = async (e) => {
      e.preventDefault();
      try {
        let v = $('field').value.trim();
        if (!v) throw Error('Заполните поле.');
        await fn(v);
      } catch (err) {
        $('issue').className = 'error';
        $('issue').textContent = err.message;
      }
    };
  }
  $('save').onclick = () =>
    form(
      'Сохранить пресет',
      'Пресеты сохраняются только в этом браузере на этом сайте.',
      'Название',
      baseName(s) + ' · ' + (presets.length + 1),
      'Сохранить',
      (v) => {
        if (v.length > 80) throw Error('Не более 80 символов.');
        if (presets.some((p) => p.name === v)) throw Error('Такое имя уже есть. Укажите другое.');
        let list = [{ name: v, state: structuredClone(s) }, ...presets];
        if (!put('saved', list)) throw Error('Хранилище недоступно. Скопируйте ссылку.');
        presets = list;
        closeBox();
        notify('Пресет сохранён');
      },
    );
  $('saved').onclick = function showSaved() {
    const items = [
      ...presets.map((p) => {
        try {
          return { ...p, state: migrate(categories, p.state) };
        } catch (err) {
          return { ...p, error: err.message };
        }
      }),
      { name: 'Пример · Две группы COUNT', state: doubleCount() },
      { name: 'Пример · Bullseye', state: coinExample() },
      { name: 'Пример · Лучник', state: example() },
      { name: 'Пример · Кольцо со здоровьем и двумя сопротивлениями', state: ringExample() },
      { name: 'Пример · Амулет со здоровьем, духом и уровнем чар', state: amuletExample() },
      { name: 'Пример · Пояс с двумя ячейками, здоровьем и сопротивлениями', state: beltExample() },
      { name: 'Пример · Перчатки со здоровьем, скоростью атаки и физическим уроном', state: gloveExample() },
      { name: 'Пример · Перчатки с уклонением, энергощитом и здоровьем', state: defenceExample() },
      { name: 'Пример · Перчатки с +2 к уровню умений снарядов', state: projectileExample() },
      {
        name: 'Пример · Сапоги со скоростью от 30%, здоровьем и двумя сопротивлениями',
        state: bootExample(),
      },
      { name: 'Пример · Сапоги с Хрономантией и защитой от замедления', state: chronomancyExample() },
      {
        name: 'Пример · Шлем с +2 к уровню умений приспешников, энергощитом и здоровьем',
        state: helmetExample(),
      },
      {
        name: 'Пример · Шлем с +10 к максимуму свирепости и свирепостью при получении удара',
        state: berserkingExample(),
      },
      { name: 'Пример · Доспех с бронёй от 1000, здоровьем и духом', state: bodyExample() },
      { name: 'Пример · Наряд призывателя с духом от базы, префикса и руны', state: soulExample() },
      { name: 'Пример · Лук от 400 физического DPS и 1,3 атаки в секунду', state: physicalBowExample() },
      {
        name: 'Пример · Лук с +3 к уровню умений снарядов и шансом дополнительного снаряда от 100%',
        state: projectileBowExample(),
      },
      {
        name: 'Пример · Колчан с +1 к уровню умений снарядов, уроном умениями лука и скоростью атаки',
        state: quiverExample(),
      },
      {
        name: 'Пример · Ростовой щит с блоком от 30%, бронёй от 300 и здоровьем от 120',
        state: shieldExample(),
      },
      {
        name: 'Пример · Баклер с блоком от 24%, уклонением от 250 и длительностью парирования',
        state: bucklerExample(),
      },
      {
        name: 'Пример · Фокус с +1 к уровню чар, скоростью сотворения от 20% и энергощитом от 140',
        state: focusExample(),
      },
      {
        name: 'Пример · Карты T15–16 с размером групп от 15% без штрафов к макс. сопротивлениям и восстановлению',
        state: waystoneExample(),
      },
      {
        name: 'Пример · Табличка Ритуала на 10 применений с обновлениями наград и данью от 25%',
        state: tabletExample(),
      },
    ];
    modal(
      'Пресеты',
      items
        .map(
          ({ name, state, error }, i) =>
            '<div class="saved"><button class="bare" data-load="' +
            i +
            '">' +
            esc(name) +
            '<small>' +
            (error
              ? esc(error)
              : esc(baseName(state)) +
                ' · Фильтры ' +
                (allRows(state).length + Object.keys(state.properties ?? {}).length) +
                ' · ' +
                esc(state.league)) +
            '</small></button>' +
            (i < presets.length
              ? '<button class="square bare" aria-label="Удалить" data-del="' +
                i +
                '">' +
                icon('trash') +
                '</button>'
              : '') +
            '</div>',
        )
        .join(''),
    );
    $('modalContent').onclick = (e) => {
      let b = e.target.closest('[data-load],[data-del]');
      if (!b) return;
      if (b.dataset.del !== undefined) {
        let i = +b.dataset.del;
        confirmBox('Удалить пресет?', presets[i].name, 'Удалить', () => {
          presets.splice(i, 1);
          put('saved', presets);
          showSaved();
        });
        return;
      }
      const item = items[+b.dataset.load];
      if (item.error) {
        notify(item.error);
        return;
      }
      const old = s;
      s = structuredClone(item.state);
      closeBox();
      resetView();
      full();
      undo(old, 'Пресет загружен');
    };
  };
  $('import').onclick = () =>
    form(
      'Импорт ссылки',
      'Вставьте длинный адрес поиска PoE 2 Trade с параметрами предмета. Короткие ссылки с серверным ID не содержат фильтров.',
      'Ссылка Trade',
      '',
      'Импортировать',
      async (v) => {
        let next = await decode(categories, v);
        const old = s;
        s = next;
        closeBox();
        resetView();
        full();
        undo(old, 'Фильтры загружены');
      },
    );
  function showLink(url) {
    modal(
      'Готовая ссылка',
      '<p>Скопируйте адрес или откройте его в браузере с авторизацией Path of Exile.</p><input id="url" readonly aria-label="Ссылка"><a id="follow" target="_blank" rel="noopener noreferrer" style="display:block;margin-top:16px">Открыть в Trade ↗</a>',
    );
    $('url').value = url;
    $('follow').href = url;
    $('url').select();
  }
  $('copy').onclick = async () => {
    try {
      let url = await encode(currentCatalog(), s);
      try {
        await navigator.clipboard.writeText(url);
        notify('Ссылка скопирована');
      } catch {
        showLink(url);
      }
    } catch (e) {
      notify(e.message);
    }
  };
  $('open').onclick = async () => {
    try {
      let url = await encode(currentCatalog(), s);
      const w = window.open(url, '_blank');
      if (w) w.opener = null;
      else showLink(url);
    } catch (e) {
      notify(e.message);
    }
  };
  $('help').onclick = $('about').onclick = () =>
    modal(
      'Как пользоваться TradeCraft',
      `
<p>Нажмите на название предмета вверху, чтобы сменить тип. В меню можно искать по русскому или английскому названию. Для каждого типа сохраняется свой черновик запроса.</p>
<p><strong>Атлас.</strong> Для карт выберите тир кнопками или введите границы в «Вашем запросе». В раскрытом свойстве указан тир карты для каждого диапазона. Чтобы исключить опасные свойства, добавьте их в отдельную группу COUNT и задайте обе границы 0. Для табличек выберите тип и укажите, сколько применений должно оставаться. Для поиска всех типов оставьте «Все таблички».</p>
<p>Нажмите на строку, чтобы выбрать свойство или убрать его. Нажатие на цветной тег фильтрует оба списка. Повторное нажатие снимает фильтр. Переключатель EN / RU меняет язык названий. В режиме «Все базы» цветные точки показывают доступные базы. <strong>P</strong> — префикс, <strong>S</strong> — суффикс. Точное описание на английском доступно при наведении. Русские подписи — краткий перевод. Клавиша <strong>/</strong> переводит фокус в поиск.</p>
<p>Нажмите на заголовок, чтобы свернуть список. В столбце Tier указано число тиров или вариантов свойства. Если их несколько, нажмите на число со стрелкой, чтобы увидеть названия аффиксов и точные диапазоны. У самоцветов и монет iLvl показывает минимальный уровень предмета. Цепочка отмечает свойства с парным эффектом. На вкладке «Парные» показаны только варианты монет с таким эффектом.</p>
<p><strong>Группы.</strong> Нажмите + AND, + COUNT или + Weighted Sum, чтобы добавить блок. Нажмите номер нужного блока, чтобы сделать его активным. Клик по свойству в каталоге меняет только активную группу. Галочка отмечает свойства в ней, номер показывает первую из других групп, где есть свойство.</p>
<p>Перетащите свойство из каталога в любой блок или за название из одного блока в другой. Для переноса также можно нажать стрелку в строке. В разные группы можно добавить одно свойство с разными условиями. Все непустые группы действуют одновременно. В пресетах есть пример с двумя COUNT.</p>
<p><strong>AND</strong> требует каждое свойство. В COUNT задайте границы числа совпадений. Для ровно двух совпадений введите 2 в обоих полях. Пустое поле не ограничивает поиск. При переходе к весам заданные границы сохраняются. Пустые блоки остаются в пресете и пропускаются при создании ссылки.</p>
<p><strong>Weighted Sum</strong> складывает значения, умноженные на веса. Например, 10% урона с весом 1 и 3% скорости с весом 3 дают 19. Порог задаётся числом или долей от максимума. Максимум учитывает AND и COUNT. Другие взвешенные суммы оцениваются отдельно. Свойства без числа доступны для AND и COUNT. На Trade для сортировки по сумме нажмите Sum.</p>
<p><strong>Сбалансировать веса</strong> выравнивает вклад выбранных свойств одной группы. Для диапазонов 2–4 и 10–15 в режиме «По максимуму» получаются веса 3,75 и 1. Оба лучших значения дают 15 очков. «По середине» сравнивает середины диапазонов, здесь это 3 и 12,5. Коэффициенты округляются до четырёх знаков. Стрелка у веса показывает вклад от нижней до верхней границы.</p>
<p>Расчёт учитывает поля «Мин» и «Макс» каждой строки и сохраняет знак веса. Числовые пороги остаются прежними, процент пересчитывается автоматически. После изменения состава группы или границ нажмите кнопку ещё раз. Веса можно скорректировать вручную с учётом важности свойства для билда.</p>
<p><strong>Кольца.</strong> Выберите базу или оставьте «Все кольца». По умолчанию поиск охватывает все блоки. Нажмите на заголовок, чтобы свернуть блок, или выберите нужный источник в списке «Все источники». В блоке Implicit можно задать собственное свойство базы, в том числе пару сопротивлений для Two-Stone Ring. Это свойство не занимает места префикса или суффикса.</p>
<p><strong>Амулеты.</strong> Для поиска по духу, здоровью или уровню чар откройте «Базовые». В блоке «Умения» можно выбрать умение амулета и задать его уровень. У амулетов горести, предвестия и отсутствия бывает по одному такому умению. Чтобы искать любое из нескольких, добавьте их в группу COUNT с минимумом 1.</p>
<p><strong>Пояса.</strong> В блоке Implicit можно одновременно выбрать бонус базы и число ячеек для оберегов. Для двух ячеек укажите минимум 2. Вторая доступна с iLvl 30. У Forking, Invoking, Sinew и Stalking Belt всегда одна собственная ячейка. Дополнительная ячейка Bloodmark задаётся отдельно. Варианты «Наследия волшебника» ищутся по названию.</p>
<p><strong>Перчатки, сапоги, шлемы и броня.</strong> У каждой характеристики три кнопки. × исключает требование, – оставляет его на ваше усмотрение, ✓ делает обязательным. Например, выберите × для STR, – для DEX и ✓ для INT, чтобы искать базы INT или INT/DEX. Круговая стрелка сбрасывает только требования. Рядом показаны диапазоны базовой защиты без качества и модификаторов. Ссылка с конкретной базой сохраняет её до изменения требований.</p>
<p><strong>Руны перчаток.</strong> «Охота Колра» открывает свойства Меткого стрелка, «Мрачность Катлы» — Разложения. Выберите источник или найдите свойство по названию руны. Для +2 к уровню умений снарядов добавьте суффикс из «Охоты Колра» и задайте минимум 2.</p>
<p><strong>Скорость сапог.</strong> Базовый префикс даёт до 35% скорости передвижения. «Сидерий Утреда» открывает альтернативный префикс Хрономантии со скоростью до 32% и защитой от замедления. У обоих префиксов один фильтр скорости. Для поиска именно Хрономантии добавьте в AND ослабление замедления из блока руны. Бонус от осквернения выбирается отдельно в Corrupted.</p>
<p><strong>Итоговые характеристики.</strong> Укажите минимум, максимум или обе границы в панели «Ваш запрос». Например, для перчаток можно задать уклонение от 180 и энергетический щит от 50, а в группе AND выбрать здоровье. Trade проверит все три условия. Расчёт весов учитывает только аффиксы. Нажмите на заголовок, чтобы свернуть поля и увидеть заданные границы. Круговая стрелка в заголовке очищает только этот блок.</p>
<p><strong>Шлемы.</strong> Для +2 к уровню всех умений приспешников выберите базовый суффикс и задайте минимум 2. Бонус от осквернения задаётся отдельно в Corrupted. Чтобы найти свойства Неистовства, выберите «Резня Вораны» в списке источников или введите название руны в поиск.</p>
<p><strong>Броня.</strong> В блоке Implicit можно искать собственные свойства доспехов по названию базы. Например, у наряда призывателя есть свой бонус к духу. Его можно совместить с обычным префиксом на дух и процентным бонусом от руны «Присмотр Медведя».</p>
<p><strong>Луки.</strong> Выберите «Оружие» → «Двуручное» → «Луки». Рядом с конкретной базой показаны урон, скорость и шанс критического удара без качества и модификаторов. В «Итоговых характеристиках» задайте DPS, атаки в секунду и шанс крита готового лука. Для +4 к уровню умений снарядов нужен iLvl 81. Шанс дополнительного снаряда от базы и от суффикса задаётся отдельно. Свойства Разрушения открывает руна «Сила Трада».</p>
<p><strong>Колчаны.</strong> Выберите «Оружие» → «Левая рука» → «Колчаны». У лука и колчана отдельные запросы. Колчан боевых стрел даёт 7–10% скорости атаки от базы. Чтобы найти ещё и суффикс до 16%, добавьте скорость атаки из «Базовых». У колчанов бонус к уровню умений снарядов равен +1. Для шанса дополнительного снаряда от 41% нужен iLvl 80.</p>
<p><strong>Щиты, баклеры и фокусы.</strong> В «Левой руке» выберите «Щиты» для общего поиска или уточните тип кнопками «Ростовые», «Гербовые» и «Тарджеты». Кнопка «Баклеры» открывает отдельный запрос. Итоговый шанс блока задаётся в характеристиках. Префикс увеличения блока и бонус к максимальному шансу блока выбираются отдельно в каталоге. У фокусов можно указать итоговый энергетический щит и рунический барьер.</p>
<p><strong>Цепкая кольчуга.</strong> Выберите её в списке источников в разделе «Особые базы» или введите название в поиск. Для поиска всех её вариантов добавьте «Может иметь свойства колец» из Implicit в группу AND. Чтобы добавить здоровье или другие обычные свойства, вернитесь к «Общим свойствам». Выбор источника меняет только список, все условия запроса сохраняются.</p>
<p>У экипировки iLvl показывает уровень предмета для верхнего доступного тира. Поле «Уровень предмета до» в дополнительных фильтрах ограничивает доступные тиры. Средний урон указан отдельно для каждого тира. Например, урон от 1 до 30 даёт 15,5.</p>
<p>Для редких колец и амулетов расчёт учитывает лимиты выбранной базы, для магических принимает по одному префиксу и суффиксу. При поиске по всем базам берётся лучший результат. Свойства Genesis Tree и Bloodmark отмечены в списке. Допускается по одному свойству Bloodmark, Desecrated и Corrupted. Условия их получения и усиление катализаторами в расчёт не входят.</p>
<p><strong>Расчёт для самоцветов</strong> допускает до двух префиксов и двух суффиксов (по одному для магических), одно зачарование Corrupted и один аффикс Desecrated, в том числе парный. Цветные точки отражают доступность, не вероятность. При выборе всех баз расчёт берёт лучший из трёх вариантов. Trade получает категорию Jewel без ограничения разновидности.</p>
<p>Оценка не учитывает необычные результаты крафта, изменение силы свойств, взаимодействия радиуса и дополнительные аффиксы. При прямом поиске предупреждения не мешают открыть Trade. Если выбран Time-Lost, «Малые» и «Значимые» относятся к пассивным умениям в радиусе.</p>
<p>Настройки остаются в браузере. Вход нужен только на официальном сайте. Импорт поддерживает длинные ссылки с совместимыми группами и ценой до указанной суммы. Сортировка не импортируется.</p>
<p>Данные <a href="https://repoe-fork.github.io/pob-data/poe2/" target="_blank" rel="noopener">Path of Building 2</a> и <a href="https://poe2db.tw/us/Prosperos_Coin" target="_blank" rel="noopener">PoE2DB</a>, патч ${esc(db.patch)}, снимок от ${esc(db.date.split('-').reverse().join('.'))}. Справочник встроен в файл. Монеты, полученные до патча 1.0.1, могут иметь прежние значения. После обновления игры значения могут измениться.</p><p>Игровые данные © Grinding Gear Games. Независимый проект, не связан с Grinding Gear Games и не одобрен компанией.</p>`,
    );
  $('mobile').onclick = () => document.querySelector('aside').scrollIntoView({ behavior: 'smooth' });
  new IntersectionObserver((es) =>
    $('mobile').classList.toggle('show', !es[0].isIntersecting && es[0].boundingClientRect.top > 0),
  ).observe(document.querySelector('aside'));
  bindGroupDrag();
  resetView();
  full();
}
