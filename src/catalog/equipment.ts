import type { Category, DefenceStat, Property } from './model';
import type { Selection } from '../engine/model';

const defence = {
  armour: { section: 'equipment_filters', key: 'ar', label: 'Броня' },
  evasion: { section: 'equipment_filters', key: 'ev', label: 'Уклонение' },
  energyShield: { section: 'equipment_filters', key: 'es', label: 'Энерг. щит' },
  ward: { section: 'equipment_filters', key: 'ward', label: 'Рунический барьер' },
  blockChance: { section: 'equipment_filters', key: 'block', label: 'Шанс блока, %' },
};

const damage = {
  dps: { section: 'equipment_filters', key: 'dps', label: 'Общий DPS', decimal: true },
  physicalDps: { section: 'equipment_filters', key: 'pdps', label: 'Физический DPS', decimal: true },
  elementalDps: { section: 'equipment_filters', key: 'edps', label: 'Стихийный DPS', decimal: true },
  attackSpeed: { section: 'equipment_filters', key: 'aps', label: 'Атак в секунду', decimal: true },
  criticalChance: { section: 'equipment_filters', key: 'crit', label: 'Шанс крита, %', decimal: true },
};

export function equipmentProperties(
  kind: NonNullable<Category['equipment']>,
  stats: DefenceStat[] = ['armour', 'evasion', 'energyShield', 'ward'],
): Record<string, Property> {
  return {
    itemLevel: { section: 'type_filters', key: 'ilvl', label: 'Уровень предмета' },
    quality: { section: 'type_filters', key: 'quality', label: 'Качество, %' },
    ...(kind === 'defence'
      ? Object.fromEntries(stats.map((id) => [id, defence[id]]))
      : kind === 'damage'
        ? damage
        : {}),
  };
}

export const isTotal = (p: Property) =>
  p.section === 'equipment_filters' || p.section === 'map_filters' || p.section === 'stats';

export function familyDefences(c: Category, s: Selection): readonly string[] | undefined {
  if (!c.tradeFamilies) return;
  const family = (s.base && c.bases.find((b) => b.id === s.base)?.family) || s.family;
  return c.tradeFamilies[family]?.defenceStats;
}
