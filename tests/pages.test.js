import { it, expect } from 'vitest';
import { build } from 'vite';
import { readFileSync, existsSync } from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';
import v1 from './fixtures/v1.json';

const html = readFileSync('docs/index.html', 'utf8').replace(/\r\n/g, '\n');

it('ships the current self-contained Vite build on GitHub Pages', async () => {
  const output = await build({ logLevel: 'error', build: { write: false } });
  const index = [output]
    .flat()
    .flatMap((o) => o.output)
    .find((f) => f.fileName === 'index.html');
  expect(index.source === html, 'Run npm run build').toBe(true);
  expect(existsSync('docs/.nojekyll')).toBe(true);
  expect(html).toMatch(/<title>TradeCraft /);
  expect(html).not.toMatch(/\{\{VERSION\}\}|\{\{DATA\}\}|\/\*(STYLE|DB|JS)\*\//);
  expect(html).not.toMatch(/(?:src|href)=["'](?:\/|file:|[a-z]:\\)/i);
  expect(html.match(/<script>/g)).toHaveLength(1);
});

function openApp(seed = {}, source = html) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (e) => errors.push(e.detail?.message ?? e.message));
  const { window } = new JSDOM(source, {
    url: 'https://test.local/TradeCraft/',
    runScripts: 'dangerously',
    virtualConsole,
    beforeParse(w) {
      Object.assign(w, {
        structuredClone,
        Blob,
        Response,
        CompressionStream,
        DecompressionStream,
        TextDecoder,
      });
      w.IntersectionObserver = class {
        observe() {}
      };
      w.HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
      };
      w.HTMLDialogElement.prototype.close = function () {
        this.open = false;
      };
      for (const [key, value] of Object.entries(seed)) w.localStorage.setItem(key, JSON.stringify(value));
    },
  });
  const find = (selector) => window.document.querySelector(selector);
  const click = (selector) => find(selector).click();
  const input = (selector, value) => {
    const el = find(selector);
    el.value = value;
    el.dispatchEvent(new window.Event('input', { bubbles: true }));
  };
  const stored = (key) => JSON.parse(window.localStorage.getItem('tradecraft.v2.' + key));
  return { window, find, click, input, stored, errors };
}
it('chooses a type by group or search and leaves the active query alone on dismissal', () => {
  const { window, find, click, input, stored, errors } = openApp();
  const key = (key) =>
    window.document.activeElement.dispatchEvent(
      new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
  const visible = () => Array.from(find('#itemGroups').querySelectorAll('button:not([hidden])'), (b) => b.id);
  try {
    expect(find('#itemMenu').hidden).toBe(true);
    expect(find('#itemPicker b').textContent).toBe('Монеты');
    input('#search', 'attack');
    input('#price', '8');
    const coin = stored('draft:coins');
    click('#itemPicker');
    expect(find('#itemPicker').getAttribute('aria-expanded')).toBe('true');
    expect(find('#itemMenu').hidden).toBe(false);
    expect(find('.tree #coins').getAttribute('aria-pressed')).toBe('true');
    expect(find('.tree #jewels')).toBeTruthy();
    expect(find('.gear').querySelectorAll('button')).toHaveLength(7);
    expect(find('.weapons #bows').textContent).toBe('Луки');
    expect(find('#bows').closest('.itemSet').querySelector('strong').textContent).toBe('Двуручное');
    input('#itemSearch', 'нет совпадений');
    expect(find('#noItems').hidden).toBe(false);
    key('Enter');
    expect(find('#itemMenu').hidden).toBe(false);
    key('Escape');
    expect(window.document.activeElement).toBe(find('#itemPicker'));
    expect(find('#search').value).toBe('attack');
    expect(stored('draft:coins')).toEqual(coin);
    click('#itemPicker');
    expect(find('#itemSearch').value).toBe('');
    expect(visible()).toHaveLength(29);
    input('#itemSearch', 'Атлас');
    expect(visible()).toEqual(['waystones', 'tablets']);
    input('#itemSearch', 'карты');
    expect(visible()).toEqual(['waystones']);
    input('#itemSearch', 'плитка');
    expect(visible()).toEqual(['tablets']);
    input('#itemSearch', 'bow');
    expect(visible()).toEqual(['bows', 'crossbows']);
    input('#itemSearch', 'арбалет');
    expect(visible()).toEqual(['crossbows']);
    input('#itemSearch', 'меч');
    expect(visible()).toEqual(['oneHandSwords', 'twoHandSwords']);
    input('#itemSearch', 'меч 2h');
    expect(visible()).toEqual(['twoHandSwords']);
    input('#itemSearch', 'Оружие');
    expect(visible()).toHaveLength(18);
    expect(visible()).toContain('quivers');
    for (const term of ['колчан', 'quiver']) {
      input('#itemSearch', term);
      expect(visible()).toEqual(['quivers']);
    }
    for (const term of ['Левая рука', 'offhand']) {
      input('#itemSearch', term);
      expect(visible()).toEqual(['quivers', 'shields', 'bucklers', 'foci']);
    }
    for (const [term, id] of [
      ['тарджет', 'shields'],
      ['crest shield', 'shields'],
      ['баклер', 'bucklers'],
      ['focus', 'foci'],
    ]) {
      input('#itemSearch', term);
      expect(visible()).toEqual([id]);
    }
    input('#itemSearch', 'Кольцо');
    expect(visible()).toEqual(['rings']);
    expect(find('.tree').hidden).toBe(true);
    expect(key('Enter')).toBe(false);
    expect(find('#itemPicker').getAttribute('aria-expanded')).toBe('false');
    expect(find('#itemPicker small').textContent).toBe('Экипировка');
    expect(find('#itemPicker b').textContent).toBe('Кольца');
    expect(stored('lastCategory')).toBe('rings');
    click('#itemPicker');
    input('#itemSearch', ' COIN ');
    expect(visible()).toEqual(['coins']);
    key('ArrowDown');
    expect(window.document.activeElement).toBe(find('#coins'));
    click('#coins');
    expect(find('#itemPicker small').textContent).toBe('Дерево пассивок');
    expect(find('#price').value).toBe('8');
    click('#itemPicker');
    click('#league');
    expect(find('#itemMenu').hidden).toBe(true);
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});

it('groups ring sources together, applies tier limits, and keeps drafts and imports independent', async () => {
  const { window, find, input, click, stored, errors } = openApp();
  const change = (selector, value) => {
    const el = find(selector);
    el.value = value;
    el.dispatchEvent(new window.Event('change', { bubbles: true }));
  };
  const base = '#bases select';
  const life = '[data-add="explicit.stat_3299347043"]';
  const selected = () => stored('draft:rings');
  try {
    const coin = stored('draft:coins');
    click('#rings');
    expect(find(base).options).toHaveLength(25);
    expect(find('#any').hidden).toBe(true);
    for (const lang of ['en', 'ru']) {
      click('[data-lang="' + lang + '"]');
      change('#modSource', 'all');
      expect(window.document.querySelectorAll('[data-section][open]')).toHaveLength(9);
      expect(
        Array.from(find('#catalog').children, (row) =>
          Array.from(row.children, (panel) => panel.dataset.section),
        ),
      ).toEqual([
        ['base-P', 'base-S'],
        ['D-P', 'D-S'],
        ['Bloodmark-S'],
        ['Genesis Tree-P', 'Genesis Tree-S'],
        ['I-I', 'E-E'],
      ]);
      expect(find('[data-section="base-P"] .nmods').textContent).toBe('13');
      expect(find('[data-section="base-S"] .nmods').textContent).toBe('19');
      expect(find('[data-section="D-P"] .nmods').textContent).toBe('7');
      expect(find('[data-section="D-S"] .nmods').textContent).toBe('15');
      expect(find('[data-section="Bloodmark-P"]')).toBeNull();
      expect(find('[data-section="Bloodmark-S"] .nmods').textContent).toBe('5');
      for (const [tab, count] of [
        ['base', 32],
        ['Bloodmark', 5],
        ['Genesis Tree', 15],
        ['D', 22],
        ['E', 12],
        ['I', 22],
        ['all', 108],
      ]) {
        change('#modSource', tab);
        expect(window.document.querySelectorAll('[data-add]')).toHaveLength(count);
        expect(find('#catalog').classList.contains('single')).toBe(['Bloodmark', 'E', 'I'].includes(tab));
        expect(find('#catalog').textContent).not.toContain('undefined');
      }
    }
    change(base, 'penumbra');
    expect(find('.slotLimits').textContent).toBe('P5S1');
    change(base, 'two-stone');
    input('#search', 'максимум здоровья');
    expect(find(life).textContent).toContain('10–139');
    find(life).closest('.modrow').querySelector('summary').click();
    click(life);
    input('[data-field="lo"]', '100');
    input('[data-property="itemLevel"][data-bound="max"]', '50');
    expect(find(life).textContent).toContain('10–119');
    expect(find('details.tiers[open] .excluded').textContent).toContain('iLvl 54');
    input('#search', '');
    change('#modSource', 'I');
    expect(window.document.querySelectorAll('[data-add]')).toHaveLength(3);
    click('[data-add="implicit.stat_2915988346"]');
    change(base, 'ruby');
    click('#no');
    expect(find(base).value).toBe('two-stone');
    expect(selected().groups[0].rows).toHaveLength(2);
    await find('#copy').onclick();
    const url = find('#url').value;
    click('#close');
    change(base, 'ruby');
    click('#yes');
    expect(selected().groups[0].rows).toHaveLength(1);
    click('#coins');
    expect(stored('draft:coins')).toEqual(coin);
    click('#import');
    find('#field').value = url;
    await find('#form').onsubmit({ preventDefault() {} });
    expect(selected().properties.itemLevel.max).toBe(50);
    expect(selected().base).toBe('two-stone');
    expect(selected().groups[0].rows).toHaveLength(2);
    click('#jewels');
    expect(find('#any').hidden).toBe(false);
    click('#rings');
    expect(find(base).value).toBe('two-stone');
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});
it('filters granted skills by amulet base and restores their levels from a Trade link', async () => {
  const { window, find, input, click, stored, errors } = openApp();
  const change = (selector, value) => {
    const el = find(selector);
    el.value = value;
    el.dispatchEvent(new window.Event('change', { bubbles: true }));
  };
  const skill = '[data-add="skill.herald_of_ice"]';
  try {
    click('#amulets');
    expect(find('#bases select').options).toHaveLength(24);
    expect(find('[data-section="skills-I"] .nmods').textContent).toBe('58');
    expect(find('[data-section="I-I"] .nmods').textContent).toBe('14');
    expect(find('[data-section="E-E"] .nmods').textContent).toBe('12');
    expect(find('[data-section="Bloodmark-S"] .nmods').textContent).toBe('9');
    expect(find('[data-section="base-P"]').parentElement).toBe(find('[data-section="base-S"]').parentElement);
    change('#bases select', 'lament');
    expect(find('.slotLimits').textContent).toBe('P2S3');
    expect(find('.baseSummary').textContent).toContain('42');
    change('#modSource', 'skills');
    expect(window.document.querySelectorAll('[data-add]')).toHaveLength(42);
    expect(find('[data-add="skill.archmage"]')).toBeNull();
    expect(find('details.tiers')).toBeNull();
    click('[data-lang="ru"]');
    input('#search', 'Herald of Ice');
    expect(find(skill).textContent).toContain('Вестник льда');
    expect(find(skill).textContent).toContain('1–20');
    click(skill);
    input('[data-field="lo"]', '17');
    await find('#copy').onclick();
    const url = find('#url').value;
    click('#close');
    click('#rings');
    expect(find(skill)).toBeNull();
    click('#import');
    find('#field').value = url;
    await find('#form').onsubmit({ preventDefault() {} });
    expect(find('#amulets').getAttribute('aria-pressed')).toBe('true');
    expect(find('#itemPicker b').textContent).toBe('Амулеты');
    expect(find('#bases select').value).toBe('lament');
    expect(stored('draft:amulets').groups[0].rows[0]).toMatchObject({ id: 'skill.herald_of_ice', lo: 17 });
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});
it('shows belt bonuses and charm slots together and remembers the chosen Legacy', () => {
  const { window, find, input, click, stored, errors } = openApp();
  const base = (value) => {
    const select = find('#bases select');
    select.value = value;
    select.dispatchEvent(new window.Event('change', { bubbles: true }));
  };
  const slots = '[data-add="implicit.stat_1416292992"]';
  const legacy = '[data-add="explicit.stat_264262054|8"]';
  try {
    click('#belts');
    click('[data-lang="ru"]');
    expect(find('#bases select').options).toHaveLength(16);
    expect(find('[data-property="quality"]')).toBeNull();
    expect(find('[data-section="Genesis Tree-P"] .nmods').textContent).toBe('7');
    expect(find('[data-section="Bloodmark-S"] .nmods').textContent).toBe('21');
    expect(find('[data-section="I-I"] .nmods').textContent).toBe('16');
    expect(find(slots).textContent).not.toContain('Двойной ремень');
    base('plate');
    expect(find('.baseSummary').textContent).toContain('140–180');
    expect(find('.baseSummary').textContent).toContain('1–2');
    expect(find('[data-section="I-I"] .nmods').textContent).toBe('2');
    expect(find(slots).closest('.modrow').querySelector('.tierLevel').textContent).toBe('30');
    input('[data-property="itemLevel"][data-bound="max"]', '29');
    expect(find(slots).textContent).not.toContain('1–2');
    expect(find('.baseSummary').textContent).not.toContain('1–2');
    input('[data-property="itemLevel"][data-bound="max"]', '');
    base('forking');
    expect(find(slots).closest('.modrow').querySelector('details')).toBeNull();
    expect(find('[data-section="I-I"] .tierAverage').textContent).toContain('10,5–15,5');
    click(slots);
    input('#search', 'Legacy of Quicksilver');
    expect(find(legacy).textContent).toContain('Наследие ртути');
    click(legacy);
    click('#amulets');
    expect(find(slots)).toBeNull();
    click('#belts');
    expect(find('#bases select').value).toBe('forking');
    expect(stored('draft:belts').groups[0].rows.map((r) => r.id)).toEqual([
      'implicit.stat_1416292992',
      'explicit.stat_264262054|8',
    ]);
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});
it('filters gloves with independent attribute buttons and keeps partial requirements on import', async () => {
  const { window, find, input, click, stored, errors } = openApp();
  const button = (k, rule) => `[data-attribute="${k}"][data-rule="${rule}"]`;
  const choose = (k, rule) => click(button(k, rule));
  const active = (k) => find(`[data-attribute="${k}"][aria-pressed="true"]`).dataset.rule;
  try {
    click('#gloves');
    click('[data-lang="ru"]');
    expect(find('#bases select')).toBeNull();
    expect(window.document.querySelectorAll('#bases [data-attribute]')).toHaveLength(9);
    expect(['str', 'dex', 'int'].map(active)).toEqual(['any', 'any', 'any']);
    expect(find('.requirementMatch').textContent).toContain('162 базы');
    expect(find('[data-section="base-P"] .nmods').textContent).toBe('34');
    expect(find('[data-add="explicit.stat_3523867985"]')).toBeNull();
    expect(find('[data-section="D-S"] .nmods').textContent).toBe('13');
    expect(find('[data-section="Bloodmark-S"] .nmods').textContent).toBe('4');
    expect(find('[data-section="E-E"] .nmods').textContent).toBe('14');
    expect(find('[data-section="I-I"]')).toBeNull();
    choose('str', 'required');
    choose('dex', 'excluded');
    choose('int', 'excluded');
    expect(find('.baseSummary').textContent).toContain('Броня 38–187');
    expect(find('[data-add="explicit.stat_4015621042"]')).toBeNull();
    expect(find('[data-add="explicit.stat_3299347043"] .tierHint').textContent).toBe('Броня');
    click('[data-add="explicit.stat_3484657501"]');
    expect(find('#selection .dragname').title).toContain('16–190');
    choose('dex', 'required');
    choose('str', 'excluded');
    expect(find('#dialog').open).toBe(true);
    expect(active('str')).toBe('required');
    click('#no');
    expect(find('#selection .dragname')).toBeTruthy();
    choose('dex', 'excluded');
    choose('int', 'required');
    expect(find('#selection .dragname').title).toContain('9–85');
    click('[data-add="explicit.stat_3484657501"]');
    expect(find('.baseSummary').textContent).toContain('Рунический барьер 0–134');
    expect(find('[data-add="explicit.stat_3321629045"]')).toBeTruthy();
    choose('dex', 'any');
    choose('str', 'excluded');
    expect(find('.requirementMatch').textContent).toContain('52 базы');
    expect(find('.requirementMatch strong').textContent).toBe('INT или INT/DEX');
    expect(find('[data-add="explicit.stat_3321629045"]')).toBeNull();
    expect(find('[data-add="explicit.stat_1999113824"]')).toBeTruthy();
    expect(find('[data-add="explicit.stat_4015621042"]')).toBeTruthy();
    expect(window.document.activeElement).toBe(find(button('str', 'excluded')));
    input('[data-property="ward"][data-bound="min"]', '100');
    input('[data-property="energyShield"][data-bound="max"]', '60');
    click('[data-add="explicit.stat_681332047"]');
    await find('#copy').onclick();
    const url = find('#url').value;
    click('#close');
    click('#belts');
    expect(find('[data-property="ward"]')).toBeNull();
    click('#import');
    find('#field').value = url;
    await find('#form').onsubmit({ preventDefault() {} });
    expect(find('#gloves').getAttribute('aria-pressed')).toBe('true');
    expect(['str', 'dex', 'int'].map(active)).toEqual(['excluded', 'any', 'required']);
    expect(stored('draft:gloves').requirements).toEqual({ str: 'excluded', int: 'required' });
    expect(stored('draft:gloves').properties).toEqual({ ward: { min: 100 }, energyShield: { max: 60 } });
    click('[data-clear-rules]');
    expect(stored('draft:gloves').requirements).toBeUndefined();
    expect(find('#selection .dragname')).toBeTruthy();
    expect(find('[data-property="ward"][data-bound="min"]').value).toBe('100');
    for (const k of ['str', 'dex', 'int']) choose(k, 'excluded');
    click('#reset');
    expect(['str', 'dex', 'int'].map(active)).toEqual(['excluded', 'excluded', 'excluded']);
    expect(find('.requirementMatch').textContent).toContain('6 баз');
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});
it('finds glove affixes by rune, level or skill without a separate socket condition', () => {
  const { window, find, input, click, stored, errors } = openApp();
  const suffix = '[data-add="explicit.stat_1202301673"]';
  const draft = () => stored('draft:gloves');
  try {
    click('#gloves');
    click('[data-lang="ru"]');
    expect(find('[data-add^="rune."]')).toBeNull();
    expect(find('#modSource option[value="marksman"]').textContent).toBe('Руна · Охота Колра · 12');
    expect(find('#modSource option[value="decay"]').textContent).toBe('Руна · Мрачность Катлы · 14');
    input('#search', '+2 к уровню умений снарядов');
    expect(find('#catalog').querySelectorAll('[data-add]')).toHaveLength(1);
    expect(find(suffix).closest('[data-section]').dataset.section).toBe('marksman-S');
    expect(find(suffix).textContent).toContain('+1–2 к уровню всех умений снарядов');
    click('[data-section="marksman-S"] .tierMetrics');
    const body = find('[data-section="marksman-S"] .tierBody').textContent;
    expect(body).toContain('iLvl 65+2');
    expect(body).toContain('iLvl 45+1');
    click(suffix);
    input('#selection [data-field="lo"]', '2');
    expect(draft().groups[0].rows).toHaveLength(1);
    input('#search', 'Kolr');
    expect(find('[data-section="marksman-P"]')).toBeTruthy();
    expect(find('[data-section="decay-S"]')).toBeNull();
    expect(draft().groups[0].rows).toMatchObject([{ id: 'explicit.stat_1202301673', lo: '2' }]);
    expect(find('#open').disabled).toBe(false);
    input('#search', 'Катлы');
    expect(find('[data-section="decay-P"]')).toBeTruthy();
    expect(find('[data-section="decay-S"]')).toBeTruthy();
    expect(find('[data-add^="rune."]')).toBeNull();
    expect(find(suffix)).toBeNull();
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});

it('shows compact boot affixes, searches movement tiers and keeps a separate boot draft', () => {
  const { window, find, input, click, stored, errors } = openApp();
  const required = (key) => `[data-attribute="${key}"][data-rule="required"]`;
  const speed = '[data-add="explicit.stat_2250533757"]';
  const corrupted = '[data-add="enchant.stat_2250533757"]';
  try {
    click('#boots');
    click('[data-lang="ru"]');
    expect(find('#bases select')).toBeNull();
    expect(find('#bases').querySelectorAll('[data-rule="any"][aria-pressed="true"]')).toHaveLength(3);
    expect(find('.requirementMatch').textContent).toContain('160 баз');
    expect(find('#modSource option[value="chronomancy"]').textContent).toBe('Руна · Сидерий Утреда · 8');
    expect(find('[data-section="chronomancy-P"]').parentNode).toBe(
      find('[data-section="chronomancy-S"]').parentNode,
    );
    expect(find('[data-section="D-S"] .nmods').textContent).toBe('15');
    expect(find('[data-section="Bloodmark-S"] .nmods').textContent).toBe('3');
    expect(find(corrupted).textContent).toContain('3–5% / 10–15%');
    input('#rarity', 'magic');
    expect(find(corrupted).textContent).toContain('3–5%');
    expect(find(corrupted).closest('.modrow').querySelector('details')).toBeNull();
    input('#search', '12% скорости передвижения');
    expect(find(corrupted)).toBeNull();
    input('#rarity', 'rare');
    expect(find(corrupted)).toBeTruthy();
    input('#search', '');
    click(required('dex'));
    click(required('int'));
    expect(find(required('str')).disabled).toBe(true);
    expect(find('.requirementMatch').textContent).toContain('24 базы');
    input('#search', '35% скорости передвижения');
    expect(find('#catalog').querySelectorAll('[data-add]')).toHaveLength(1);
    expect(find(speed).closest('.modrow').querySelectorAll('.tierLine')).toHaveLength(6);
    input('[data-property="itemLevel"][data-bound="max"]', '81');
    expect(find(speed)).toBeNull();
    input('[data-property="itemLevel"][data-bound="max"]', '');
    input('#search', 'Утреда');
    expect(find('#catalog').querySelectorAll('[data-add]')).toHaveLength(8);
    expect(find('[data-add^="rune."]')).toBeNull();
    expect(find(speed).textContent).toContain('24–32%');
    click(speed);
    input('#selection [data-field="lo"]', '30');
    input('[data-property="evasion"][data-bound="min"]', '180');
    click('#gloves');
    expect(find('#amount').textContent).toBe('0');
    click('#boots');
    expect(find('#open').disabled).toBe(false);
    expect(find('#selection [data-field="lo"]').value).toBe('30');
    expect(stored('draft:boots').properties.evasion.min).toBe('180');
    expect(stored('draft:boots').groups[0].rows).toHaveLength(1);
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});

it('shows helmet tiers, filters by rune and keeps the helmet draft separate from boots', () => {
  const { window, find, input, click, stored, errors } = openApp();
  const rage = '[data-add="explicit.stat_1181501418"]';
  const minions = '[data-add="explicit.stat_2162097452"]';
  const enchant = '[data-add="enchant.stat_2162097452"]';
  try {
    click('#helmets');
    click('[data-lang="ru"]');
    expect(find('#bases select')).toBeNull();
    expect(find('#bases').querySelectorAll('[data-rule="any"][aria-pressed="true"]')).toHaveLength(3);
    expect(find('.requirementMatch').textContent).toContain('162 базы');
    expect(find('#modSource option[value="berserking"]').textContent).toBe('Руна · Резня Вораны · 14');
    expect(find('[data-section="berserking-P"]').parentNode).toBe(
      find('[data-section="berserking-S"]').parentNode,
    );
    expect(find('[data-section="D-S"] .nmods').textContent).toBe('17');
    expect(find('[data-section="Bloodmark-S"] .nmods').textContent).toBe('3');
    expect(find('[data-section="E-E"] .nmods').textContent).toBe('14');
    expect(find('[data-add="enchant.stat_3981240776"]').textContent).toContain('+20–30 / +40–50');
    input('#search', '+2 к уровню умений приспешников');
    expect(find(minions).textContent).toContain('+1–2');
    expect(find(enchant).textContent).toContain('+1 / +2');
    input('#rarity', 'magic');
    expect(find(enchant)).toBeNull();
    expect(find(minions)).toBeTruthy();
    input('#rarity', 'rare');
    input('#search', 'Резня Вораны');
    expect(find('#catalog').querySelectorAll('[data-add]')).toHaveLength(14);
    expect(find('[data-add^="rune."]')).toBeNull();
    const delay = find('[data-add="explicit.stat_3987691524"]');
    expect(delay.textContent).toContain('1 / 3–5 сек.');
    expect(delay.closest('.modrow').querySelector('.tierBody').textContent).toContain('только наличие');
    input('#search', '+12 к максимуму свирепости');
    expect(find('#catalog').querySelectorAll('[data-add]')).toHaveLength(1);
    input('[data-property="itemLevel"][data-bound="max"]', '74');
    expect(find(rage)).toBeNull();
    input('[data-property="itemLevel"][data-bound="max"]', '75');
    click(rage);
    input('#selection [data-field="lo"]', '12');
    click('#boots');
    expect(find('#amount').textContent).toBe('0');
    click('#helmets');
    expect(find('#open').disabled).toBe(false);
    expect(stored('draft:helmets').groups[0].rows).toMatchObject([
      { id: 'explicit.stat_1181501418', lo: '12' },
    ]);
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});

it('filters chest armour by requirements, Soul, named implicits and Grasping Mail', () => {
  const { window, find, input, click, stored, errors } = openApp();
  const spirit = '[data-add="implicit.stat_3981240776"]';
  const spells = '[data-add="explicit.stat_124131830"]';
  const damage = '[data-add="enchant.stat_2154246560"]';
  try {
    click('#body');
    click('[data-lang="ru"]');
    expect(find('#bases select')).toBeNull();
    expect(find('#bases').querySelectorAll('[data-rule="any"][aria-pressed="true"]')).toHaveLength(3);
    expect(find('.requirementMatch').textContent).toContain('218 баз');
    expect(find('#modSource option[value="soul"]').textContent).toBe('Руна · Присмотр Медведя · 34');
    expect(find('[data-section="soul-P"]').parentNode).toBe(find('[data-section="soul-S"]').parentNode);
    expect(find('[data-section="grasping-P"]')).toBeNull();
    expect(find('[data-section="I-I"] .nmods').textContent).toBe('44');
    expect(find('#modSource option[value="all"]').textContent).toBe('Общие свойства · 174');
    expect(find('#modSource optgroup option[value="grasping"]').textContent).toBe('Цепкая кольчуга · 71');
    expect(find('[data-add^="rune."]')).toBeNull();
    input('#search', 'Присмотр Медведя');
    expect(find('#catalog').querySelectorAll('[data-add]')).toHaveLength(34);
    input('[data-property="itemLevel"][data-bound="max"]', '64');
    expect(find('#catalog [data-add]')).toBeNull();
    input('[data-property="itemLevel"][data-bound="max"]', '');
    input('#search', '+61 к духу');
    expect(find('[data-add="explicit.stat_3981240776"]').textContent).toContain('+30–61');
    input('#search', 'Цепкая кольчуга');
    expect(find('#modSource').value).toBe('grasping');
    expect(find('[data-section="grasping-P"]').parentNode).toBe(
      find('[data-section="grasping-S"]').parentNode,
    );
    expect(find(spells)).toBeTruthy();
    expect(find(damage)).toBeTruthy();
    input('#rarity', 'magic');
    expect(find(damage)).toBeNull();
    input('#rarity', 'rare');
    click('[data-attribute="dex"][data-rule="excluded"]');
    click('[data-attribute="int"][data-rule="excluded"]');
    expect(find(spells)).toBeNull();
    click('[data-clear-rules]');
    input('#search', 'Наряд призывателя');
    expect(find(spirit).textContent).toContain('Наряд призывателя');
    click(spirit);
    input('#selection [data-field="lo"]', '25');
    input('[data-property="armour"][data-bound="min"]', '500');
    click('#helmets');
    expect(find('#amount').textContent).toBe('0');
    click('#body');
    expect(find('#open').disabled).toBe(false);
    expect(stored('draft:body').groups[0].rows).toMatchObject([{ id: 'implicit.stat_3981240776', lo: '25' }]);
    expect(find('[data-property="armour"][data-bound="min"]').value).toBe('500');
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});

it('isolates special base rows across sources without changing the chest search', async () => {
  const { window, find, input, click, stored, errors } = openApp();
  const source = (key) => {
    const menu = find('#modSource');
    menu.value = key;
    menu.dispatchEvent(new window.Event('change', { bubbles: true }));
  };
  const ids = () => [...find('#catalog').querySelectorAll('[data-add]')].map((b) => b.dataset.add);
  const life = '[data-add="explicit.stat_3299347043"]';
  const ringMods = '[data-add="implicit.stat_129891052"]';
  const spells = '[data-add="explicit.stat_124131830"]';
  try {
    click('#body');
    const general = ids();
    expect(general).toHaveLength(174);
    expect(find(spells)).toBeNull();
    expect(find(ringMods)).toBeNull();
    click(life);
    input('#selection [data-field="lo"]', '120');
    const before = stored('draft:body');
    click('[data-show-source="grasping"]');
    expect(find('#modSource').value).toBe('grasping');
    expect(stored('draft:body')).toEqual(before);
    const extra = ids();
    expect(extra).toHaveLength(71);
    expect(extra.filter((id) => general.includes(id))).toEqual(['explicit.stat_1050105434']);
    expect(find(life)).toBeNull();
    expect(find('[data-section="I-I"] .nmods').textContent).toBe('2');
    expect(find('[data-section="Bloodmark-S"] .nmods').textContent).toBe('5');
    expect(find('[data-section="E-E"] .nmods').textContent).toBe('11');
    click(ringMods);
    click(spells);
    const chosen = stored('draft:body');
    expect(chosen.groups[0].rows).toMatchObject([
      { id: 'explicit.stat_3299347043', lo: '120' },
      { id: 'implicit.stat_129891052' },
      { id: 'explicit.stat_124131830' },
    ]);
    for (const key of ['D', 'Bloodmark', 'I', 'E', 'all']) {
      source(key);
      expect(ids().length).toBeGreaterThan(0);
      expect(ids().every((id) => general.includes(id))).toBe(true);
    }
    expect(stored('draft:body')).toEqual(chosen);
    expect(find('#open').disabled).toBe(false);
    expect(find('#selection').textContent).toContain('Цепкая кольчуга');
    await find('#copy').onclick();
    const url = find('#url').value;
    click('#close');
    click('#helmets');
    click('#import');
    find('#field').value = url;
    await find('#form').onsubmit({ preventDefault() {} });
    expect(find('#modSource').value).toBe('grasping');
    expect(find(spells).getAttribute('aria-pressed')).toBe('true');
    source('all');
    expect(find(life).getAttribute('aria-pressed')).toBe('true');
    click('#reset');
    input('#search', 'Grasping Mail');
    expect(ids()).toHaveLength(71);
    input('#search', '');
    expect(ids()).toEqual(general);
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});

it('keeps an imported exact glove base until a requirement group is chosen', async () => {
  const { window, find, click, stored, errors } = openApp();
  try {
    click('#import');
    find('#field').value =
      'https://pathofexile2.com/trade/search/poe2/Standard?q=' +
      encodeURIComponent(JSON.stringify({ type: 'Runeforged Adherent Cuffs' }));
    await find('#form').onsubmit({ preventDefault() {} });
    expect(stored('draft:gloves').base).toBe('runeforged-adherent-cuffs');
    expect(find('.requirementMatch').textContent).toContain('Runeforged Adherent Cuffs');
    expect(find('.baseSummary').textContent).toContain('134');
    click('[data-attribute="str"][data-rule="excluded"]');
    click('[data-attribute="dex"][data-rule="required"]');
    expect(stored('draft:gloves').base).toBe('');
    expect(stored('draft:gloves').requirements).toEqual({
      str: 'excluded',
      dex: 'required',
      int: 'required',
    });
    expect(find('[data-add="explicit.stat_1999113824"]')).toBeTruthy();
    expect(find('[data-add="explicit.stat_3321629045"]')).toBeNull();
    click('#belts');
    click('#gloves');
    expect(find('[data-attribute="dex"][aria-pressed="true"]').dataset.rule).toBe('required');
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});
it('keeps fold state, exposes per-row tiers, and searches all ring sources at once', () => {
  const { window, find, click, input, stored, errors } = openApp();
  const life = '[data-add="explicit.stat_3299347043"]';
  const lifeRow = () => find(life).closest('.modrow');
  try {
    click('#rings');
    click('[data-fold-sources]');
    expect(find('[data-section][open]')).toBeNull();
    click('[data-section="base-P"] > summary');
    const tag = lifeRow().querySelector('.tierMain [data-tag="life"]');
    lifeRow().querySelector('.tiers summary').click();
    expect(lifeRow().querySelector('.tierCount').textContent).toBe('8');
    expect(lifeRow().querySelector('.tierLevel').textContent).toBe('54');
    expect(lifeRow().querySelector('.tierMain [data-tag="life"]')).toBe(tag);
    expect(lifeRow().querySelector('.tierBody [data-tag]')).toBeNull();
    expect(stored('draft:rings').groups[0].rows).toHaveLength(0);
    click(life);
    expect(stored('draft:rings').groups[0].rows).toHaveLength(1);
    expect(window.document.querySelectorAll('[data-section][open]')).toHaveLength(1);
    expect(find('details.tiers[open]')).toBeTruthy();
    input('[data-property="itemLevel"][data-bound="max"]', '50');
    expect(lifeRow().querySelector('.tierCount').textContent).toBe('7/8');
    expect(lifeRow().querySelector('.tierLevel').textContent).toBe('46');
    input('[data-property="itemLevel"][data-bound="max"]', '');
    input('#tag', 'attack');
    expect(find('#clearTag').hidden).toBe(false);
    expect(find(life)).toBeNull();
    click('#clearTag');
    expect(find('#clearTag').hidden).toBe(true);
    expect(find(life)).toBeTruthy();
    input('#search', 'chaos resistance');
    for (const k of ['base', 'D', 'I', 'E']) expect(find('[data-source="' + k + '"][open]')).toBeTruthy();
    input('#search', 'bloodmark');
    expect(window.document.querySelectorAll('[data-section]')).toHaveLength(1);
    click('[data-section="Bloodmark-S"] [data-add]');
    expect(stored('draft:rings').groups[0].rows).toHaveLength(2);
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});
it('keeps single tiers static and shows the damage range of each individual tier', () => {
  const { window, find, click, input, errors } = openApp();
  try {
    click('#rings');
    click('[data-lang="ru"]');
    expect(find('.tierHead span').textContent).toBe('Tier');
    const cold = () => find('[data-add="explicit.stat_4067062424"]').closest('.modrow');
    const iron = find('[data-add="implicit.stat_3032590688"]').closest('.modrow');
    expect(iron.querySelector('.tierCount').textContent).toBe('1');
    expect(iron.querySelector('.tiers, .tierCount .icon')).toBeNull();
    expect(iron.querySelector('.tierAverage').textContent).toBe('Средний урон 2,5');
    cold().querySelector('.tiers summary').click();
    expect(cold().querySelector('.tierMain .tierAverage, .tierNote')).toBeNull();
    const averages = cold().querySelectorAll('.tierLine .tierAverage');
    expect(averages).toHaveLength(9);
    expect(averages[0].textContent).toBe('Средний урон 26,5–30,5');
    expect(averages[8].textContent).toBe('Средний урон 1,5–2');
    input('[data-property="itemLevel"][data-bound="max"]', '1');
    expect(cold().querySelector('.tierCount').textContent).toBe('1/9');
    expect(cold().querySelectorAll('.tiers[open] .excluded .tierAverage')).toHaveLength(8);
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});

it('keeps coin variants, paired rolls and Trade warnings available in compact rows', () => {
  const { window, find, click, stored, errors } = openApp();
  const echo = '[data-add="explicit.stat_4015291326"]';
  const echoRow = () => find(echo).closest('.modrow');
  try {
    expect(window.document.querySelectorAll('.tierMain [data-add]')).toHaveLength(265);
    expect(find('.tierHead span').textContent).toBe('Tier');
    expect(find('[data-add="explicit.stat_266106022"]').disabled).toBe(true);
    expect(find('[data-add="explicit.stat_1292410993"] .tierWarning').textContent).toContain('1.0.1');
    expect(echoRow().querySelector('.tierHint').textContent).toBe('Now and Again');
    expect(echoRow().querySelector('.tierCount').textContent).toBe('2');
    echoRow().querySelector('.tiers summary').click();
    expect(stored('draft:coins').groups[0].rows).toHaveLength(0);
    const lines = echoRow().querySelectorAll('.tierLine');
    expect(lines).toHaveLength(2);
    expect(lines[0].textContent).toContain('12–15%');
    expect(lines[0].querySelector('small')).toBeNull();
    expect(lines[1].querySelector('small').textContent).toContain('Repeatable Spells');
    click('[data-tab="pair"]');
    expect(find('#catalog.single .modpanel.S')).toBeTruthy();
    expect(find('.modpanel.P')).toBeNull();
    expect(echoRow().querySelector('.tierCount').textContent).toBe('1');
    expect(echoRow().querySelector('.desc').textContent).toContain('8–10%');
    expect(echoRow().querySelector('.tiers, .tierCount .icon')).toBeNull();
    click(echo);
    click('[data-lang="ru"]');
    expect(echoRow().title).toContain('Повторяемые чары');
    click('[data-tab="picked"]');
    expect(find(echo).getAttribute('aria-pressed')).toBe('true');
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});

it('shows compact jewel tags, all paired effects, base colours and Time-Lost labels', () => {
  const { window, find, click, input, errors } = openApp();
  try {
    click('#jewels');
    click('#reset');
    click('#any');
    expect(find('.tierHead span').textContent).toBe('Tier');
    expect(find('.modrow .tiers')).toBeNull();
    expect(find('.tierMain .dots i')).toBeTruthy();
    click('[data-lang="ru"]');
    click('[data-tab="D"]');
    click('.modpanel.S > summary');
    const attack = '[data-add="desecrated.stat_2843214518"]';
    const attackRow = () => find(attack).closest('.modrow');
    attackRow().querySelector('.tiers summary').click();
    const effects = Array.from(attackRow().querySelectorAll('.tierLine small'), (node) => node.textContent);
    expect(effects).toHaveLength(3);
    expect(effects.join(' ')).toMatch(/Броня.*Максимум энергетического щита.*Уклонение/);
    click(attack);
    expect(find('.modpanel.S').open).toBe(false);
    expect(attackRow().querySelector('.tiers[open]')).toBeTruthy();
    attackRow().querySelector('.tierMain [data-tag="attack"]').click();
    expect(find('#tag').value).toBe('attack');
    click('#clearTag');
    click('#reset');
    click('[data-family="time-lost"]');
    const captions = Array.from(window.document.querySelectorAll('.tierHint'), (el) => el.textContent);
    expect(captions).toContain('Малые');
    expect(captions).toContain('Значимые');
    click('[data-tab="E"]');
    expect(find('#catalog.single .modpanel.E')).toBeTruthy();
    input('#search', 'missing-property');
    click('[data-clear]');
    expect(find('.modpanel.E .tierMain')).toBeTruthy();
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});

it('keeps final defence above affixes and clears only those ranges on gloves', () => {
  const { window, find, input, click, stored, errors } = openApp();
  const min = '#totalFields [data-property="evasion"][data-bound="min"]';
  const max = '#totalFields [data-property="evasion"][data-bound="max"]';
  try {
    click('#gloves');
    expect(find('#totals').hidden).toBe(false);
    expect(find('#totals').nextElementSibling).toBe(find('#modes'));
    expect(find('#totalFields').querySelectorAll('input')).toHaveLength(8);
    expect(find('#properties [data-property="evasion"]')).toBeNull();
    expect(find('#clearTotals').disabled).toBe(true);
    click('[data-add="explicit.stat_3299347043"]');
    input(min, '250');
    input(max, '190');
    expect(find(min).getAttribute('aria-invalid')).toBe('true');
    expect(find('#messages').textContent).toContain('Уклонение');
    expect(find('#open').disabled).toBe(true);
    input(max, '');
    input('[data-property="armour"][data-bound="max"]', '0');
    expect(find('#open').disabled).toBe(false);
    expect(find('#totalCount').textContent).toBe('2');
    expect(find('#amount').textContent).toBe('3');
    click('#toggleTotals');
    expect(find('#totalFields').hidden).toBe(true);
    expect(find('#totalSummary').textContent).toContain('Уклонение ≥ 250');
    expect(find('#totalSummary').textContent).toContain('Броня ≤ 0');
    click('#rings');
    expect(find('#totals').hidden).toBe(true);
    click('#gloves');
    expect(find(min).value).toBe('250');
    expect(find('#more').open).toBe(false);
    click('#more summary');
    input('#properties [data-property="quality"][data-bound="min"]', '20');
    click('#clearTotals');
    expect(find(min).value).toBe('');
    expect(find('#amount').textContent).toBe('1');
    expect(stored('draft:gloves').properties).toEqual({ quality: { min: '20' } });
    expect(find('#selection .dragname')).toBeTruthy();
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});

it('loads the combined glove example and restores the totals and the affix from one link', async () => {
  const { window, find, click, stored, errors } = openApp();
  try {
    click('#saved');
    const example = Array.from(window.document.querySelectorAll('[data-load]')).find((b) =>
      b.textContent.includes('Перчатки с уклонением'),
    );
    example.click();
    expect(find('#gloves').getAttribute('aria-pressed')).toBe('true');
    expect(find('#itemPicker b').textContent).toBe('Перчатки');
    expect(find('#amount').textContent).toBe('3');
    expect(find('#totalCount').textContent).toBe('2');
    expect(find('#open').disabled).toBe(false);
    await find('#copy').onclick();
    const url = find('#url').value;
    click('#close');
    click('#clearTotals');
    click('#import');
    find('#field').value = url;
    await find('#form').onsubmit({ preventDefault() {} });
    const draft = stored('draft:gloves');
    expect(draft.properties).toEqual({ evasion: { min: 180 }, energyShield: { min: 50 } });
    expect(draft.groups[0].rows).toMatchObject([{ id: 'explicit.stat_3299347043', lo: 100 }]);
    expect(draft.requirements).toBeUndefined();
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});

it('groups weapons by handedness and preserves separate drafts for the same weapon family', () => {
  const { window, find, input, click, errors } = openApp();
  try {
    click('#itemPicker');
    expect(find('#oneHandMaces').closest('.itemSet').querySelector('strong').textContent).toBe('Одноручное');
    expect(find('#twoHandMaces').closest('.itemSet').querySelector('strong').textContent).toBe('Двуручное');
    expect(find('#twoHandMaces').closest('.itemSet')).toBe(find('#bows').closest('.itemSet'));
    input('#itemSearch', 'двуруч');
    expect(find('#oneHandMaces').closest('.itemSet').hidden).toBe(true);
    expect(find('#quivers').closest('.itemSet').hidden).toBe(true);
    expect(find('#twoHandMaces').hidden).toBe(false);
    click('#twoHandMaces');
    expect(find('#itemPicker small').textContent).toBe('Двуручное');
    expect(find('#itemPicker b').textContent).toBe('Булавы');
    const dps = '[data-property="physicalDps"][data-bound="min"]';
    input(dps, '420');
    click('#oneHandMaces');
    expect(find('#itemPicker small').textContent).toBe('Одноручное');
    expect(find(dps).value).toBe('');
    click('#twoHandMaces');
    expect(find(dps).value).toBe('420');
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});

it('switches between attack weapons and casters, keeping base skills and relevant properties', () => {
  const { window, find, input, click, errors } = openApp();
  const base = (value) => {
    const select = find('#bases select');
    select.value = value;
    select.dispatchEvent(new window.Event('change', { bubbles: true }));
  };
  try {
    click('#quarterstaves');
    click('[data-lang="ru"]');
    base('smooth-quarterstaff');
    expect(find('.weaponStats').textContent).toContain('Крит 0%');
    expect(find('#totals').hidden).toBe(false);
    click('#wands');
    expect(find('#totals').hidden).toBe(true);
    base('frigid-wand');
    expect(find('.baseSummary').textContent).toContain('Осколок зимы');
    expect(find('[data-section="skills-I"] .nmods').textContent).toBe('1');
    expect(find('[data-add="explicit.stat_591105508"]')).toBeNull();
    expect(find('[data-add="explicit.stat_2254480358"]')).toBeTruthy();
    click('#sceptres');
    base('shrine-sceptre');
    expect(find('.baseSummary').textContent).toContain('Дух 100');
    expect(find('[data-section="skills-I"] .nmods').textContent).toBe('4');
    expect(find('[data-add="skill.impurity"]').textContent).toContain('Спасение от хаоса');
    click('#crossbows');
    input('#search', 'Тератновская пушка');
    expect(find('[data-add="explicit.stat_1980802737"] .tierHint').textContent).toBe('Тератновская пушка');
    input('#search', '');
    base('trarthan-cannon');
    expect(find('[data-add="explicit.stat_1967051901"]')).toBeNull();
    expect(find('.innate').textContent).toContain('боеприпасы');
    click('#wands');
    expect(find('#bases select').value).toBe('frigid-wand');
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});

it('shows bow bases, hybrid prefixes, damage tiers and independent equipment filters', async () => {
  const { window, find, input, click, stored, errors } = openApp();
  const base = (value) => {
    const list = find('#bases select');
    list.value = value;
    list.dispatchEvent(new window.Event('change', { bubbles: true }));
  };
  try {
    click('#itemPicker');
    click('.weapons #bows');
    expect(find('#itemPicker small').textContent).toBe('Оружие');
    expect(find('#bases').textContent).toContain('Shortbow');
    expect(find('#bases select').value).toBe('');
    expect(find('#totalFields').querySelectorAll('[data-property]')).toHaveLength(10);
    click('[data-lang="ru"]');
    base('fanatic-bow');
    expect(find('.weaponStats').textContent).toContain('Хаос 28–64');
    expect(find('.weaponStats').textContent).toContain('Крит 6,5%');
    expect(find('[data-section="I-I"]')).toBeNull();
    base('greatbow');
    expect(find('.innate').textContent).toContain('+20%');
    expect(find('.innate').textContent).toContain('50%');
    expect(find('[data-section="I-I"] .nmods').textContent).toBe('2');
    input('#search', 'Сила Трада');
    expect(find('#catalog').querySelectorAll('[data-add]')).toHaveLength(7);
    expect(find('[data-add^="rune."]')).toBeNull();
    input('#search', '+4 к уровню');
    expect(find('[data-add="explicit.stat_1202301673"]')).toBeTruthy();
    input('[data-property="itemLevel"][data-bound="max"]', '80');
    expect(find('#catalog [data-add]')).toBeNull();
    input('[data-property="itemLevel"][data-bound="max"]', '');
    input('#search', '');
    const flat = find('[data-add="explicit.stat_1940865751"]').closest('.modrow');
    expect(flat.querySelectorAll('.tierAverage')).toHaveLength(9);
    expect(flat.querySelector('.tierAverage').textContent).toContain('35–52,5');
    const phys = find('#catalog').querySelectorAll('[data-add="explicit.stat_1509134228"]');
    expect(phys).toHaveLength(2);
    expect(phys[1].querySelector('.tierHint').textContent).toBe('Меткость');
    phys[1].click();
    expect(find('[data-add="explicit.stat_1509134228"]').getAttribute('aria-pressed')).toBe('true');
    input('[data-property="dps"][data-bound="min"]', '500');
    input('[data-property="attackSpeed"][data-bound="min"]', '1,3');
    expect(stored('draft:bows').properties.dps.min).toBe('500');
    await find('#copy').onclick();
    const url = find('#url').value;
    click('#close');
    click('#jewels');
    expect(find('#properties').hidden).toBe(true);
    click('#bows');
    expect(find('[data-property="dps"][data-bound="min"]').value).toBe('500');
    expect(find('#bases select').value).toBe('greatbow');
    click('#clearTotals');
    click('#import');
    find('#field').value = url;
    await find('#form').onsubmit({ preventDefault() {} });
    expect(stored('draft:bows').properties).toEqual({ dps: { min: 500 }, attackSpeed: { min: 1.3 } });
    expect(stored('draft:bows').groups[0].rows).toMatchObject([{ id: 'explicit.stat_1509134228' }]);
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});
it('keeps quivers next to bows with independent drafts, tiers and sources', async () => {
  const { window, find, input, click, stored, errors } = openApp();
  try {
    click('#bows');
    input('[data-property="dps"][data-bound="min"]', '450');
    click('#itemPicker');
    expect(find('.weapons #quivers').closest('.itemSet').querySelector('strong').textContent).toBe(
      'Левая рука',
    );
    click('#quivers');
    expect(find('#itemPicker small').textContent).toBe('Оружие');
    expect(find('#totals').hidden).toBe(true);
    expect(find('#bases select').options).toHaveLength(12);
    expect(find('[data-section="I-I"] .nmods').textContent).toBe('11');
    expect(find('[data-section="D-P"] .nmods').textContent).toBe('3');
    expect(find('[data-section="D-S"] .nmods').textContent).toBe('5');
    expect(find('[data-section="E-E"] .nmods').textContent).toBe('9');
    expect(
      find('[data-add="explicit.stat_3032590688"]').closest('.modrow').querySelectorAll('.tierAverage'),
    ).toHaveLength(9);
    expect(
      find('[data-add="explicit.stat_1202301673"]').closest('.modrow').querySelector('details'),
    ).toBeNull();
    input('#search', 'Mystic Alloy');
    expect(find('#catalog').querySelectorAll('[data-add]')).toHaveLength(1);
    expect(find('[data-add="explicit.stat_1028592286"]')).toBeTruthy();
    input('#search', '');
    click('[data-lang="ru"]');
    const bases = find('#bases select');
    bases.value = 'primed-quiver';
    bases.dispatchEvent(new window.Event('change', { bubbles: true }));
    expect(find('.baseSummary').textContent).toContain('7–10% повышения скорости атаки');
    expect(find('[data-section="I-I"] .nmods').textContent).toBe('1');
    click('[data-add="implicit.stat_681332047"]');
    click('[data-add="explicit.stat_681332047"]');
    await find('#copy').onclick();
    const url = find('#url').value;
    click('#close');
    click('#bows');
    expect(find('[data-property="dps"][data-bound="min"]').value).toBe('450');
    click('#import');
    find('#field').value = url;
    await find('#form').onsubmit({ preventDefault() {} });
    expect(find('#itemPicker b').textContent).toBe('Колчаны');
    expect(find('#bases select').value).toBe('primed-quiver');
    expect(stored('draft:quivers').groups[0].rows.map((r) => r.id)).toEqual([
      'implicit.stat_681332047',
      'explicit.stat_681332047',
    ]);
    expect(stored('draft:bows').properties.dps.min).toBe('450');
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});
it('filters Atlas rewards, narrows tiers and keeps independent tablet and Waystone drafts', async () => {
  const { window, find, click, input, stored, errors } = openApp();
  const field = (id, bound = 'min') => '[data-property="' + id + '"][data-bound="' + bound + '"]';
  const fire = () => find('[data-add="explicit.stat_92381065"]').closest('.modrow');
  try {
    click('#waystones');
    expect(find('#itemPicker small').textContent).toBe('Атлас');
    expect(find('#modSource').textContent).not.toContain('Desecrated');
    expect(find('#catalog [data-add^="desecrated."]')).toBeNull();
    expect(find('#catalog [data-source="D"]')).toBeNull();
    click('#saved');
    expect(find('#modalContent').textContent).toContain('Путевые камни · T15–16');
    click('#close');
    expect(fire().querySelectorAll('.tierLine')).toHaveLength(4);
    expect(
      find('[data-add="explicit.stat_349586058"]').closest('.modrow').querySelector('.tiers'),
    ).toBeNull();
    expect(fire().querySelector('.tierLine').textContent).toContain('T16');
    fire().querySelector('.mapReward').click();
    expect(find('#tag').value).toBe('map_monster_potency');
    expect(find('[data-add="explicit.stat_211727"]')).toBeNull();
    click('#clearTag');
    click('[data-tiers-max="5"]');
    expect(find(field('mapTier', 'max')).value).toBe('5');
    expect(fire().querySelector('.tierLine')).toBeNull();
    expect(find('[data-add="explicit.stat_3909654181"]')).toBeNull();
    input(field('mapTier', 'max'), '17');
    expect(find('#open').disabled).toBe(true);
    click('#clearTotals');
    expect(fire().querySelectorAll('.tierLine')).toHaveLength(4);
    input(field('mapTier'), '15');
    expect(fire().querySelectorAll('.tierLine')).toHaveLength(2);
    click('[data-tiers-min="16"]');
    expect(fire().querySelector('.desc').textContent).toContain('20–24%');
    click('#tablets');
    expect(find('#bases select').options).toHaveLength(9);
    const select = find('#bases select');
    select.value = 'ritual';
    select.dispatchEvent(new window.Event('change', { bubbles: true }));
    input(field('uses'), '10');
    expect(find('[data-section="specific-S"]').querySelectorAll('.modrow')).toHaveLength(9);
    click('[data-add="explicit.stat_120737942"]');
    expect(find('#selection .bounds')).toBeNull();
    expect(find('#open').disabled).toBe(false);
    click('#waystones');
    expect(find(field('mapTier')).value).toBe('16');
    expect(stored('draft:tablets').properties.uses.min).toBe('10');
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});

it('keeps the active Waystone draft editable when it contains a discontinued filter', () => {
  const removed = 'desecrated.stat_3490187949';
  const draft = {
    category: 'waystones',
    family: 'regular',
    base: '',
    rarity: 'nonunique',
    league: 'Conquerors of Wraeclast',
    status: 'any',
    price: '',
    currency: 'divine',
    corrupt: '',
    active: 0,
    properties: { mapTier: { min: 15 } },
    groups: [
      {
        type: 'weight',
        auto: false,
        min: '',
        max: '',
        rows: [removed, 'explicit.stat_92381065'].map((id) => ({ id, w: 1, hi: '', lo: '' })),
      },
    ],
  };
  const { window, find, click, stored, errors } = openApp({
    'tradecraft.v2.lastCategory': 'waystones',
    'tradecraft.v2.draft:waystones': draft,
  });
  try {
    expect(find('#open').disabled).toBe(true);
    expect(find('#messages').textContent).toContain('Desecrated');
    expect(find('.contribution').textContent).toContain('24');
    click('[aria-label="Убрать недоступное свойство"]');
    expect(find('#open').disabled).toBe(false);
    const saved = stored('draft:waystones');
    expect(saved.groups[0].rows).toEqual(draft.groups[0].rows.slice(1));
    expect(saved.properties).toEqual(draft.properties);
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});

it('keeps old Grand Manchettes filters for review until requirements are corrected', () => {
  const draft = {
    category: 'gloves',
    family: 'regular',
    base: 'grand-manchettes',
    rarity: 'rare',
    league: 'Conquerors of Wraeclast',
    status: 'any',
    price: '',
    currency: 'divine',
    corrupt: '',
    active: 0,
    properties: { armour: { min: 30 } },
    groups: [
      {
        type: 'and',
        rows: ['explicit.stat_3523867985', 'explicit.stat_3299347043'].map((id) => ({
          id,
          w: 1,
          hi: '',
          lo: '',
        })),
      },
    ],
  };
  const { window, find, click, stored, errors } = openApp({
    'tradecraft.v2.lastCategory': 'gloves',
    'tradecraft.v2.draft:gloves': draft,
  });
  try {
    expect(find('#open').disabled).toBe(true);
    expect(find('#messages').textContent).toContain('Нет доступных баз');
    expect(find('[aria-label="Убрать недоступное свойство"]')).toBeTruthy();
    click('[data-clear-rules]');
    click('#yes');
    expect(find('#open').disabled).toBe(false);
    const saved = stored('draft:gloves');
    expect(saved.groups[0].rows).toEqual(draft.groups[0].rows.slice(1));
    expect(saved.properties).toEqual(draft.properties);
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});

it('keeps shield subtypes, bucklers and foci separate across switching, cancellation and import', async () => {
  const { window, find, click, input, stored, errors } = openApp();
  const choose = (value) => {
    const el = find('#bases select');
    el.value = value;
    el.dispatchEvent(new window.Event('change', { bubbles: true }));
  };
  const min = (id) => '[data-property="' + id + '"][data-bound="min"]';
  try {
    click('#shields');
    click('[data-lang="ru"]');
    expect(find('#bases select').options).toHaveLength(163);
    expect(find('#bases select').querySelectorAll('optgroup')).toHaveLength(4);
    expect(find('[data-family="regular"]').getAttribute('aria-pressed')).toBe('true');
    click('[data-family="crest"]');
    expect(find('[data-add="skill.shield_block"]')).toBeTruthy();
    expect(find('[data-add="skill.parry"]')).toBeNull();
    expect(find(min('evasion'))).toBeNull();
    input(min('energyShield'), '110');
    input(min('blockChance'), '28');
    click('[data-family="targe"]');
    click('#no');
    expect(find(min('energyShield')).value).toBe('110');
    click('[data-family="targe"]');
    click('#yes');
    expect(find(min('energyShield'))).toBeNull();
    expect(find(min('blockChance')).value).toBe('28');
    expect(find('[data-add="skill.shield_block"]')).toBeNull();
    choose('runeforged-soaring-targe');
    expect(find('.baseSummary').textContent).toContain('Парирование');
    expect(find('.baseSummary').textContent).toContain('наизготовку');
    expect(find('.baseSummary').textContent).toContain('25%');
    click('#bucklers');
    expect(find('#itemPicker b').textContent).toBe('Баклеры');
    expect(find('#families').hidden).toBe(true);
    expect(find('#bases select').options).toHaveLength(42);
    expect(find(min('armour'))).toBeNull();
    expect(find(min('blockChance')).value).toBe('');
    choose('ornate-buckler');
    expect(find('.baseSummary').textContent).toContain('124–148');
    choose('');
    input(min('blockChance'), '24');
    click('[data-add="desecrated.stat_3401186585"]');
    await find('#copy').onclick();
    const url = find('#url').value;
    click('#close');
    click('#foci');
    expect(find(min('blockChance'))).toBeNull();
    expect(find('#totalFields').querySelectorAll('[data-property]')).toHaveLength(4);
    input(min('energyShield'), '140');
    click('[data-add="explicit.stat_124131830"]');
    click('#shields');
    expect(find('#bases select').value).toBe('runeforged-soaring-targe');
    expect(find(min('blockChance')).value).toBe('28');
    click('#import');
    find('#field').value = url;
    await find('#form').onsubmit({ preventDefault() {} });
    expect(find('#itemPicker b').textContent).toBe('Баклеры');
    expect(find(min('blockChance')).value).toBe('24');
    expect(stored('lastCategory')).toBe('bucklers');
    expect(stored('draft:bucklers').family).toBe('bucklers');
    expect(stored('draft:shields').family).toBe('targe');
    expect(stored('draft:foci').properties.energyShield.min).toBe('140');
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});

it('runs the distributed script, switches bases, edits weights and remembers separate drafts', () => {
  const { window, click, find, input, stored, errors } = openApp();
  try {
    expect(errors).toEqual([]);
    expect(find('#coins').getAttribute('aria-pressed')).toBe('true');
    click('[data-tab="pair"]');
    click('[data-add]');
    const draft = stored('draft:coins');
    expect(draft.groups[0].rows).toHaveLength(1);
    click('#jewels');
    expect(find('[data-score]').textContent).toContain('35.7');
    click('[data-op="balance"]');
    click('[data-op="revert"]');
    expect(stored('draft:jewels').groups[0].rows[1].w).toBe(3);
    click('#reset');
    click('[data-family="time-lost"]');
    click('[data-base="time-lost-ruby"]');
    click('[data-lang="ru"]');
    click('[data-tab="D"]');
    click('[data-add]');
    input('#price', '2,5');
    expect(stored('draft:jewels')).toMatchObject({ base: 'time-lost-ruby', price: '2,5' });
    click('#coins');
    expect(stored('draft:coins')).toEqual(draft);
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});
it('loads v1 presets, imports links, and saves without overwriting v1 or losing unknown filters', async () => {
  const seed = {
    'tradecraft.v1.saved': [
      { name: 'original', state: v1[0].old },
      { name: 'lost', state: { ...v1[0].old, rows: [{ id: 'unknown', mode: 'and' }] } },
    ],
    'tradecraft.v1.draft': v1[3].old,
    'tradecraft.v1.lastCategory': 'jewels',
  };
  const { window, click, find, stored, errors } = openApp(seed);
  try {
    expect(stored('draft:jewels').base).toBe('time-lost-ruby');
    click('#saved');
    expect(find('[data-load="1"]').textContent).toContain('unknown');
    click('[data-load="0"]');
    expect(find('[data-score]').textContent).toContain('35.7');
    click('#save');
    find('#field').value = 'new preset';
    await find('#form').onsubmit({ preventDefault() {} });
    expect(stored('saved').map((p) => p.name)).toEqual(['new preset', 'original', 'lost']);
    expect(stored('saved')[2].state.rows[0].id).toBe('unknown');
    click('#import');
    find('#field').value = v1[2].url;
    await find('#form').onsubmit({ preventDefault() {} });
    expect(stored('lastCategory')).toBe('coins');
    expect(stored('draft:coins').groups[0].rows).toHaveLength(2);
    await find('#copy').onclick();
    expect(find('#url').value).toMatch(/^https:\/\/pathofexile2\.com\/trade\/search\/poe2\//);
    for (const [key, value] of Object.entries(seed))
      expect(JSON.parse(window.localStorage.getItem(key))).toEqual(value);
    expect(errors).toEqual([]);
  } finally {
    window.close();
  }
});
