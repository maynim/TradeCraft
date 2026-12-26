// PoB's ModMap is a configuration panel for combat simulation. Read the actual
// spawn weights and linked rewards from the game export instead.
const rewards = {
  'map_map_item_drop_chance_+%_final_from_map': 'map_bonus',
  'map_monster_potency_+%_final_from_map': 'map_monster_potency',
  'map_number_of_magic_and_rare_packs_+%_final_and_rare_monster_modifiers_chance_+%_final_from_map':
    'map_monster_rarity',
  'map_item_drop_rarity_+%_final_from_map': 'map_item_rarity',
  'map_pack_size_+%_final_from_map': 'map_pack_size',
};
export function atlasSources(bases, mods, bindings) {
  const values = Object.values(bases);
  const stones = values.filter((b) => b.item_class === 'Map' && /^Waystone \(Tier \d+\)$/.test(b.name));
  const tablets = values.filter((b) => b.item_class === 'TowerAugmentation');
  const files = { AtlasWaystones: {}, AtlasTablets: {} };
  const names = [...stones, ...tablets].map((b) => b.name);
  const seen = new Set();
  for (const [id, mod] of Object.entries(mods)) {
    const tablet = mod.domain === 'tablet';
    // Preserved Vertebrae stopped dropping in 0.4.0. Their old Waystone
    // affixes still have positive spawn weights in the desecrated domain.
    if (!tablet && mod.domain !== 'area') continue;
    if (!['prefix', 'suffix'].includes(mod.generation_type)) continue;
    const pool = tablet ? tablets : stones;
    const matches = pool.filter((b) => mod.spawn_weights.find((w) => b.tags.includes(w.tag))?.weight > 0);
    if (!matches.length) continue;
    const key = tablet ? id : id.replace(/\d+$/, '');
    const hashes = bindings[key];
    const text = mod.text.replace(/\[(?:[^\]|]+\|)?([^\]]+)\]/g, '$1');
    const lines = text.split('\n');
    // Trade indexes the difficulty lines separately. The rest contribute to map totals.
    if (!tablet) {
      const start = lines.findIndex((s) => s.includes('more Waystones found in Area'));
      if (start < 1) throw Error('Review Waystone bonuses on ' + id);
      lines.splice(start);
    }
    if (hashes?.length !== lines.length || mod.groups.length !== 1)
      throw Error('Review Atlas Trade mapping for ' + id);
    seen.add(key);
    const tradeHashes = {};
    for (const [i, line] of lines.entries()) {
      // RePoE orders penalties by their signed values. The shared parser expects
      // increasing magnitudes except for a literal minus sign before a range.
      const value = line.replace(/(?<!-)\((\d+)-(\d+)\)/g, (part, lo, hi) =>
        +lo > +hi ? '(' + hi + '-' + lo + ')' : part,
      );
      tradeHashes[hashes[i]] = [value];
    }
    const tiers = matches.map((b) => Number(b.name.match(/\d+/)?.[0]));
    const mapTiers =
      !tablet && matches.length !== stones.length ? [Math.min(...tiers), Math.max(...tiers)] : undefined;
    if (mapTiers && mapTiers[1] - mapTiers[0] + 1 !== matches.length)
      throw Error('Discontinuous Waystone tiers for ' + id);
    const weightKey =
      tablet && matches.length !== tablets.length ? matches.map((b) => b.name) : [tablet ? 'tablet' : 'map'];
    const file = tablet ? files.AtlasTablets : files.AtlasWaystones;
    file[id] = {
      group: mod.groups[0],
      type: mod.generation_type === 'prefix' ? 'Prefix' : 'Suffix',
      affix: mod.name,
      level: mod.required_level,
      weightKey,
      weightVal: weightKey.map(() => 1),
      modTags: mod.implicit_tags.filter((t) => !t.endsWith('_mod')),
      ...(mapTiers && { mapTiers }),
      ...(tablet
        ? {}
        : {
            rewards: Object.fromEntries(
              mod.stats.filter((s) => rewards[s.id]).map((s) => [rewards[s.id], s.min]),
            ),
          }),
      tradeHashes,
    };
  }
  for (const key of Object.keys(bindings))
    if (!seen.has(key)) throw Error('Review missing Atlas modifier ' + key);
  return { files, names };
}
