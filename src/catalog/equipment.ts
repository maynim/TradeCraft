import type { Category, Property } from './model';

const defence = {
  armour: { section: 'equipment_filters', key: 'ar', label: 'Броня' },
  evasion: { section: 'equipment_filters', key: 'ev', label: 'Уклонение' },
  energyShield: { section: 'equipment_filters', key: 'es', label: 'Энерг. щит' },
  ward: { section: 'equipment_filters', key: 'ward', label: 'Рунический барьер' },
};

const damage = {
  dps: { section: 'equipment_filters', key: 'dps', label: 'Общий DPS', decimal: true },
  physicalDps: { section: 'equipment_filters', key: 'pdps', label: 'Физический DPS', decimal: true },
  elementalDps: { section: 'equipment_filters', key: 'edps', label: 'Стихийный DPS', decimal: true },
  attackSpeed: { section: 'equipment_filters', key: 'aps', label: 'Атак в секунду', decimal: true },
  criticalChance: { section: 'equipment_filters', key: 'crit', label: 'Шанс крита, %', decimal: true },
};

export function equipmentProperties(kind: NonNullable<Category['equipment']>): Record<string, Property> {
  return {
    itemLevel: { section: 'type_filters', key: 'ilvl', label: 'Уровень предмета' },
    quality: { section: 'type_filters', key: 'quality', label: 'Качество, %' },
    ...(kind === 'defence' ? defence : kind === 'damage' ? damage : {}),
  };
}

export const isTotal = (p: Property) => p.section === 'equipment_filters';
