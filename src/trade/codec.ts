import { attributes, type Catalog } from '../catalog/model';
import { blank, candidates, available, currentStatId, retiredStat } from '../catalog/availability';
import { analysis } from '../engine/analysis';
import {
  group,
  modes,
  statuses,
  currencies,
  row,
  num,
  allRows,
  type State,
  type Mode,
} from '../engine/model';
interface Value {
  min?: number;
  max?: number;
  weight?: number;
  option?: string;
}
interface TradeGroup {
  type: Mode;
  filters: { id: string; value: Value; disabled: boolean }[];
  value?: Value;
}
interface TradeQuery {
  status: { option: string };
  type?: string;
  stats: TradeGroup[];
  filters: Record<string, { filters: Record<string, Value> }>;
}

export function query(catalog: Catalog, s: State) {
  const a = analysis(catalog, s);
  if (a.errors.length) throw Error(a.errors[0]);
  const q: TradeQuery = { status: { option: s.status }, stats: [], filters: {} };
  const tf: Record<string, Value> = {};
  if (s.base) q.type = candidates(catalog, s)[0].name;
  else
    tf.category = {
      option: catalog.config.tradeFamilies?.[s.family]?.category ?? catalog.config.tradeCategory,
    };
  if (s.rarity) tf.rarity = { option: s.rarity };
  if (Object.keys(tf).length) q.filters.type_filters = { filters: tf };
  if (s.requirements) {
    const filters: Record<string, Value> = {};
    for (const k of attributes) {
      const rule = s.requirements[k];
      if (rule) filters[k] = rule === 'required' ? { min: 1 } : { max: 0 };
    }
    if (Object.keys(filters).length) q.filters.req_filters = { filters };
  }
  if (s.corrupt) q.filters.misc_filters = { filters: { corrupted: { option: s.corrupt } } };
  if (s.price !== '')
    q.filters.trade_filters = { filters: { price: { option: s.currency, max: num(s.price)! } } };
  for (const [id, value] of Object.entries(s.properties ?? {})) {
    const spec = catalog.config.properties?.[id];
    if (!spec) throw Error('Неизвестный параметр предмета.');
    const min = num(value.min),
      max = num(value.max);
    if (min === null && max === null) continue;
    const bounds = { ...(min !== null && { min }), ...(max !== null && { max }) };
    if (spec.section === 'stats') {
      q.stats.push({ type: 'and', filters: [{ id: spec.key, value: bounds, disabled: false }] });
    } else {
      const section = (q.filters[spec.section] ??= { filters: {} });
      section.filters[spec.key] = bounds;
    }
  }
  for (const [i, g] of s.groups.entries()) {
    const type = g.type;
    const filters = g.rows.map((r) => {
      const m = catalog.stats[r.id],
        value: Value = {};
      if (type === 'weight') value.weight = num(r.w)! * (m.inverted ? -1 : 1);
      if (r.lo !== '') value[m.inverted ? 'max' : 'min'] = num(r.lo)! * (m.inverted ? -1 : 1);
      if (r.hi !== '') value[m.inverted ? 'min' : 'max'] = num(r.hi)! * (m.inverted ? -1 : 1);
      return { id: m.tradeId, value, disabled: false };
    });
    if (!filters.length) continue;
    const group: TradeGroup = { type, filters };
    if (type !== 'and') {
      const min = type === 'count' ? num(g.count) : a.info[i].min,
        max = num(type === 'count' ? g.countMax : g.max);
      if (min !== null || max !== null)
        group.value = { ...(min === null ? {} : { min }), ...(max === null ? {} : { max }) };
    }
    q.stats.push(group);
  }
  if (!q.stats.length) q.stats.push({ type: 'and', filters: [] });
  return q;
}
export async function encode(catalog: Catalog, s: State) {
  const str = JSON.stringify(query(catalog, s));
  const stream = new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  return (
    'https://pathofexile2.com/trade/search/poe2/' +
    encodeURIComponent(s.league.trim()) +
    '/' +
    btoa(String.fromCharCode(...bytes))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')
  );
}
export async function decode(catalogs: Catalog[], url: string) {
  const u = new URL(url.trim());
  if (
    u.protocol !== 'https:' ||
    ![
      'pathofexile.com',
      'www.pathofexile.com',
      'ru.pathofexile.com',
      'pathofexile2.com',
      'www.pathofexile2.com',
    ].includes(u.hostname)
  )
    throw Error('Нужна ссылка с сайта Path of Exile.');
  const p = u.pathname.match(/^\/(?:ru\/trade|trade2?)\/search\/poe2\/([^/]+)(?:\/([^/]+))?\/?$/);
  if (!p) throw Error('Нужна ссылка на поиск предметов PoE 2.');
  const league = decodeURIComponent(p[1]);
  let raw = u.searchParams.get('q') || p[2] || '';
  if (raw.length > 65000) throw Error('Слишком длинная ссылка.');
  if (!raw.startsWith('{')) {
    if (!raw.startsWith('H4sI'))
      throw Error(
        'В этой ссылке нет настроек. Скопируйте длинный адрес с фильтрами из строки браузера Trade.',
      );
    const bytes = Uint8Array.from(atob(raw.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    let reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    let data = new TextDecoder();
    raw = '';
    for (;;) {
      let x = await reader.read();
      if (x.done) break;
      raw += data.decode(x.value, { stream: true });
      if (raw.length > 200000) {
        reader.cancel();
        throw Error('Слишком большой запрос.');
      }
    }
    raw += data.decode();
  }
  const obj = JSON.parse(raw),
    q = obj.query || obj;
  function check(ok: unknown, why: string): asserts ok {
    if (!ok) throw Error('Импорт не поддерживает ' + why + '. Текущий запрос сохранён.');
  }
  function keys(o: Record<string, unknown>, allowed: string[]) {
    for (let k of Object.keys(o || {})) check(allowed.includes(k) || o[k] == null, 'поле «' + k + '»');
  }
  keys(q, ['type', 'filters', 'stats', 'status', 'name', 'term']);
  check(!q.name && !q.term, 'поиск по имени');
  const f = q.filters || {};
  const t = f.type_filters?.filters || {},
    tr = f.trade_filters?.filters || {},
    mi = f.misc_filters?.filters || {};
  const name = q.type?.option || q.type;
  const matches = catalogs.filter(
    ({ config }) =>
      (!t.category ||
        [
          config.tradeCategory,
          ...(config.aliases ?? []),
          ...Object.values(config.tradeFamilies ?? {}).map((f) => f.category),
        ].includes(t.category.option)) &&
      (name ? config.bases.some((b) => b.name === name) : !!t.category),
  );
  check(matches.length === 1, 'эту категорию или базу предмета');
  const catalog = matches[0],
    { config } = catalog,
    s = blank(config);
  s.groups = [];
  s.league = league;
  const base = config.bases.find((b) => b.name === name);
  const subtype = Object.entries(config.tradeFamilies ?? {}).find(
    ([, v]) => v.category === t.category?.option,
  )?.[0];
  check(!base || !subtype || base.family === subtype, 'сочетание базы и категории');
  s.base = base?.id ?? '';
  s.family = base?.family ?? subtype ?? s.family;
  s.status = q.status?.option || 'available';
  check(Object.hasOwn(statuses, s.status), 'этот статус');
  const properties = Object.entries(config.properties ?? {});
  for (const v of Object.values(f) as { disabled?: boolean }[]) check(!v?.disabled, 'отключённые секции');
  const sections: Record<string, string[]> = {
    type_filters: ['category', 'rarity'],
    trade_filters: ['price'],
    misc_filters: ['corrupted'],
  };
  if (config.groupByRequirements) {
    sections.req_filters = [...attributes];
    const req = f.req_filters?.filters;
    if (req && Object.keys(req).length) {
      for (const k of attributes) {
        const v = req[k];
        if (v == null) continue;
        keys(v, ['min', 'max']);
        if (v.min == null && v.max == null && typeof v === 'object') continue;
        check(!base, 'одновременный выбор базы и группы требований');
        check(
          (v.min === 1 && v.max == null) || (v.max === 0 && v.min == null),
          'произвольные границы требований к характеристикам',
        );
        (s.requirements ??= {})[k] = v.min === 1 ? 'required' : 'excluded';
      }
    }
  }
  for (const [id, { section, key }] of properties) {
    if (section === 'stats') continue;
    (sections[section] ??= []).push(key);
    const value = f[section]?.filters?.[key];
    if (!value) continue;
    keys(value, ['min', 'max']);
    check(
      Object.values(value).every((n) => Number.isFinite(n)),
      'нечисловые значения',
    );
    (s.properties ??= {})[id] = value;
  }
  // Trade can express a single Waystone tier as either a type or a range.
  if (base?.mapTier) {
    const { min, max } = s.properties?.mapTier ?? {};
    check(
      (num(min) ?? -Infinity) <= base.mapTier && (num(max) ?? Infinity) >= base.mapTier,
      'конфликт тира и базы карты',
    );
    s.base = '';
    (s.properties ??= {}).mapTier = { min: base.mapTier, max: base.mapTier };
  }
  keys(f, Object.keys(sections));
  for (const [section, allowed] of Object.entries(sections)) keys(f[section]?.filters, allowed);
  keys(tr.price, ['max', 'option']);
  s.rarity = t.rarity?.option || '';
  s.corrupt = String(mi.corrupted?.option ?? '');
  check(['', 'true', 'false'].includes(s.corrupt), 'этот тип осквернения');
  s.price = tr.price?.max ?? '';
  s.currency = tr.price?.option || 'divine';
  check(Object.hasOwn(currencies, s.currency) && (!tr.price || s.price !== ''), 'данный фильтр цены');

  const readVal = (n: unknown) => {
    if (n == null) return '';
    check(typeof n === 'number' && Number.isFinite(n), 'нечисловые значения');
    return n;
  };
  s.price = readVal(tr.price?.max);
  for (let g of q.stats || []) {
    if (!g.filters?.length) continue;
    check(!g.disabled && Object.hasOwn(modes, g.type), 'эту комбинацию групп');
    const used = new Set(),
      part = group(g.type);
    keys(g.value, g.type === 'and' ? [] : ['min', 'max']);
    if (g.type === 'count') {
      part.count = readVal(g.value?.min);
      part.countMax = readVal(g.value?.max);
      if (part.count === '' && part.countMax === '') part.count = 1;
    }
    if (g.type === 'weight') {
      part.min = readVal(g.value?.min);
      part.max = readVal(g.value?.max);
    }
    for (let x of g.filters) {
      const property = properties.find(([, p]) => p.section === 'stats' && p.key === x.id);
      if (property) {
        const [id] = property;
        check(g.type === 'and' && !x.disabled && !s.properties?.[id], 'комбинацию фильтров Атласа');
        keys(x.value, ['min', 'max']);
        const min = readVal(x.value?.min),
          max = readVal(x.value?.max);
        check(min !== '' || max !== '', 'фильтр без границ');
        (s.properties ??= {})[id] = { ...(min !== '' && { min }), ...(max !== '' && { max }) };
        continue;
      }
      const retired = retiredStat(config, x.id);
      check(!retired, 'свойство «' + retired + '»');
      const id = currentStatId(config, x.id);
      const m = Object.hasOwn(catalog.stats, id) ? catalog.stats[id] : undefined;
      check(
        m && !m.blocked && !x.disabled && !used.has(id),
        'отключённый, повторный или неизвестный фильтр ' + String(x.id),
      );
      used.add(id);
      let v = x.value || {};
      keys(v, ['min', 'max', 'weight']);
      check(g.type !== 'weight' || m.min !== null, 'вес для свойства без числа');
      let r = row(m.id, g.type === 'weight' ? Number(readVal(v.weight ?? 1)) * (m.inverted ? -1 : 1) : 1);
      r.lo = readVal(m.inverted ? v.max : v.min);
      r.hi = readVal(m.inverted ? v.min : v.max);
      if (m.inverted) {
        if (r.lo !== '') r.lo = -Number(r.lo);
        if (r.hi !== '') r.hi = -Number(r.hi);
      }
      part.rows.push(r);
    }
    if (part.rows.length) s.groups.push(part);
  }
  if (!s.groups.length) s.groups.push(group('and'));
  if (!s.base && !config.tradeFamilies) {
    const family = Object.keys(config.families).find((family) =>
      allRows(s).every((r) => available(catalog, catalog.stats[r.id], { ...s, family })),
    );
    if (family) s.family = family;
  }
  const a = analysis(catalog, s);
  if (a.errors.length) throw Error(a.errors[0]);
  return s;
}
