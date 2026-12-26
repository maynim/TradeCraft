import { loadDatabase } from '../scripts/catalog';
import * as trade from '../src/trade/codec';
import { analysis as analyze } from '../src/engine/analysis';
import { migrate as upgrade } from '../src/storage/state';
import { group, round } from '../src/engine/model';
import { examples } from '../src/ui/examples';
import assert from 'node:assert/strict';
import { it } from 'vitest';

const { categories } = loadDatabase();
const [jewels, coin] = categories;
const migrate = (s) => upgrade(categories, s);
const get = (s) => categories.find((c) => c.config.id === s.category);
const query = (input) => {
  const s = migrate(input);
  return trade.query(get(s), s);
};
const analysis = (input) => {
  const s = migrate(input);
  return analyze(get(s), s);
};
const encode = (input) => {
  const s = migrate(input);
  return trade.encode(get(s), s);
};
const decode = (url) => trade.decode(categories, url);

// Preserve inputs from 1.5.1, including the original flat, mixed-mode editor.
const blank = () => ({
  base: 1,
  tl: false,
  mode: 'and',
  rows: [],
  league: 'Conquerors of Wraeclast',
  status: 'available',
  rarity: 'nonunique',
  price: '',
  currency: 'divine',
  min: '',
  pct: 85,
  count: 1,
  corrupt: '',
  auto: false,
});
const row = (id, mode = 'and', w = 1) => ({ id, mode, w, lo: '', hi: '' });
const coinBlank = () => ({ ...blank(), base: 6, rarity: 'magic' });
const coinExample = () => ({
  ...coinBlank(),
  rows: [{ ...row('coin.stat_2843214518'), lo: 20 }, row('coin.stat_2280697754')],
});
const example = () => ({
  ...blank(),
  mode: 'weight',
  auto: true,
  rows: [
    row('explicit.stat_2843214518', 'weight'),
    row('explicit.stat_681332047', 'weight', 3),
    row('explicit.stat_4188894176', 'weight', 1.5),
  ],
});
const { doubleCount } = examples(categories);

import { groupControls } from '../src/ui/groups';
import { rollBounds, balancedWeights as balance } from '../src/engine/variants';
import { blank as state } from '../src/catalog/availability';
import v1 from './fixtures/v1.json';

