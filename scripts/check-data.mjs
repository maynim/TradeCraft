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

async function check() {
  let count = 0;
  for (const file of manifest.files) {
    const path = file.replace(/^Bases_/, 'Bases/') + '.json';
    const response = await fetch(new URL(path, manifest.source), { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw Error(path + ' HTTP ' + response.status);
    const diff = changes(read('raw/' + file), await response.json());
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
  const { files, names } = atlasSources(
    await gameData('base_items'),
    await gameData('mods'),
    read('overrides/atlas'),
  );
  const known = ['waystones', 'tablets'].flatMap((id) => read('categories/' + id).bases.map((b) => b.name));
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
