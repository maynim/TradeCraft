import type { Base, Catalog } from '../catalog/model';
import { limitsFor } from '../catalog/availability';
import { components, rollScale } from './variants';
import { num, round, type Group, type State, type Mode } from './model';
interface Score {
  p: number;
  t: number;
  a: number;
  c: number[];
  w: number[];
}
interface Filter {
  type: Mode;
  i: number;
  lo: number;
  hi: number;
  w: number;
}
// Each stat rolls once. All references to it across groups see the same value.
// Keep one vector of independent score maxima per (slots, required matches, counts).
export function best(catalog: Catalog, s: State, base: Base) {
  const refs = new Map<string, Filter[]>(),
    counts: Group[] = [],
    weights: Group[] = [];
  let required = 0;
  for (const g of s.groups) {
    if (!g.rows.length) continue;
    const i = g.type === 'count' ? counts.push(g) - 1 : g.type === 'weight' ? weights.push(g) - 1 : -1;
    for (const r of g.rows) {
      if (g.type === 'and') required++;
      if (!refs.has(r.id)) refs.set(r.id, []);
      refs
        .get(r.id)!
        .push({ type: g.type, i, lo: num(r.lo) ?? -Infinity, hi: num(r.hi) ?? Infinity, w: num(r.w) ?? 0 });
    }
  }
  const zero = () => ({ p: 0, t: 0, a: 0, c: counts.map(() => 0), w: weights.map(() => 0) });
  const add = (l: Score, r: Score) => ({
    p: l.p + r.p,
    t: l.t + r.t,
    a: l.a + r.a,
    c: l.c.map((n, i) => n + r.c[i]),
    w: l.w.map((n, i) => n + r.w[i]),
  });
  const merge = (map: Map<string, Score>, v: Score) => {
    const key = [v.p, v.t, v.a, ...v.c].join(',');
    const cur = map.get(key);
    if (!cur) map.set(key, v);
    else map.set(key, { ...cur, w: cur.w.map((n, i) => Math.max(n, v.w[i])) });
  };
  function effects(id: string, lo: number, hi: number) {
    const filters = refs.get(id)!,
      results = new Map<string, Score>();

    const scale = catalog.stats[id].average ? 2 : rollScale(lo, hi);
    const rolls = new Set([lo, hi]);
    for (const { lo: min, hi: max } of filters) {
      for (const edge of [Math.ceil(round(min * scale)), Math.floor(round(max * scale))]) {
        for (const n of [edge - 1, edge, edge + 1])
          if (n >= round(lo * scale) && n <= round(hi * scale)) rolls.add(n / scale);
      }
    }
    for (const n of rolls) {
      const x = zero();
      for (const f of filters)
        if (n >= f.lo && n <= f.hi) {
          if (f.type === 'and') x.a++;
          if (f.type === 'count') x.c[f.i]++;
          if (f.type === 'weight') x.w[f.i] += n * f.w;
        }
      merge(results, x);
    }
    return [...results.values()];
  }

  const budget = { left: 400000 };
  const cap = limitsFor(catalog, base, s.rarity);
  const blocks = components(catalog, s, base, new Set(refs.keys()), budget);
  if (!blocks) return null;
  let dp = new Map<string, Score>();
  merge(dp, zero());
  for (const block of blocks) {
    const options = new Map<string, Score>();
    for (const choice of block.options) {
      let partial = [{ ...zero(), p: choice.p, t: choice.t }];
      for (const [id, [lo, hi]] of choice.values) {
        const variations = effects(id, lo, hi);
        if ((budget.left -= partial.length * variations.length) < 0) return null;
        partial = partial.flatMap((l) => variations.map((r) => add(l, r)));
      }
      for (const v of partial) merge(options, v);
    }
    if ((budget.left -= dp.size * options.size) < 0) return null;
    const next = block.required ? new Map<string, Score>() : new Map(dp);
    for (const x of dp.values())
      for (const v of options.values()) {
        if (x.p + v.p <= cap.P && x.t + v.t <= cap.S) merge(next, add(x, v));
      }
    dp = next;
  }
  const tops = counts.map(() => 0),
    scores = weights.map(() => -Infinity);
  let possible = false;
  for (const x of dp.values()) {
    if (x.a !== required) continue;
    const fails: number[] = [];
    counts.forEach((g, i) => {
      if (x.c[i] < (num(g.count) ?? 0) || x.c[i] > (num(g.countMax) ?? Infinity)) fails.push(i);
    });
    if (fails.length <= 1)
      x.c.forEach((n, i) => {
        if (!fails.length || fails[0] === i) tops[i] = Math.max(tops[i], n);
      });
    if (fails.length) continue;
    possible = true;
    x.w.forEach((n, i) => (scores[i] = Math.max(scores[i], round(n))));
  }
  return { possible, tops, scores };
}
