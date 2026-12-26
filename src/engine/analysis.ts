import type { Catalog } from '../catalog/model';
import { isTotal } from '../catalog/equipment';
import {
  available,
  calculationBases,
  range,
  supportsRarity,
  validMapBounds,
  retiredStat,
} from '../catalog/availability';
import { best } from './optimizer';
import { levelCap, num, round, allRows, type Input, type Mode, type State } from './model';
import { rollBounds } from './variants';
export function analysis(catalog: Catalog, s: State) {
  const rows = allRows(s),
    errors: string[] = [],
    notes: string[] = [];
  const { stats, config } = catalog;
  const invalidProperties = new Set<string>();
  const cap = levelCap(s);
  const bases = calculationBases(
    catalog,
    s,
    rows.some((r) => stats[r.id]?.slot === 'I'),
  );
  if (!bases.length)
    errors.push(
      config.groupByRequirements && s.requirements
        ? 'Нет доступных баз. Измените требования к характеристикам.'
        : 'Проверьте категорию и базу предмета.',
    );
  if (!supportsRarity(catalog, s)) errors.push('Недоступная редкость предмета.');
  if (s.itemLevel !== undefined && (!Number.isInteger(s.itemLevel) || s.itemLevel < 1))
    errors.push('Проверьте уровень предмета.');
  const valid = (v: Input) => v === '' || (String(v).trim() !== '' && Number.isFinite(num(v)));
  for (const [id, value] of Object.entries(s.properties ?? {})) {
    const prop = config.properties?.[id];
    if (!prop) {
      errors.push('Неизвестный параметр предмета.');
      continue;
    }
    const lo = num(value.min),
      hi = num(value.max);
    if (id === 'mapTier' && !validMapBounds(s)) {
      invalidProperties.add(id);
      errors.push('Укажите тир карты от 1 до 16. Нижняя граница не может быть выше верхней.');
      continue;
    }
    const invalid = [lo, hi].some(
      (v) =>
        v !== null &&
        ((id === 'itemLevel' && (!Number.isInteger(v) || v < 1)) ||
          ((id === 'quality' || isTotal(prop)) && ((!prop.decimal && !Number.isInteger(v)) || v < 0))),
    );
    if (
      invalid ||
      !valid(value.min ?? '') ||
      !valid(value.max ?? '') ||
      (lo !== null && hi !== null && lo > hi)
    ) {
      invalidProperties.add(id);
      errors.push(prop.label + ' — проверьте границы.');
    }
  }
  if (!s.league.trim() || s.league.length > 100 || /[/?#\\]/.test(s.league) || /^\.+$/.test(s.league))
    errors.push('Проверьте название лиги.');
  if (!valid(s.price) || (s.price !== '' && num(s.price)! <= 0)) errors.push('Цена должна быть больше нуля.');
  const results = bases.map((b) => best(catalog, s, b)),
    skipped = results.includes(null);
  const cs = results.filter((x) => x !== null);
  const possible = !skipped && cs.some((x) => x.possible);
  let ci = 0,
    wi = 0;
  const info = s.groups.map((g, i) => {
    const n = g.rows.length,
      key = 'Группа ' + (i + 1) + ' · ',
      data: { max: number | null; min: number | null } = { max: null, min: null };
    if (!n) return data;
    if (g.type === 'count') {
      const lo = num(g.count),
        hi = num(g.countMax);
      if (
        (lo === null && hi === null) ||
        [lo, hi].some((v) => v !== null && (!Number.isInteger(v) || v < 0 || v > n)) ||
        (lo !== null && hi !== null && lo > hi)
      )
        errors.push(key + 'проверьте число совпадений от 0 до ' + n + '.');
      data.max = skipped ? null : Math.max(...cs.map((x) => x.tops[ci]));
      ci++;
    }
    if (g.type === 'weight') {
      data.max = possible ? Math.max(...cs.map((x) => x.scores[wi])) : null;
      wi++;
      if (g.auto && (!valid(g.pct) || num(g.pct) === null || num(g.pct)! < 0 || num(g.pct)! > 100))
        errors.push(key + 'Проверьте процент.');
      if (g.auto && data.max === null)
        errors.push(key + 'нельзя вычислить процент. Задайте сумму числом или измените условия.');
      data.min = g.auto && data.max !== null ? round((data.max * num(g.pct)!) / 100) : num(g.min);
      if (
        (!g.auto && !valid(g.min)) ||
        !valid(g.max) ||
        (g.max !== '' && data.min !== null && num(g.max)! < data.min)
      )
        errors.push(key + 'проверьте границы суммы.');
      if (data.max !== null && data.min !== null && data.min > data.max)
        notes.push(key + 'порог выше расчётного максимума.');
    }
    for (const r of g.rows) {
      const m = stats[r.id];
      if (!m) {
        const retired = retiredStat(config, r.id);
        errors.push(
          key + (retired ? 'Уберите недоступное свойство «' + retired + '».' : 'Неизвестный фильтр ' + r.id),
        );
        continue;
      }
      if (m.rareOnly && s.rarity === 'magic')
        errors.push(key + m.en + ' доступно только на редких предметах.');
      else if (!available(catalog, m, s))
        errors.push(
          key +
            m.en +
            (s.properties?.mapTier ? ' недоступно для выбранных тиров карт.' : ' недоступно на этой базе.'),
        );
      if (!valid(r.lo) || !valid(r.hi) || (r.lo !== '' && r.hi !== '' && num(r.lo)! > num(r.hi)!))
        errors.push(key + m.en + ' — проверьте границы.');
      if (g.type === 'weight' && (m.min === null || !valid(r.w) || !num(r.w)))
        errors.push(key + m.en + ' — нужен числовой эффект и ненулевой вес.');
      if (m.min === null && (r.lo !== '' || r.hi !== ''))
        errors.push(key + m.en + ' — поддерживается только проверка наличия.');
      if (m.blocked) errors.push('Нет подтверждённого фильтра Trade для ' + m.en);
      if (m.caveat && !m.blocked) notes.push(m.caveat);
      if (m.ilvl > cap) notes.push(key + m.en + ' требует уровень предмета от ' + m.ilvl + '.');
      else if (m.min !== null && (r.lo !== '' || r.hi !== '')) {
        const bounds = config.tiered ? rollBounds(catalog, s, { ...r, lo: '', hi: '' }) : null;
        const [min, max] = bounds ?? [m.min, m.max!];
        if ((num(r.lo) ?? -Infinity) > max || (num(r.hi) ?? Infinity) < min)
          notes.push(m.en + ' выходит за обычный диапазон ' + range({ ...m, min, max }) + '.');
      }
    }
    return data;
  });
  if (skipped) notes.push('Слишком много сочетаний для оценки максимума.');
  else if (!possible) notes.push('Нет подходящей комбинации в обычных лимитах аффиксов.');
  if (rows.some((r) => stats[r.id]?.shared))
    notes.push('У нескольких аффиксов общий фильтр Trade. Складываются только совместимые бонусы.');
  if (s.properties?.quality && wi)
    notes.push('Качество передаётся в Trade. Максимум весов рассчитан без бонуса от качества.');
  if (
    wi &&
    Object.keys(s.properties ?? {}).some((k) => config.properties?.[k] && isTotal(config.properties[k]))
  )
    notes.push('Итоговые характеристики проверяет Trade. Максимум весов рассчитан по аффиксам.');
  if (wi > 1)
    notes.push(
      'Максимум каждой суммы рассчитан отдельно. Один предмет может не достигнуть всех порогов сразу.',
    );
  if (!s.base && !config.tradeFamilies && Object.keys(config.families).length > 1)
    notes.push('Поиск по категории ' + config.title + '. В выдаче возможны другие разновидности предметов.');
  const first = (t: Mode) => info[s.groups.findIndex((g) => g.type === t && g.rows.length)];
  return {
    info,
    invalidProperties,
    errors,
    notes,
    max: possible ? (first('weight')?.max ?? 0) : null,
    min: first('weight')?.min ?? null,
    maxCount: first('count')?.max ?? 0,
  };
}
