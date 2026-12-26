import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { pathToFileURL } from 'node:url';
import { atlasSources } from './atlas.mjs';

const read = (file) =>
  JSON.parse(readFileSync(new URL('../data/' + file + '.json', import.meta.url), 'utf8'));
const manifest = read('manifest');
const records = (data) =>
  Array.isArray(data)
    ? Object.fromEntries(data.flatMap((group) => group.entries.map((entry) => [entry.id, entry])))
    : data;
export function changes(previous, latest) {
  const before = records(previous),
    after = records(latest);
  const changes = [];
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (!Object.hasOwn(before, key)) changes.push('+ ' + key);
    else if (!Object.hasOwn(after, key)) changes.push('- ' + key);
    else if (!isDeepStrictEqual(before[key], after[key])) {
      const fields = new Set([...Object.keys(before[key]), ...Object.keys(after[key])]);
      const edited = [...fields].filter((k) => !isDeepStrictEqual(before[key][k], after[key][k]));
      changes.push('~ ' + key + ' (' + edited.join(', ') + ')');
    }
  }
  return changes;
}

// The PoB export can keep a base or a modifier after its game record changes.
// Check the independent game export too. Guaranteed crafts, implicits and
// other zero-weight effects are intentionally outside the natural pool.
export function unavailableRecords(configs, pools, bases, mods) {
  const released = new Set(
    Object.values(bases)
      .filter((b) => b.release_state === 'released')
      .map((b) => b.name),
  );
  const issues = new Set();
  for (const config of configs) {
    for (const base of config.bases) {
      if (!released.has(base.name)) issues.add(config.id + ' · нет доступной базы ' + base.name);
    }
  }
  for (const [file, pool] of Object.entries(pools)) {
    for (const [id, mod] of Object.entries(pool)) {
      if (mod.weightVal.some((w) => w > 0) && !mods[id]?.spawn_weights.some((w) => w.weight > 0))
        issues.add(file + ' · нет положительного веса ' + id);
    }
  }
  return [...issues];
}

async function check() {
  let count = 0;
  const pools = {};
  for (const file of manifest.files) {
    const path = file.replace(/^Bases_/, 'Bases/') + '.json';
    const response = await fetch(new URL(path, manifest.source), { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw Error(path + ' HTTP ' + response.status);
    const snapshot = read('raw/' + file);
    if (file.startsWith('Mod')) pools[file] = snapshot;
    const diff = changes(snapshot, await response.json());
    console.log(file + ' · ' + diff.length);
    for (const entry of diff) console.log('  ' + entry);
    count += diff.length;
  }
  const gameData = async (name) => {
    const response = await fetch(new URL(name + '.json', manifest.atlas.source), {
      signal: AbortSignal.timeout(60000),
    });
    if (!response.ok) throw Error(name + ' HTTP ' + response.status);
    return response.json();
  };
  const bases = await gameData('base_items');
  const mods = await gameData('mods');
  const configs = read('categories/index').map((id) => read('categories/' + id));
  const unavailable = unavailableRecords(configs, pools, bases, mods);
  console.log('Доступность баз и свойств · ' + unavailable.length);
  for (const issue of unavailable) console.log('  ' + issue);
  count += unavailable.length;
  const { files, names } = atlasSources(bases, mods, read('overrides/atlas'));
  const known = configs
    .filter((c) => ['waystones', 'tablets'].includes(c.id))
    .flatMap((c) => c.bases.map((b) => b.name));
  if (!isDeepStrictEqual(known.sort(), names.sort())) throw Error('Изменились базы Атласа.');
  for (const file of manifest.atlas.files) {
    const diff = changes(read('raw/' + file), files[file]);
    console.log(file + ' · ' + diff.length);
    for (const entry of diff) console.log('  ' + entry);
    count += diff.length;
  }
  if (count) {
    console.error('RePoE отличается от снимка ' + manifest.date + '. Изменено записей ' + count + '.');
    process.exitCode = 1;
  } else console.log('Данные совпадают с RePoE. Снимок от ' + manifest.date + '.');
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  check().catch((err) => {
    console.error('Проверка не завершена.', err);
    process.exitCode = 2;
  });
