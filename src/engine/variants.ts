import { calculationBases, limitsFor, tierApplies } from '../catalog/availability';
import type { Base, Catalog, Span } from '../catalog/model';
import { levelCap, num, round, type Row, type Selection, type Group } from './model';

interface Option {
  p: number;
  t: number;
  values: Map<string, Span>;
  affixGroups?: string[];
}
const links = (opt: Option) =>
  opt.affixGroups ? [...opt.values.keys(), ...opt.affixGroups.map((g) => 'group:' + g)] : opt.values.keys();
export type Budget = { left: number };
export function meanDamage(rolls: Span[]): Span {
  const [low, high] = rolls;
  return [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2];
}
export function rollScale(a: number, z: number) {
  const digits = (n: number) => (String(n).split('.')[1] || '').length;
  return 10 ** Math.max(digits(a), digits(z));
}
// Groups sharing a requested stat or a natural affix exclusion must be enumerated together.
// A tier consumes one slot, including when two of its effects match the query.
export function components(c: Catalog, s: Selection, base: Base, ids: Set<string>, budget: Budget) {
  const limits = limitsFor(c, base, s.rarity);
  const groups = new Map<string, Option[]>();
  const cap = levelCap(s);
  // One variant per innate group is mandatory. A belt has both its base bonus and charm slots.
  const implicit = new Map<string, Option[]>();
  for (const m of c.modifiers) {
    if (!m.bases.includes(base.id) || (m.corrupted && s.corrupt === 'false')) continue;
    for (const tier of m.tiers) {
      if (tier.itemLevel > cap || !tierApplies(tier, base.id, s.rarity)) continue;
      const values = new Map<string, Span>();
      for (const e of tier.effects) {
        if (!ids.has(e.statId)) continue;
        const span: Span = c.stats[e.statId].average
          ? meanDamage(e.rolls)
          : e.rolls.length === 1
            ? e.rolls[0]
            : [1, 1];
        values.set(e.statId, span);
      }
      if (m.slot === 'I') {
        if (!implicit.has(m.group)) implicit.set(m.group, []);
        implicit.get(m.group)!.push({ p: 0, t: 0, values });
        continue;
      }
      if (!values.size) continue;
      if (!groups.has(m.group)) groups.set(m.group, []);
      groups.get(m.group)!.push({
        p: +(m.slot === 'P'),
        t: +(m.slot === 'S'),
        values,
        affixGroups: m.affixGroup ? [m.affixGroup] : undefined,
      });
    }
  }
  const owners = new Map<string, string[]>();
  for (const [key, options] of groups)
    for (const opt of options)
      for (const id of links(opt)) {
        if (!owners.has(id)) owners.set(id, []);
        owners.get(id)!.push(key);
      }
  const blocks: { options: Option[]; required: boolean }[] = [];
  for (const options of implicit.values())
    if (options.some((o) => o.values.size)) blocks.push({ options, required: true });
  for (const root of groups.keys()) {
    const queue = new Set([root]);
    const visited = new Set<string>();
    let all: Option[] = [{ p: 0, t: 0, values: new Map() }];
    for (const key of queue) {
      const alternatives = groups.get(key)!;
      groups.delete(key);
      const next = all.slice();
      for (const opt of alternatives) {
        for (const id of links(opt))
          if (!visited.has(id)) {
            visited.add(id);
            for (const neighbour of owners.get(id)!) queue.add(neighbour);
          }
        for (const prev of all) {
          if (--budget.left < 0) return null;
          const p = opt.p + prev.p,
            t = opt.t + prev.t;
          if (p > limits.P || t > limits.S) continue;
          if (opt.affixGroups?.some((id) => prev.affixGroups?.includes(id))) continue;
          const values = new Map(prev.values);
          for (const [id, [a, z]] of opt.values) {
            const other = values.get(id);
            values.set(id, other ? [round(other[0] + a), round(other[1] + z)] : [a, z]);
          }
          const affixGroups = opt.affixGroups
            ? [...(prev.affixGroups ?? []), ...opt.affixGroups]
            : prev.affixGroups;
          next.push({ p, t, values, affixGroups });
        }
      }
      all = next;
    }
    blocks.push({ options: all.slice(1), required: false });
  }
  return blocks;
}

export function rollBounds(c: Catalog, s: Selection, r: Row): Span | null {
  const m = c.stats[r.id],
    min = num(r.lo) ?? -Infinity,
    max = num(r.hi) ?? Infinity;
  if (!m || m.min === null || !(min <= max)) return null;
  let lo = Infinity,
    hi = -Infinity;
  for (const base of calculationBases(c, s, m.slot === 'I')) {
    const blocks = components(c, s, base, new Set([r.id]), { left: 400000 });
    if (!blocks) return null;
    for (const { options } of blocks)
      for (const option of options) {
        const span = option.values.get(r.id);
        if (!span) continue;
        const [a, z] = span;
        const scale = m.average ? 2 : rollScale(a, z);
        const left = Math.max(a, Math.ceil(round(min * scale)) / scale),
          right = Math.min(z, Math.floor(round(max * scale)) / scale);
        if (left <= right) {
          lo = Math.min(lo, left);
          hi = Math.max(hi, right);
        }
      }
  }
  return lo > hi ? null : [lo, hi];
}
export function balancedWeights(c: Catalog, s: Selection, g: Group) {
  if (g.type !== 'weight' || g.rows.length < 2) throw Error('Для баланса нужны хотя бы два свойства.');
  const refs = g.rows.map((r, j) => {
    let bounds = rollBounds(c, s, r);
    // Faster and slower leech share one filter. Compare magnitudes on the
    // preferred side instead of balancing around an impossible zero roll.
    if (bounds && bounds[0] < 0 && bounds[1] > 0) {
      bounds = rollBounds(c, s, (num(r.w) ?? 1) < 0 ? { ...r, hi: 0 } : { ...r, lo: 0 });
    }
    if (!bounds) throw Error('Строка ' + (j + 1) + ' · Проверьте границы свойства.');
    const [lo, hi] = bounds[1] < 0 ? [-bounds[1], -bounds[0]] : bounds;
    const ref = g.balanceBy === 'mid' ? (lo + hi) / 2 : hi;
    if (!ref) throw Error('Нельзя сбалансировать нулевое значение.');
    return ref;
  });
  const target = Math.max(...refs);
  return refs.map((v, j) => ((num(g.rows[j].w) ?? 1) < 0 ? -1 : 1) * Number((target / v).toFixed(4)));
}