it('restores saved v1 queries and URLs without changing their Trade filters', async () => {
  for (const fixture of v1) {
    assert.deepEqual(query(fixture.old), fixture.expected);
    assert.deepEqual(query(await decode(fixture.url)), fixture.expected);
  }
});
it('round trips every supported filter in every numeric mode, including older links', async () => {
  let s = example();
  assert.equal(analysis(s).max, 42);
  assert.equal(analysis(s).min, 35.7);
  async function test(s) {
    const url = await encode(s);
    const prefix = 'https://pathofexile2.com/trade/search/poe2/' + encodeURIComponent(s.league.trim()) + '/';
    assert.ok(url.startsWith(prefix));
    assert.match(url.slice(prefix.length), /^H4sI[A-Za-z0-9_-]+$/);
    const u = await decode(url);
    assert.equal(u.league, s.league.trim());
    assert.deepEqual(query(u), query(s));
    return url;
  }
  const url = await test(s);
  for (const legacy of ['www.pathofexile.com/trade2', 'pathofexile2.com/ru/trade']) {
    const old = await decode(url.replace('pathofexile2.com/trade', legacy));
    assert.deepEqual(query(old), query(s));
  }
  for (let m of jewels.rows) {
    for (let mode of ['and', 'count', 'weight']) {
      if (m.min === null && mode === 'weight') continue;
      let t = {
        ...blank(),
        base: jewels.config.bases.findIndex((b) => b.id === m.baseIds[0]) % 3,
        tl: m.baseIds[0].startsWith('time-lost-'),
        rows: [row(m.id, mode, 1.5)],
        mode,
      };
      if (m.min !== null) {
        t.rows[0].lo = m.min;
        t.rows[0].hi = m.max;
      }
      if (mode === 'weight') assert.equal(analysis(t).max, round(m.max * 1.5));
      await test(t);
    }
  }

  s.rows[0].mode = 'and';
  s.rows[0].lo = '10';
  s.rows[1].mode = 'count';
  s.rows[1].hi = '3';
  s.price = '3,5';
  s.status = 'securable';
  s.corrupt = 'true';
  s.league = 'HC Conquerors of Wraeclast';
  assert.equal(analysis(s).max, 18);
  await test(s);
  s.rarity = 'magic';
  assert.equal(analysis(s).max, 0);
  s.rarity = 'rare';
  s.base = -1;
  await test(s);
  s = example();
  s.rows.push(row('explicit.stat_3141070085', 'weight', 2));
  assert.equal(analysis(s).max, 54);
  s.rows.forEach((x) => (x.mode = 'and'));
  assert.equal(analysis(s).max, null);
  s.rows.forEach((x) => (x.mode = 'count'));
  s.count = 3;
  assert.equal(analysis(s).maxCount, 3);
  s = { ...blank(), rows: [row('desecrated.stat_2843214518'), row('desecrated.stat_2866361420')] };
  assert.equal(analysis(s).max, 0);
  await test(s);
  s.rows.push(row('desecrated.stat_2106365538'));
  assert.equal(analysis(s).max, null);
  await assert.rejects(decode('https://www.pathofexile.com/trade2/search/poe2/Standard/abc'));
  s = { ...blank(), rows: [row('explicit.stat_924253255', 'and')] };
  s.rows[0].lo = 5;
  assert.equal(query(s).stats[0].filters[0].value.max, -5);
  await test(s);

  let count = 0;
  for (let m of Object.values(coin.stats)) {
    if (m.blocked) continue;
    count++;
    for (let mode of ['and', 'count', 'weight']) {
      if (m.min === null && mode === 'weight') continue;
      const c = { ...coinBlank(), rows: [row(m.id, mode, 1.5)], mode };
      if (m.min !== null) {
        c.rows[0].lo = m.min;
        c.rows[0].hi = m.max;
      }
      assert.equal(query(c).type, "Prospero's Coin");
      assert.equal(query(c).stats[0].filters[0].id, m.id.replace('coin.', 'explicit.'));
      assert(analysis(c).max !== null, m.id);
      if (mode === 'weight') assert.equal(analysis(c).max, round(m.max * 1.5), m.id);
      await test(c);
    }
  }
  assert.equal(count, 241);
  let c = coinExample();
  await test(c);
  assert.equal(analysis(c).max, 0);
  c.rows.push(row('coin.stat_1264234372'));
  assert.equal(analysis(c).max, null);
  c.rows.forEach((x) => (x.mode = 'count'));
  assert.equal(analysis(c).maxCount, 2);
  c = { ...coinBlank(), rows: [row('coin.stat_3813829651'), row('coin.stat_4015291326')] };
  assert.equal(analysis(c).max, 0);
  c.rows[1].lo = 12;
  assert.equal(analysis(c).max, null);
  c.rows.forEach((r) => {
    r.lo = '';
    r.mode = 'weight';
  });
  assert.equal(analysis(c).max, 20);
  c.rows = [row('coin.stat_752930724')];
  c.rows[0].lo = 18;
  assert.equal(query(c).stats[0].filters[0].value.max, -18);
  await test(c);
});
it('keeps six independent groups, drag and drop, manual bounds and balance undo', async () => {
  const box = {},
    events = {};
  let s;
  const previous = globalThis.document;
  globalThis.document = { addEventListener: (k, fn) => (events[k] = fn), querySelectorAll: () => [] };
  try {
    const balancedWeights = (g) => balance(jewels, state(jewels.config), g);
    const { bindGroupDrag, applyBalance } = groupControls({
      state: () => s,
      byId: new Map(Object.entries(jewels.stats)),
      $: () => box,
      calc() {},
      redraw() {},
      notify() {},
      balancedWeights,
    });
    bindGroupDrag();
    async function test(state) {
      const u = await encode(state);
      assert.deepEqual(query(await decode(u)), query(state));
      return u;
    }
    const a = doubleCount();
    assert.deepEqual(
      query(a).stats.map((x) => [x.type, x.filters.length, x.value.min]),
      [
        ['count', 4, 2],
        ['count', 2, 1],
      ],
    );
    assert.deepEqual(
      analysis(a).info.map((x) => x.max),
      [2, 2],
    );
    await test(a);
    const [attack, bows] = a.groups[0].rows;
    const [crit, speed] = a.groups[1].rows;
    const and = (rows) => ({ ...group('and'), rows });
    a.groups[0].countMax = 2;
    a.groups[1].countMax = 1;
    a.groups.push(
      and([{ ...attack, lo: 9 }]),
      and([{ ...attack, hi: 10 }]),
      { ...group('weight'), auto: true, pct: 50, rows: [{ ...attack, w: 2 }] },
      { ...group('weight'), min: 3, max: 30, rows: [{ ...crit, w: 1.5 }] },
      group('count'),
    );
    const qa = query(a);
    assert.deepEqual(
      qa.stats.map((g) => g.type),
      ['count', 'count', 'and', 'and', 'weight', 'weight'],
    );
    assert.deepEqual(
      qa.stats.map((g) => g.value),
      [{ min: 2, max: 2 }, { min: 1, max: 1 }, undefined, undefined, { min: 10 }, { min: 3, max: 30 }],
    );
    assert.deepEqual(
      analysis(a)
        .info.slice(4, 6)
        .map((v) => v.max),
      [20, 27],
    );
    await test(a);
    a.groups[3].rows[0].hi = 8;
    assert.equal(analysis(a).max, null);
    a.groups[3].rows[0].hi = 10;
    a.groups[1].count = '';
    a.groups[1].countMax = 0;
    assert.equal(analysis(a).info[5].max, 0);
    await test(a);
    a.groups[1].count = 2;
    assert.throws(() => query(a));
    const c = migrate(coinExample()),
      [pre, suf] = c.groups[0].rows;
    c.groups = [
      and([pre]),
      and([suf]),
      { ...group('count'), rows: [pre, suf], count: 2 },
      { ...group('count'), rows: [pre] },
      { ...group('weight'), rows: [{ ...pre, w: 2 }], auto: true },
    ];
    assert.equal(analysis(c).max, 60);
    await test(c);
    const old = example();
    old.rows[1].mode = 'count';
    old.rows[2].mode = 'and';
    const upgraded = migrate(old);
    assert.equal(upgraded.active, 2);
    assert.equal(upgraded.groups.length, 3);
    await test(upgraded);

    s = doubleCount();
    s.groups.push(group('weight'));
    const classList = { add() {} },
      target = (i) => ({ closest: (sel) => (sel === '[data-g]' ? { dataset: { g: i } } : null) });
    const dataTransfer = { setData() {} },
      drop = (i) => box.ondrop({ target: target(i), preventDefault() {}, dataTransfer });
    const start = (i, j) => {
      const src = {
        classList,
        closest: (sel) => (sel === '[data-j]' ? { dataset: { j } } : target(i).closest(sel)),
      };
      events.dragstart({ target: { closest: (sel) => (sel === '.dragname' ? src : null) }, dataTransfer });
    };
    s.groups[0].rows[0].lo = 11;
    start(0, 0);
    drop(2);
    assert.equal(s.active, 2);
    assert.equal(s.groups[0].rows.length, 3);
    assert.equal(s.groups[2].rows[0].lo, 11);
    events.dragstart({
      target: {
        closest: (sel) => (sel === '[data-add]' ? { classList, dataset: { add: attack.id } } : null),
      },
      dataTransfer,
    });
    drop(0);
    assert.equal(s.groups[0].rows.length, 4);
    assert.equal(s.groups[0].rows[3].lo, '');
    start(2, 0);
    drop(0);
    assert.equal(s.groups[2].rows.length, 1);
    assert.equal(s.groups[0].rows.length, 4);
    await test(s);
    const weightedBlock = {
      ...group('weight'),
      auto: true,
      rows: [row('explicit.stat_681332047'), row('explicit.stat_4245807640')],
    };
    const part = { ...migrate(blank()), groups: [weightedBlock, structuredClone(weightedBlock)] };
    const el = { querySelectorAll: () => [{}, {}], querySelector: () => ({}) };
    applyBalance(weightedBlock, el, false);
    assert.deepEqual(
      weightedBlock.rows.map((r) => r.w),
      [3.75, 1],
    );
    assert.deepEqual(analysis(part).info, [
      { max: 30, min: 25.5 },
      { max: 19, min: 16.15 },
    ]);
    assert.deepEqual(
      query(part).stats[0].filters.map((v) => v.value.weight),
      [3.75, 1],
    );
    await test(part);
    applyBalance(weightedBlock, el, true);
    assert.deepEqual(
      weightedBlock.rows.map((r) => r.w),
      [1, 1],
    );
    weightedBlock.balanceBy = 'mid';
    assert.deepEqual(balancedWeights(weightedBlock), [4.1667, 1]);
    weightedBlock.rows[0].lo = '3';
    weightedBlock.rows[1].hi = '14';
    assert.deepEqual(balancedWeights(weightedBlock), [3.4286, 1]);
    weightedBlock.balanceBy = 'max';
    weightedBlock.rows[0].w = '-1,5';
    weightedBlock.rows[0].hi = '3,9';
    assert.deepEqual(balancedWeights(weightedBlock), [-4.6667, 1]);
    weightedBlock.rows[0].hi = '2';
    assert.throws(() => balancedWeights(weightedBlock));
    assert.equal(weightedBlock.rows[0].w, '-1,5');
  } finally {
    globalThis.document = previous;
  }
});
it('retains the scalar limits and balancing of every stat', () => {
  for (const c of categories)
    for (const m of Object.values(c.stats)) {
      if (m.blocked || m.min === null) continue;
      const base = c.config.bases.find((b) => b.id === m.baseIds[0]);
      const s = { ...state(c.config), family: base.family, base: base.id };
      // Base implicits and combinations of hybrid prefixes can vary by base.
      // Shield subtypes and Waystone tiers can have different caps.
      const scope =
        c.config.tradeFamilies || c.config.properties?.mapTier
          ? state(c.config)
          : m.slot === 'I' || m.shared
            ? { ...s, base: '' }
            : s;
      assert.deepEqual(rollBounds(c, scope, row(m.id)), [m.min, m.max], m.id);
      const other = Object.values(c.stats).find(
        (t) => t.id !== m.id && t.baseIds.includes(s.base) && !t.blocked && t.min > 0,
      );
      for (const mode of ['max', 'mid']) {
        const weights = balance(c, s, {
          ...group('weight'),
          balanceBy: mode,
          rows: [row(m.id), row(other.id)],
        });
        assert(weights.every((v) => Number.isFinite(v) && v >= 1));
      }
    }
});
