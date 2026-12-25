import { it, expect } from 'vitest';
import { build } from 'vite';
import { readFileSync, existsSync } from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';
import v1 from './fixtures/v1.json';
import { equipment } from './fixtures/equipment';
import { decode } from '../src/trade/codec';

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
it('renders an extra category directly from the registry and sends its separate DPS filter', async () => {
  const { catalog } = equipment('bow');
  const source = html.replace('"categories":[', () => '"categories":[' + JSON.stringify(catalog) + ',');
  const { window, find, input, click, stored, errors } = openApp({}, source);
  try {
    click('#bow');
    expect(find('#bases').textContent).toContain('Shortbow');
    click('[data-add="explicit.stat_1509134228"]');
    input('[data-property="dps"][data-bound="min"]', '500');
    expect(stored('draft:bow').properties.dps.min).toBe('500');
    await find('#copy').onclick();
    const restored = await decode([catalog], find('#url').value);
    expect(restored.properties).toEqual({ dps: { min: 500 } });
    expect(restored.groups[0].rows[0].id).toBe('explicit.stat_1509134228');
    click('#jewels');
    expect(find('#properties').hidden).toBe(true);
    click('#bow');
    expect(find('[data-property="dps"][data-bound="min"]').value).toBe('500');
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
