import type { Category, Source } from '../src/catalog/model';

export type WeaponSpec = Pick<
  Category,
  'id' | 'title' | 'tradeCategory' | 'icon' | 'allBases' | 'baseFile' | 'bases'
> & {
  profile: 'weapon';
  equipment: 'damage' | 'caster';
  weaponHands: 1 | 2;
};

const specialAlloys: Record<string, string> = {
  'weapon.crossbow': 'AlloyBallistaLimit1',
  'weapon.onemace': 'AlloyRetainGlory1',
  'weapon.twomace': 'AlloyRetainGlory1',
  'weapon.spear': 'AlloyMeleeStrikeRange1',
  'weapon.talisman': 'AlloyLightningDamageIgnites1',
  'weapon.warstaff': 'AlloyBellLimit1',
};

// Only crafts listed for the specific item class have zero-weight entries enabled.
function crafts({ tradeCategory, equipment, weaponHands }: WeaponSpec) {
  const two = weaponHands === 2;
  const sceptre = tradeCategory === 'weapon.sceptre';
  const extra = specialAlloys[tradeCategory];
  const ids = [
    ...(tradeCategory === 'weapon.trap' ? [] : ['EssenceAbyssPrefix', 'EssenceAbyssSuffix']),
    'AlloyMaximumRunicWardWeapon1',
    'AlloyEffectOfSocketedAugments1',
    ...(equipment === 'caster' ? ['AlloyMaximumElementalInfusions1'] : []),
  ];
  if (sceptre)
    ids.push(
      'EssenceAuraEffect1',
      'AlloyPuppeteerStacks1',
      'AlloyMinionDamagingAilmentMagnitude1',
      'AlloyPuppetMasterOnCommand',
    );
  else if (equipment === 'caster')
    ids.push(
      two ? 'EssenceSpellSkillLevel2HPrefix1' : 'EssenceSpellSkillLevel1HPrefix1',
      'EssenceVampireCorruptedBloodWithEmpoweredSpells1',
      two ? 'EssenceManaCostReduction2H' : 'EssenceManaCostReduction',
      two
        ? 'AlloyDamageAsExtraFireTwoHandWhileMissingRunicWard1'
        : 'AlloyDamageAsExtraFireWhileMissingRunicWard1',
      'AlloyExposureEffect1',
      'AlloySpellLevelManaHybrid1',
      two ? 'AlloyCastSpeedDamageAsExtraColdHybrid1' : 'AlloyCastSpeedDamageAsExtraColdHybridOneHand1',
      two ? 'AlloyNaturesArchon1' : 'AlloyElementalSkillLimit1',
    );
  else
    ids.push(
      ...['Physical', 'Fire', 'Cold', 'Lightning'].map(
        (type) => 'EssenceDamageasExtra' + type + (two ? '2H' : '1'),
      ),
      two ? 'EssenceAttackSkillLevel2H1' : 'EssenceAttackSkillLevel1H1',
      'EssenceOnslaughtonKill1',
      'EssenceVampireCorruptedBloodWithCriticalHits1',
      'AlloyAilmentMagnitude1',
      'AlloyAccuracyCritChanceHybrid1',
      'AlloyAttributeIncreasedLocalPhysicalDamageHybrid1',
      ...(extra ? [extra] : []),
    );
  return Object.fromEntries(ids.map((id) => [id, id.startsWith('Alloy') ? 'alloy' : 'essence']));
}

const damageRolls = [
  'explicit.stat_1940865751',
  'explicit.stat_1037193709',
  'explicit.stat_709508406',
  'explicit.stat_3336890334',
  'enchant.stat_2223678961',
  'enchant.stat_1037193709',
  'enchant.stat_709508406',
  'enchant.stat_3336890334',
];
const allyRolls = [
  'explicit.stat_2347036682',
  'explicit.stat_849987426',
  'explicit.stat_2854751904',
  'explicit.stat_1574590649',
];

export function weaponCategory(spec: WeaponSpec): Category {
  const { profile, ...config } = spec;
  const sceptre = config.tradeCategory === 'weapon.sceptre';
  const skills = config.bases.some((b) => b.grantedSkills?.length);
  const implicits = config.bases.some((b) => b.implicitMods?.length);
  const sources: Source[] = [
    {
      file: 'ModItem',
      kind: 'explicit',
      runes: { destruction: { name: "Thrud's Might", filter: 'rune.stat_1676950499' } },
      rareCrafts: crafts(spec),
    },
    { file: 'ModBloodmarked', kind: 'explicit', exclusive: 'Bloodmark', label: 'Bloodmark' },
  ];
  if (!sceptre)
    sources.push({ file: 'ModVeiled', kind: 'desecrated', exclusive: 'Lightless', rareOnly: true });
  if (implicits) sources.push({ file: 'ModItemExclusive', kind: 'implicit' });
  sources.push({
    file: 'ModCorrupted',
    upgradeFile: 'ModItemExclusive',
    upgradeAffix: 'Yaomac',
    kind: 'enchant',
    exclusive: 'Vaal',
    corrupted: true,
  });
  return {
    ...config,
    defaultBase: '',
    defaultRarity: 'rare',
    limits: { rare: { P: 3, S: 3 }, magic: { P: 1, S: 1 } },
    families: { regular: config.title },
    tiered: true,
    averageRolls: sceptre ? allyRolls : config.equipment === 'damage' ? damageRolls : [],
    tabs: {
      all: 'Все источники',
      base: 'Базовые',
      destruction: 'Сила Трада',
      ...(!sceptre && { D: 'Desecrated' }),
      Bloodmark: 'Bloodmark',
      ...(implicits && { I: 'Implicit' }),
      E: 'Corrupted',
      ...(skills && { skills: 'Умения' }),
      essence: 'Сущности',
      alloy: 'Сплавы',
    },
    sources,
  };
}
