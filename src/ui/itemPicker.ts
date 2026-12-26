import type { Catalog, Category } from '../catalog/model';
import { icon } from '../gems';
import { $, esc } from './dom';

const groups = {
  gear: { title: 'Экипировка', icon: 'ar' },
  tree: { title: 'Дерево пассивок', icon: 'tree' },
  atlas: { title: 'Атлас', icon: 'atlas' },
  weapons: { title: 'Оружие', icon: 'dps' },
};

function groupOf(c: Category) {
  if (c.tradeCategory.startsWith('map.')) return 'atlas';
  if (c.tradeCategory === 'jewel' || c.tradeCategory === 'coin') return 'tree';
  if (c.equipment === 'damage' || c.weaponHands || c.offHand || c.tradeCategory.startsWith('weapon.'))
    return 'weapons';
  return 'gear';
}

const itemIcon = (c: Category) => icon(c.icon ?? groups[groupOf(c)].icon);
const hands = { 1: 'Одноручное', 2: 'Двуручное', offHand: 'Левая рука' };
const subgroup = (c: Category) => (c.offHand ? hands.offHand : c.weaponHands ? hands[c.weaponHands] : '');
const synonyms: Record<string, string> = {
  rings: 'кольцо',
  gloves: 'перчатка',
  boots: 'ботинки',
  body: 'нательная броня доспехи нагрудник body armour body armor',
  coins: 'монета просперо prospero',
  jewels: 'gem',
  crossbows: 'арбалет арбалеты crossbow',
  oneHandSwords: 'одноручный меч one hand sword 1h sword',
  twoHandSwords: 'двуручный меч two hand sword 2h sword',
  oneHandMaces: 'одноручная булава молот one hand mace 1h mace',
  twoHandMaces: 'двуручная булава молот two hand mace 2h mace',
  quarterstaves: 'боевой посох quarterstaff',
  staves: 'посох для чар staff',
  spears: 'копье',
  traps: 'ловушка',
  shields: 'щит ростовой ростовые гербовый гербовые тарджет круглый tower shield crest shield targe',
  bucklers: 'баклер buckler',
  foci: 'фокус focus focuses',
  waystones: 'путевой камень карты карта мапы мапа maps waystone atlas',
  tablets: 'табличка плитка плитки предтечи precursor tablet atlas',
};
const normalize = (s: string) => s.toLowerCase().replaceAll('ё', 'е').trim();
const shortTitle = (c: Category) =>
  c.title.replace(/^(Одноручные|Двуручные) (.)/, (_, __, letter) => letter.toUpperCase());

function itemSet(items: Category[], label = '') {
  if (!items.length) return '';
  return `<div class="itemSet" data-hand="${items[0].offHand ? 'off' : (items[0].weaponHands ?? '')}">${label ? `<strong>${label}</strong>` : ''}
    ${items.map((c) => `<button id="${esc(c.id)}" aria-label="${esc(c.title)}">${itemIcon(c)}<span>${esc(shortTitle(c))}</span>${icon('check')}</button>`).join('')}
  </div>`;
}

function itemGroup(key: keyof typeof groups, items: Category[]) {
  if (!items.length) return '';
  const { title, icon: symbol } = groups[key];
  const sets =
    key === 'weapons'
      ? ['', ...Object.values(hands)]
          .map((label) =>
            itemSet(
              items.filter((c) => subgroup(c) === label),
              label,
            ),
          )
          .join('')
      : itemSet(items);
  return `<div class="itemGroup ${key}" role="group" aria-label="${title}">
    <h3>${icon(symbol)}${title}</h3>
    ${sets}
  </div>`;
}

// A family with its own picker entry uses the parent's pool and keeps its own draft.
export function pickerEntries(categories: Catalog[]) {
  return categories.flatMap(({ config }) => [
    { item: config, category: config.id, family: '' },
    ...Object.entries(config.tradeFamilies ?? {})
      .filter(([, f]) => f.shortcutIcon)
      .map(([family, f]) => ({
        item: {
          ...config,
          id: family,
          title: config.families[family],
          icon: f.shortcutIcon,
          tradeCategory: f.category,
        },
        category: config.id,
        family,
      })),
  ]);
}

export function itemPicker(configs: Category[], change: (id: string) => void) {
  const root = $('categories')!;
  const trigger = $('itemPicker') as HTMLButtonElement;
  const menu = $('itemMenu')!;
  const search = $('itemSearch') as HTMLInputElement;
  const list = $('itemGroups')!;
  const items = (key: keyof typeof groups) => configs.filter((c) => groupOf(c) === key);
  const gear = items('gear');
  const armour = (c: Category) => c.tradeCategory.startsWith('armour.');
  list.innerHTML =
    itemGroup('gear', [...gear.filter(armour), ...gear.filter((c) => !armour(c))]) +
    itemGroup('tree', items('tree')) +
    itemGroup('atlas', items('atlas')) +
    itemGroup('weapons', items('weapons'));

  const buttons = configs.map((c) => {
    const button = $(c.id) as HTMLButtonElement;
    const terms = [c.title, c.id, c.tradeCategory, groups[groupOf(c)].title, synonyms[c.id], subgroup(c)];
    if (c.weaponHands) terms.push(c.weaponHands + 'h');
    if (c.offHand) terms.push('offhand off-hand off hand вторая рука');
    button.onclick = () => {
      close();
      change(c.id);
    };
    return { button, text: normalize(terms.join(' ')) };
  });
  const visible = 'button:not([hidden])';
  function filter() {
    const value = normalize(search.value);
    const words = value.split(/\s+/);
    for (const { button, text } of buttons) button.hidden = !words.every((word) => text.includes(word));
    for (const section of list.querySelectorAll<HTMLElement>('.itemSet, .itemGroup')) {
      section.hidden = !!value && !section.querySelector(visible);
    }
    $('noItems')!.hidden = !!list.querySelector(visible);
  }
  function close(restoreFocus = true) {
    if (menu.hidden) return;
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }
  trigger.onclick = (event) => {
    if (!menu.hidden) return close();
    search.value = '';
    filter();
    menu.hidden = false;
    menu.scrollTop = 0;
    trigger.setAttribute('aria-expanded', 'true');
    // Keep the on-screen keyboard out of the way until a touch user taps search.
    if (!event.detail || window.matchMedia?.('(pointer:fine)').matches) search.focus({ preventScroll: true });
  };
  $('closeItems')!.onclick = () => close();
  search.oninput = filter;
  search.onkeydown = (event) => {
    if (event.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      if (normalize(search.value)) list.querySelector<HTMLButtonElement>(visible)?.click();
    }
  };
  root.addEventListener('keydown', (event) => {
    if (menu.hidden || event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const options = [search, ...list.querySelectorAll<HTMLButtonElement>(visible)];
      const index = Math.max(
        0,
        options.findIndex((el) => el === document.activeElement),
      );
      const step = event.key === 'ArrowDown' ? 1 : -1;
      options[(index + step + options.length) % options.length].focus();
    }
  });
  function dismiss(event: Event) {
    if (!menu.hidden && !root.contains(event.target as Node)) close(false);
  }
  document.addEventListener('click', dismiss);
  document.addEventListener('focusin', dismiss);

  return (selected: Category) => {
    const heading = groups[groupOf(selected)].title;
    const title = shortTitle(selected);
    trigger.classList.toggle('longTitle', title.length > 10);
    trigger.innerHTML = `${itemIcon(selected)}<span><small>${title === selected.title ? heading : subgroup(selected)}</small><b>${esc(title)}</b></span>${icon('down')}`;
    trigger.setAttribute('aria-label', `Выбрать предмет, ${heading}, ${selected.title}`);
    for (const { button } of buttons) button.setAttribute('aria-pressed', String(button.id === selected.id));
  };
}
