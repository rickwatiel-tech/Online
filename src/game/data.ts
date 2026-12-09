// Static game data: classes, rebirth forms, weapons, passives, enemies, shop

export interface BaseStats {
  maxHp: number;
  speed: number;
  might: number;
  area: number;
  cooldown: number;
  projSpeed: number;
  duration: number;
  amount: number;
  armor: number;
  regen: number;
  magnet: number;
  growth: number;
  luck: number; // crit chance
  greed: number;
  critDmg: number; // crit damage multiplier
  dodge: number;
  resist: number; // damage reduction fraction
  lifesteal: number; // chance on kill to heal
  thorns: number;
  knockback: number;
  pierce: number;
  ultCd: number;
  // attribute-driven (see ATTRS / applyAttrs)
  phys: number; // physical damage multiplier
  magic: number; // magical / elemental damage multiplier
  support: number; // support-skill power multiplier
  block: number; // chance to halve incoming damage
  doubleCrit: number; // chance a crit deals double crit damage
  healMul: number; // healing received multiplier bonus
  xpGain: number; // experience gain bonus
  find: number; // item rarity bonus
}

export const DEFAULT_STATS: BaseStats = {
  maxHp: 100,
  speed: 140,
  might: 1,
  area: 1,
  cooldown: 1,
  projSpeed: 1,
  duration: 1,
  amount: 0,
  armor: 0,
  regen: 0,
  magnet: 70,
  growth: 1,
  luck: 0.05,
  greed: 1,
  critDmg: 2,
  dodge: 0,
  resist: 0,
  lifesteal: 0,
  thorns: 0,
  knockback: 1,
  pierce: 0,
  ultCd: 1,
  phys: 1,
  magic: 1,
  support: 1,
  block: 0,
  doubleCrit: 0,
  healMul: 0,
  xpGain: 0,
  find: 0,
};

// ---------- Attributes ----------
// Seven core attributes. Per-point effects are deliberately tiny — end-game
// characters bank thousands of points across rebirths.

export type AttrId = 'str' | 'agi' | 'con' | 'lck' | 'int' | 'wis' | 'cha';

export interface AttrDef {
  id: AttrId;
  name: string;
  short: string;
  icon: string;
  color: string;
  desc: string;
  per: string; // "per point" summary shown in UI
}

export const ATTR_ORDER: AttrId[] = ['str', 'agi', 'con', 'lck', 'int', 'wis', 'cha'];

export const ATTRS: Record<AttrId, AttrDef> = {
  str: { id: 'str', name: 'Power', short: 'STR', icon: 'sword', color: '#ff7a5c', desc: 'Increases physical attack damage.', per: '+0.05% physical damage' },
  agi: { id: 'agi', name: 'Alacrity', short: 'AGI', icon: 'wind', color: '#7fe3ff', desc: 'Improves physical accuracy, evasion, critical hit chance and blocking.', per: '+0.015% crit / dodge / block' },
  con: { id: 'con', name: 'Health', short: 'CON', icon: 'heart', color: '#ff6a8a', desc: 'Increases maximum HP, physical defense and health recovery.', per: '+0.5 HP, +0.025 armor, +0.008 HP/s' },
  lck: { id: 'lck', name: 'Luck', short: 'LCK', icon: 'clover', color: '#7dff8a', desc: 'Improves accuracy, double critical hit chance and item find.', per: '+0.01% crit, +0.015% double crit, +0.02% item find' },
  int: { id: 'int', name: 'Knowledge', short: 'INT', icon: 'bookopen', color: '#b09aff', desc: 'Increases magical and elemental attack damage.', per: '+0.05% magical damage' },
  wis: { id: 'wis', name: 'Wisdom', short: 'WIS', icon: 'crown', color: '#ffd166', desc: 'Improves magical resistance, status resistance, healing effectiveness and experience bonuses.', per: '+0.03% resist, +0.1% healing, +0.03% XP' },
  cha: { id: 'cha', name: 'Charisma', short: 'CHA', icon: 'sparkle', color: '#ff9ad8', desc: 'Cooldowns, skill effect duration and power of support skills.', per: '-0.015% cooldowns, +0.03% duration, +0.05% support' },
};

export type AttrLevels = Partial<Record<AttrId, number>>;

// Apply attribute levels onto stats. Effects are small and additive/multiplied
// exactly as described in ATTRS.per.
export function applyAttrs(s: BaseStats, attrs: AttrLevels) {
  const g = (id: AttrId) => attrs[id] || 0;
  s.phys += 0.0005 * g('str');
  s.magic += 0.0005 * g('int');
  s.luck += 0.00015 * g('agi') + 0.0001 * g('lck');
  s.dodge += 0.00015 * g('agi');
  s.block += 0.00015 * g('agi');
  s.doubleCrit += 0.00015 * g('lck');
  s.find += 0.0002 * g('lck');
  s.maxHp += 0.5 * g('con');
  s.armor += 0.025 * g('con');
  s.regen += 0.008 * g('con');
  s.resist += 0.0003 * g('wis');
  s.healMul += 0.001 * g('wis');
  s.xpGain += 0.0003 * g('wis');
  s.cooldown *= 1 - 0.00015 * g('cha');
  s.duration *= 1 + 0.0003 * g('cha');
  s.support += 0.0005 * g('cha');
}

export type BaseClassId = 'squire' | 'mage' | 'thief' | 'archer' | 'priest' | 'summoner';
export const CLASS_ORDER: BaseClassId[] = ['squire', 'mage', 'thief', 'archer', 'priest', 'summoner'];

export type Adorn =
  | 'none'
  | 'wings_gold'
  | 'wings_dark'
  | 'halo'
  | 'horns'
  | 'flames'
  | 'runes'
  | 'shadow'
  | 'wisps'
  | 'feather';

export type PerkId =
  | 'none'
  | 'aegis'
  | 'rage'
  | 'ignite'
  | 'overload'
  | 'execute'
  | 'shadowstep'
  | 'twinquiver'
  | 'deadeye'
  | 'benediction'
  | 'purge';

export interface Palette {
  main: string;
  sub: string;
  accent: string;
  glow: string;
  skin: string;
}

export interface ClassDef {
  id: BaseClassId;
  name: string;
  role: string;
  desc: string;
  base: Partial<BaseStats>;
  start: string;
  pool: string[];
  ult: { id: string; name: string; desc: string; cd: number };
  branches: [string, string];
}

export interface FormDef {
  id: string;
  cls: BaseClassId;
  tier: 0 | 1;
  name: string;
  title: string;
  desc: string;
  perk: { id: PerkId; name: string; desc: string };
  palette: Palette;
  adorn: Adorn;
  mul: Partial<BaseStats>;
  add: Partial<BaseStats>;
  start: string[];
  pool: string[];
}

export const CLASSES: Record<BaseClassId, ClassDef> = {
  squire: {
    id: 'squire',
    name: 'Squire',
    role: 'Frontline Warrior',
    desc: 'A sturdy young knight-in-training. Swings a blade in wide arcs and shrugs off blows with a shield.',
    base: { maxHp: 140, speed: 134, armor: 2, regen: 0.3 },
    start: 'slash',
    pool: ['slash', 'shield', 'slam', 'lance', 'banner'],
    ult: { id: 'bladestorm', name: 'Bladestorm', desc: 'Become a whirlwind of steel — invulnerable while you shred everything around you.', cd: 42 },
    branches: ['paladin', 'berserker'],
  },
  mage: {
    id: 'mage',
    name: 'Mage',
    role: 'Elemental Master',
    desc: 'A fragile apprentice wielding raw elemental magic. Devastating area damage at a distance.',
    base: { maxHp: 90, speed: 136, might: 1.12, area: 1.08, cooldown: 0.96 },
    start: 'fireball',
    pool: ['fireball', 'lightning', 'frost', 'arcane', 'blackhole'],
    ult: { id: 'meteorstorm', name: 'Meteor Storm', desc: 'Call down a barrage of burning meteors across the battlefield.', cd: 46 },
    branches: ['pyromancer', 'stormcaller'],
  },
  thief: {
    id: 'thief',
    name: 'Thief',
    role: 'Agile Assassin',
    desc: 'Fast, sneaky and deadly. Throws blades in volleys and strikes lucky critical hits.',
    base: { maxHp: 100, speed: 164, luck: 0.14, cooldown: 0.96 },
    start: 'dagger',
    pool: ['dagger', 'shuriken', 'poison', 'chakram', 'knifestorm'],
    ult: { id: 'shadowdance', name: 'Shadow Dance', desc: 'Vanish and blink between foes, carving X-shaped slashes through the horde.', cd: 40 },
    branches: ['assassin', 'phantom'],
  },
  archer: {
    id: 'archer',
    name: 'Archer',
    role: 'Precision Ranger',
    desc: 'A keen-eyed marksman. Fast projectiles pierce through enemy lines from afar.',
    base: { maxHp: 105, speed: 150, projSpeed: 1.15, luck: 0.08 },
    start: 'arrow',
    pool: ['arrow', 'rain', 'trap', 'exparrow', 'roots'],
    ult: { id: 'barrage', name: 'Arrow Barrage', desc: 'Unleash three radial volleys of piercing arrows in every direction.', cd: 40 },
    branches: ['ranger', 'sharpshooter'],
  },
  priest: {
    id: 'priest',
    name: 'Priest',
    role: 'Divine Healer',
    desc: 'A devout healer who smites the unholy with pillars of light and mends her own wounds.',
    base: { maxHp: 115, speed: 138, regen: 0.9, growth: 1.1, magnet: 85 },
    start: 'smite',
    pool: ['smite', 'aura', 'tome', 'cross', 'lightwave'],
    ult: { id: 'judgement', name: 'Divine Judgement', desc: 'Heal half your life and rain holy pillars upon the damned.', cd: 50 },
    branches: ['bishop', 'inquisitor'],
  },
  summoner: {
    id: 'summoner',
    name: 'Summoner',
    role: 'Spirit Conjurer',
    desc: 'A mystic who bonds with beasts. Her familiars fight for her while she channels arcane support from the rear.',
    base: { maxHp: 104, speed: 132, might: 1.05, area: 1.06, cooldown: 0.98 },
    start: 'summon',
    pool: ['summon', 'foxfire', 'golem', 'griffin', 'packlead'],
    ult: { id: 'stampede', name: 'Beast Stampede', desc: 'Your beasts surge into a frenzied stampede — twice as fast and twice as fierce for a short time.', cd: 44 },
    branches: ['beastcaller', 'spirittamer'],
  },
};

const F = (f: FormDef) => f;

export const FORMS: Record<string, FormDef> = {
  squire: F({
    id: 'squire', cls: 'squire', tier: 0, name: 'Squire', title: 'Novice of the Blade',
    desc: 'Where every knight begins.',
    perk: { id: 'none', name: 'Determination', desc: 'No special perk — reborn forms unlock powerful perks.' },
    palette: { main: '#9fb4d4', sub: '#c0392b', accent: '#f2c14e', glow: '#7fb0ff', skin: '#f3cfa6' },
    adorn: 'none', mul: {}, add: {}, start: ['slash'], pool: ['slash', 'shield', 'slam', 'lance', 'banner'],
  }),
  paladin: F({
    id: 'paladin', cls: 'squire', tier: 1, name: 'Paladin', title: 'Radiant Bulwark',
    desc: 'Reborn in holy light. A near-unbreakable tank who answers every wound with a shockwave of faith.',
    perk: { id: 'aegis', name: 'Aegis of Dawn', desc: 'When hit, unleash a holy shockwave that damages and pushes enemies away.' },
    palette: { main: '#f4ecd8', sub: '#3a78e0', accent: '#ffd54a', glow: '#ffe9a0', skin: '#f3cfa6' },
    adorn: 'wings_gold', mul: { maxHp: 1.35, speed: 0.97 }, add: { armor: 3, regen: 0.4 },
    start: ['slash', 'hammer'], pool: ['slash', 'shield', 'slam', 'hammer'],
  }),
  berserker: F({
    id: 'berserker', cls: 'squire', tier: 1, name: 'Berserker', title: 'Crimson Fury',
    desc: 'Reborn in blood and rage. The closer to death, the harder every blow lands.',
    perk: { id: 'rage', name: 'Blood Rage', desc: 'Up to +70% damage as your health drops. Landing hits heals a little.' },
    palette: { main: '#7a5646', sub: '#b3202a', accent: '#ff6b3d', glow: '#ff4d3a', skin: '#e8b48a' },
    adorn: 'horns', mul: { might: 1.2, speed: 1.06, maxHp: 1.1 }, add: { luck: 0.05 },
    start: ['slash', 'whirl'], pool: ['slash', 'shield', 'slam', 'whirl'],
  }),

  mage: F({
    id: 'mage', cls: 'mage', tier: 0, name: 'Mage', title: 'Apprentice of the Arcane',
    desc: 'A spark of power waiting to blaze.',
    perk: { id: 'none', name: 'Curiosity', desc: 'No special perk — reborn forms unlock powerful perks.' },
    palette: { main: '#6a5bd8', sub: '#2f2780', accent: '#ffd166', glow: '#9a86ff', skin: '#f3cfa6' },
    adorn: 'none', mul: {}, add: {}, start: ['fireball'], pool: ['fireball', 'lightning', 'frost', 'arcane', 'blackhole'],
  }),
  pyromancer: F({
    id: 'pyromancer', cls: 'mage', tier: 1, name: 'Pyromancer', title: 'Lord of Embers',
    desc: 'Reborn in fire. Everything he touches smolders, and the sky rains meteors.',
    perk: { id: 'ignite', name: 'Living Flame', desc: '30% of your hits set enemies ablaze, burning them for heavy damage over time.' },
    palette: { main: '#d6452f', sub: '#5a1410', accent: '#ffb347', glow: '#ff7a2f', skin: '#f3cfa6' },
    adorn: 'flames', mul: { might: 1.25, area: 1.12 }, add: {},
    start: ['fireball', 'meteor'], pool: ['fireball', 'lightning', 'frost', 'meteor'],
  }),
  stormcaller: F({
    id: 'stormcaller', cls: 'mage', tier: 1, name: 'Stormcaller', title: 'Voice of Thunder',
    desc: 'Reborn in tempest. Lightning arcs between foes and thunder falls without end.',
    perk: { id: 'overload', name: 'Overload', desc: '18% of your hits discharge a chain of lightning into nearby enemies.' },
    palette: { main: '#2f78da', sub: '#182a66', accent: '#eaf8ff', glow: '#7fd3ff', skin: '#f3cfa6' },
    adorn: 'runes', mul: { cooldown: 0.9, speed: 1.05 }, add: { projSpeed: 0.1 },
    start: ['fireball', 'thunder'], pool: ['fireball', 'lightning', 'frost', 'thunder'],
  }),

  thief: F({
    id: 'thief', cls: 'thief', tier: 0, name: 'Thief', title: 'Street Rogue',
    desc: 'Quick fingers, quicker blades.',
    perk: { id: 'none', name: 'Light Fingers', desc: 'No special perk — reborn forms unlock powerful perks.' },
    palette: { main: '#3a4a63', sub: '#7a45b0', accent: '#d9dde8', glow: '#a99cff', skin: '#f3cfa6' },
    adorn: 'none', mul: {}, add: {}, start: ['dagger'], pool: ['dagger', 'shuriken', 'poison', 'chakram', 'knifestorm'],
  }),
  assassin: F({
    id: 'assassin', cls: 'thief', tier: 1, name: 'Assassin', title: 'Silent Death',
    desc: 'Reborn in shadow. Crits hit like a guillotine and the weak simply cease to exist.',
    perk: { id: 'execute', name: 'Coup de Grâce', desc: 'Crits deal triple damage. Non-boss enemies below 15% health are executed.' },
    palette: { main: '#22222f', sub: '#b3122e', accent: '#ff3b5c', glow: '#ff3b5c', skin: '#e8c4a0' },
    adorn: 'shadow', mul: { might: 1.15, speed: 1.05 }, add: { luck: 0.12 },
    start: ['dagger', 'phantom'], pool: ['dagger', 'shuriken', 'poison', 'phantom'],
  }),
  phantom: F({
    id: 'phantom', cls: 'thief', tier: 1, name: 'Phantom', title: 'Veil Walker',
    desc: 'Reborn between worlds. Half in shadow, half in smoke — attacks pass right through.',
    perk: { id: 'shadowstep', name: 'Shadow Step', desc: '22% chance to dodge any attack, leaving a ghostly afterimage.' },
    palette: { main: '#463380', sub: '#8d6bff', accent: '#e0c8ff', glow: '#b890ff', skin: '#e6d6f2' },
    adorn: 'wisps', mul: { speed: 1.12, cooldown: 0.94 }, add: { magnet: 20 },
    start: ['dagger', 'smoke'], pool: ['dagger', 'shuriken', 'poison', 'smoke'],
  }),

  archer: F({
    id: 'archer', cls: 'archer', tier: 0, name: 'Archer', title: 'Forest Scout',
    desc: 'Patience, aim, release.',
    perk: { id: 'none', name: 'Steady Hand', desc: 'No special perk — reborn forms unlock powerful perks.' },
    palette: { main: '#46995a', sub: '#7a4b25', accent: '#e8d28a', glow: '#8dff9a', skin: '#f3cfa6' },
    adorn: 'none', mul: {}, add: {}, start: ['arrow'], pool: ['arrow', 'rain', 'trap', 'exparrow', 'roots'],
  }),
  ranger: F({
    id: 'ranger', cls: 'archer', tier: 1, name: 'Ranger', title: 'Warden of the Wild',
    desc: 'Reborn with the forest. Fires more arrows than any foe can count, aided by a spirit hawk.',
    perk: { id: 'twinquiver', name: 'Twin Quiver', desc: '+1 projectile on every weapon.' },
    palette: { main: '#2f8a62', sub: '#8a5a2b', accent: '#b6ff8a', glow: '#7aff9a', skin: '#f3cfa6' },
    adorn: 'feather', mul: { speed: 1.05 }, add: { amount: 1 },
    start: ['arrow', 'hawk'], pool: ['arrow', 'rain', 'trap', 'hawk'],
  }),
  sharpshooter: F({
    id: 'sharpshooter', cls: 'archer', tier: 1, name: 'Sharpshooter', title: 'Eye of the Storm',
    desc: 'Reborn in focus. Every shot is a decision; every decision is a headshot.',
    perk: { id: 'deadeye', name: 'Deadeye', desc: 'All projectiles pierce +1 and deal +25% damage. Greatly increased crit chance.' },
    palette: { main: '#c9a24a', sub: '#4a3a2a', accent: '#7dffcf', glow: '#7dffcf', skin: '#ecc9a0' },
    adorn: 'runes', mul: { might: 1.15, projSpeed: 1.2 }, add: { luck: 0.18 },
    start: ['arrow', 'snipe'], pool: ['arrow', 'rain', 'trap', 'snipe'],
  }),

  priest: F({
    id: 'priest', cls: 'priest', tier: 0, name: 'Priest', title: 'Acolyte of Light',
    desc: 'Faith is the first weapon.',
    perk: { id: 'none', name: 'Faith', desc: 'No special perk — reborn forms unlock powerful perks.' },
    palette: { main: '#f2efe6', sub: '#d9a61e', accent: '#ffe27a', glow: '#fff0b0', skin: '#f3cfa6' },
    adorn: 'none', mul: {}, add: {}, start: ['smite'], pool: ['smite', 'aura', 'tome', 'cross', 'lightwave'],
  }),
  bishop: F({
    id: 'bishop', cls: 'priest', tier: 1, name: 'Bishop', title: 'Shepherd of Souls',
    desc: 'Reborn in grace. Heals tirelessly and blankets the ground in sacred sanctuaries.',
    perk: { id: 'benediction', name: 'Benediction', desc: 'Level-ups heal 30% of your life. +1.5 life regeneration.' },
    palette: { main: '#fff8e2', sub: '#b894ff', accent: '#ffe27a', glow: '#ffe9a0', skin: '#f3cfa6' },
    adorn: 'halo', mul: { maxHp: 1.2, area: 1.1 }, add: { regen: 1.5, growth: 0.1 },
    start: ['smite', 'sanctuary'], pool: ['smite', 'aura', 'tome', 'sanctuary'],
  }),
  inquisitor: F({
    id: 'inquisitor', cls: 'priest', tier: 1, name: 'Inquisitor', title: 'Hand of Wrath',
    desc: 'Reborn in zeal. Mercy is a luxury; purification comes by holy fire.',
    perk: { id: 'purge', name: 'Purge', desc: '15% of slain enemies detonate in holy fire, harming those nearby.' },
    palette: { main: '#8a2430', sub: '#2b0f14', accent: '#ffa64a', glow: '#ffa24a', skin: '#ecc9a0' },
    adorn: 'wings_dark', mul: { might: 1.22, speed: 1.04 }, add: { luck: 0.06 },
    start: ['smite', 'cross'], pool: ['smite', 'aura', 'tome', 'cross'],
  }),

  summoner: F({
    id: 'summoner', cls: 'summoner', tier: 0, name: 'Summoner', title: 'Keeper of Beasts',
    desc: 'A whisper in the wilds answers her call.',
    perk: { id: 'none', name: 'Wild Bond', desc: 'No special perk — reborn forms unlock powerful perks.' },
    palette: { main: '#8a63d2', sub: '#3b2a66', accent: '#c9a6ff', glow: '#7fe0ff', skin: '#f3cfa6' },
    adorn: 'none', mul: {}, add: {}, start: ['summon'], pool: ['summon', 'foxfire', 'golem', 'griffin', 'packlead'],
  }),
  beastcaller: F({
    id: 'beastcaller', cls: 'summoner', tier: 1, name: 'Beastmaster', title: 'Alpha of the Wild',
    desc: 'Reborn as one of the pack. Her beasts strike harder and the bond breeds more of them.',
    perk: { id: 'twinquiver', name: 'Wild Pack', desc: '+1 projectile on every weapon — your beasts attack in greater numbers.' },
    palette: { main: '#e8d9b8', sub: '#8a6a3a', accent: '#ffd98a', glow: '#ffe9a0', skin: '#f3cfa6' },
    adorn: 'wings_gold', mul: { might: 1.18, maxHp: 1.12 }, add: { armor: 1 },
    start: ['summon', 'arrow'], pool: ['summon', 'fireball', 'frost', 'arrow'],
  }),
  spirittamer: F({
    id: 'spirittamer', cls: 'summoner', tier: 1, name: 'Spiritcaller', title: 'Veil Sovereign',
    desc: 'Reborn between worlds. Fallen foes burst into vengeful spirits that scour the battlefield.',
    perk: { id: 'purge', name: 'Spirit Rupture', desc: '15% of slain enemies detonate in spectral fire, harming those nearby.' },
    palette: { main: '#6b2fb3', sub: '#2a1145', accent: '#c77dff', glow: '#b388ff', skin: '#f3cfa6' },
    adorn: 'flames', mul: { might: 1.22, area: 1.14 }, add: {},
    start: ['summon', 'frost'], pool: ['summon', 'fireball', 'frost', 'rain'],
  }),
};

// every form can learn its class's whole weapon pool plus its signature weapons
for (const f of Object.values(FORMS)) {
  const base = CLASSES[f.cls].pool;
  f.pool = [...base, ...f.start.filter((id) => !base.includes(id))];
}

export function classForms(cls: BaseClassId): FormDef[] {
  const c = CLASSES[cls];
  return [FORMS[cls], FORMS[c.branches[0]], FORMS[c.branches[1]]];
}

// ---------- Weapons ----------

export type GrowthCode = 'dmg' | 'amt' | 'cd' | 'area' | 'pierce' | 'speed' | 'dur';

export type PetKind = 'wolf' | 'fox' | 'golem' | 'griffin';

export interface WeaponDef {
  id: string;
  name: string;
  desc: string;
  kind: string;
  color: string;
  color2: string;
  icon: string;
  dmg: number;
  cd: number;
  amount: number;
  area: number;
  speed: number;
  dur: number;
  pierce: number;
  pet?: PetKind; // Summon-kind weapons: which pet they call
  growth: GrowthCode[]; // levels 2..7 ; level 8 is awakening
}

const W = (w: WeaponDef) => w;

// Which attribute scales each weapon's damage: Power (STR) for physical,
// Knowledge (INT) for magic/elemental, Charisma (CHA) for support skills.
export type WeaponPower = 'phys' | 'magic' | 'support';
const MAGIC_WEAPONS = new Set(['fireball', 'lightning', 'frost', 'meteor', 'thunder', 'arcane', 'blackhole', 'smite', 'tome', 'cross', 'lightwave', 'halo', 'summon', 'phantom', 'roots', 'foxfire', 'golem', 'griffin']);
const SUPPORT_WEAPONS = new Set(['banner', 'aura', 'sanctuary', 'packlead']);
export function weaponPower(id: string): WeaponPower {
  if (MAGIC_WEAPONS.has(id)) return 'magic';
  if (SUPPORT_WEAPONS.has(id)) return 'support';
  return 'phys';
}
export const WEAPONS: Record<string, WeaponDef> = {
  slash: W({ id: 'slash', name: 'Crescent Slash', desc: 'Sweeps a wide blade arc at the nearest foe, then swings back.', kind: 'Melee', color: '#dff0ff', color2: '#4f9dff', icon: 'sword', dmg: 17, cd: 1.45, amount: 1, area: 105, speed: 0, dur: 0, pierce: 0, growth: ['dmg', 'area', 'amt', 'cd', 'dmg', 'area'] }),
  shield: W({ id: 'shield', name: 'Guardian Shield', desc: 'Spectral shields orbit you, battering foes on contact.', kind: 'Orbit', color: '#b6dcff', color2: '#3b6fd8', icon: 'shield', dmg: 10, cd: 1.6, amount: 2, area: 82, speed: 3.2, dur: 4, pierce: 0, growth: ['amt', 'dmg', 'dur', 'amt', 'area', 'dmg'] }),
  slam: W({ id: 'slam', name: 'Earthbreaker', desc: 'Smash the ground, sending a stunning shockwave outward.', kind: 'Nova', color: '#ffd9a0', color2: '#b8742a', icon: 'hammer', dmg: 24, cd: 3.4, amount: 1, area: 125, speed: 0, dur: 0, pierce: 0, growth: ['dmg', 'area', 'cd', 'amt', 'dmg', 'area'] }),
  hammer: W({ id: 'hammer', name: 'Judgement Hammer', desc: 'Hurl a blessed hammer that returns to your hand, smiting all in its path.', kind: 'Boomerang', color: '#fff0a0', color2: '#ffb02e', icon: 'hammer2', dmg: 26, cd: 2.3, amount: 1, area: 1, speed: 400, dur: 0, pierce: 99, growth: ['dmg', 'amt', 'area', 'cd', 'dmg', 'speed'] }),
  whirl: W({ id: 'whirl', name: 'Crimson Whirlwind', desc: 'Spin in a vortex of blades that tears through everything near you.', kind: 'Spin', color: '#ffb0a0', color2: '#d1202e', icon: 'tornado', dmg: 9, cd: 4.4, amount: 3, area: 88, speed: 0, dur: 2.4, pierce: 0, growth: ['dmg', 'area', 'dur', 'amt', 'cd', 'dmg'] }),

  summon: W({ id: 'summon', name: 'Beast Bond', desc: 'Summons loyal wolves that hunt and fight beside you. The bond deepens with each level — more wolves, fiercer bites.', kind: 'Summon', color: '#c9a6ff', color2: '#7fe0ff', icon: 'paw', dmg: 15, cd: 1.4, amount: 2, area: 1, speed: 380, dur: 0, pierce: 0, pet: 'wolf', growth: ['amt', 'dmg', 'cd', 'dmg', 'amt', 'area'] }),
  foxfire: W({ id: 'foxfire', name: 'Foxfire Familiar', desc: 'Summons blazing fox spirits that spit bolts of foxfire at your enemies.', kind: 'Summon', color: '#bfe9ff', color2: '#4f9dff', icon: 'flame', dmg: 13, cd: 1.7, amount: 2, area: 1, speed: 360, dur: 0, pierce: 0, pet: 'fox', growth: ['amt', 'dmg', 'cd', 'dmg', 'amt', 'area'] }),
  golem: W({ id: 'golem', name: 'Stone Golem', desc: 'Summons a mighty stone golem that pounds the ground in shattering quakes.', kind: 'Summon', color: '#bfe0ff', color2: '#6a86ff', icon: 'mountain', dmg: 24, cd: 2.2, amount: 1, area: 72, speed: 300, dur: 0, pierce: 0, pet: 'golem', growth: ['dmg', 'amt', 'cd', 'dmg', 'amt', 'area'] }),
  griffin: W({ id: 'griffin', name: 'Sky Griffin', desc: 'Summons griffins that strafe the battlefield, raking enemies with tri-feather volleys.', kind: 'Summon', color: '#fff3c4', color2: '#ffb02e', icon: 'bird', dmg: 17, cd: 2.0, amount: 1, area: 1, speed: 380, dur: 0, pierce: 0, pet: 'griffin', growth: ['amt', 'dmg', 'cd', 'dmg', 'amt', 'area'] }),
  packlead: W({ id: 'packlead', name: "Pack Leader's Cry", desc: 'Your battle cry drives every pet into a frenzy — +50% attack speed and damage for a short time.', kind: 'Support', color: '#ffd9a0', color2: '#ff7a1a', icon: 'flag', dmg: 0, cd: 9, amount: 0, area: 160, speed: 0, dur: 5, pierce: 0, growth: ['dur', 'cd', 'dur', 'cd', 'dur', 'area'] }),
  fireball: W({ id: 'fireball', name: 'Fireball', desc: 'Hurls a blazing orb that explodes on impact.', kind: 'Projectile', color: '#ffd27a', color2: '#ff4d0a', icon: 'flame', dmg: 21, cd: 1.6, amount: 1, area: 54, speed: 330, dur: 0, pierce: 0, growth: ['dmg', 'amt', 'area', 'cd', 'dmg', 'amt'] }),
  lightning: W({ id: 'lightning', name: 'Chain Lightning', desc: 'A bolt leaps from foe to foe, stunning each.', kind: 'Chain', color: '#e6f4ff', color2: '#6a86ff', icon: 'zap', dmg: 19, cd: 1.9, amount: 1, area: 150, speed: 0, dur: 0, pierce: 3, growth: ['dmg', 'pierce', 'amt', 'cd', 'pierce', 'dmg'] }),
  frost: W({ id: 'frost', name: 'Frost Nova', desc: 'An icy burst chills and slows everything around you.', kind: 'Nova', color: '#d4f8ff', color2: '#46b4ff', icon: 'snowflake', dmg: 13, cd: 3.1, amount: 1, area: 118, speed: 0, dur: 2, pierce: 0, growth: ['dmg', 'area', 'dur', 'cd', 'dmg', 'area'] }),
  meteor: W({ id: 'meteor', name: 'Meteor', desc: 'Call a flaming meteor down on your enemies.', kind: 'Targeted', color: '#ffb060', color2: '#c81e00', icon: 'meteor', dmg: 58, cd: 4.2, amount: 1, area: 80, speed: 0, dur: 0, pierce: 0, growth: ['dmg', 'amt', 'area', 'cd', 'amt', 'dmg'] }),
  thunder: W({ id: 'thunder', name: 'Thunderstrike', desc: 'Lightning crashes from the heavens onto random foes.', kind: 'Targeted', color: '#fff8b0', color2: '#7a5cff', icon: 'cloudzap', dmg: 30, cd: 2.4, amount: 2, area: 46, speed: 0, dur: 0, pierce: 0, growth: ['dmg', 'amt', 'area', 'cd', 'amt', 'dmg'] }),

  dagger: W({ id: 'dagger', name: 'Throwing Knives', desc: 'Throws a fan of swift knives.', kind: 'Projectile', color: '#f2f6ff', color2: '#8aa0c8', icon: 'knife', dmg: 9, cd: 0.9, amount: 2, area: 1, speed: 580, dur: 0, pierce: 1, growth: ['amt', 'dmg', 'cd', 'pierce', 'amt', 'dmg'] }),
  shuriken: W({ id: 'shuriken', name: 'Ricochet Star', desc: 'A razor star that bounces between enemies.', kind: 'Projectile', color: '#e0e0f8', color2: '#7b5cff', icon: 'star', dmg: 14, cd: 1.7, amount: 1, area: 1, speed: 430, dur: 0, pierce: 3, growth: ['pierce', 'dmg', 'amt', 'cd', 'pierce', 'dmg'] }),
  poison: W({ id: 'poison', name: 'Venom Flask', desc: 'Lobs a flask that leaves a toxic, slowing pool.', kind: 'Zone', color: '#b5ff7a', color2: '#2f9e18', icon: 'flask', dmg: 6, cd: 3.6, amount: 1, area: 64, speed: 0, dur: 3.6, pierce: 0, growth: ['dmg', 'area', 'dur', 'amt', 'dmg', 'cd'] }),
  phantom: W({ id: 'phantom', name: 'Phantom Slash', desc: 'Instantly rend several random foes with spectral X-slashes.', kind: 'Instant', color: '#f1ddff', color2: '#7a2fd0', icon: 'swords', dmg: 25, cd: 2.6, amount: 3, area: 60, speed: 0, dur: 0, pierce: 0, growth: ['amt', 'dmg', 'cd', 'amt', 'area', 'dmg'] }),
  smoke: W({ id: 'smoke', name: 'Smoke Veil', desc: 'A smoke cloud that damages and heavily slows enemies inside.', kind: 'Zone', color: '#d6cfe6', color2: '#5a4680', icon: 'cloud', dmg: 6, cd: 5, amount: 1, area: 108, speed: 0, dur: 3.2, pierce: 0, growth: ['dmg', 'area', 'dur', 'cd', 'dmg', 'area'] }),

  arrow: W({ id: 'arrow', name: 'Piercing Arrow', desc: 'Looses a fast arrow that skewers multiple foes.', kind: 'Projectile', color: '#f3ffe0', color2: '#6cc04a', icon: 'arrow', dmg: 12, cd: 1.0, amount: 1, area: 1, speed: 660, dur: 0, pierce: 2, growth: ['amt', 'dmg', 'pierce', 'cd', 'amt', 'dmg'] }),
  rain: W({ id: 'rain', name: 'Arrow Rain', desc: 'A volley falls from the sky, shredding a target area.', kind: 'Zone', color: '#d4ffa8', color2: '#4aa83a', icon: 'cloudrain', dmg: 7, cd: 4.0, amount: 1, area: 86, speed: 0, dur: 2.4, pierce: 0, growth: ['dmg', 'area', 'dur', 'amt', 'dmg', 'cd'] }),
  trap: W({ id: 'trap', name: 'Blast Trap', desc: 'Lay snare traps that detonate when enemies draw near.', kind: 'Zone', color: '#ffd88a', color2: '#b36b1a', icon: 'bomb', dmg: 42, cd: 3.2, amount: 1, area: 72, speed: 0, dur: 9, pierce: 0, growth: ['dmg', 'amt', 'area', 'cd', 'amt', 'dmg'] }),
  hawk: W({ id: 'hawk', name: 'Spirit Hawk', desc: 'A spectral hawk hunts down enemies on its own.', kind: 'Homing', color: '#fff0c0', color2: '#e0902b', icon: 'bird', dmg: 16, cd: 2.4, amount: 1, area: 1, speed: 360, dur: 3, pierce: 3, growth: ['amt', 'dmg', 'pierce', 'cd', 'amt', 'dmg'] }),
  snipe: W({ id: 'snipe', name: 'Piercing Shot', desc: 'A focused beam targets the toughest foe and pierces everything.', kind: 'Beam', color: '#ffffff', color2: '#4dffc8', icon: 'crosshair', dmg: 68, cd: 2.8, amount: 1, area: 22, speed: 700, dur: 0, pierce: 99, growth: ['dmg', 'amt', 'cd', 'area', 'dmg', 'amt'] }),

  smite: W({ id: 'smite', name: 'Holy Smite', desc: 'Pillars of light descend on random enemies.', kind: 'Targeted', color: '#fff6c0', color2: '#ffc93c', icon: 'sun', dmg: 27, cd: 2.4, amount: 2, area: 50, speed: 0, dur: 0, pierce: 0, growth: ['dmg', 'amt', 'area', 'cd', 'amt', 'dmg'] }),
  aura: W({ id: 'aura', name: 'Sacred Pulse', desc: 'Pulses of holy energy hurt foes and heal you.', kind: 'Nova', color: '#fff3c0', color2: '#ffb347', icon: 'sparkles', dmg: 12, cd: 2.5, amount: 1, area: 140, speed: 0, dur: 0, pierce: 0, growth: ['dmg', 'area', 'cd', 'dmg', 'area', 'cd'] }),
  tome: W({ id: 'tome', name: 'Grimoire of Light', desc: 'Enchanted tomes circle you, searing foes with runes.', kind: 'Orbit', color: '#efe2ff', color2: '#8a5cff', icon: 'book', dmg: 12, cd: 1.6, amount: 2, area: 96, speed: 2.6, dur: 4.2, pierce: 0, growth: ['amt', 'dmg', 'dur', 'area', 'amt', 'dmg'] }),
  sanctuary: W({ id: 'sanctuary', name: 'Sanctuary', desc: 'Consecrates the ground — damages foes and heals you while inside.', kind: 'Zone', color: '#fff3c0', color2: '#ffd24a', icon: 'church', dmg: 10, cd: 7, amount: 1, area: 108, speed: 0, dur: 6, pierce: 0, growth: ['dmg', 'area', 'dur', 'cd', 'amt', 'dmg'] }),
  cross: W({ id: 'cross', name: 'Holy Cross', desc: 'Launch a colossal spinning cross that pulverizes lines of enemies.', kind: 'Projectile', color: '#fff6c8', color2: '#ffcc33', icon: 'cross', dmg: 32, cd: 3.0, amount: 1, area: 1, speed: 260, dur: 0, pierce: 9, growth: ['dmg', 'amt', 'area', 'cd', 'dmg', 'speed'] }),

  lance: W({ id: 'lance', name: 'Spear Thrust', desc: 'Lunge with a long spear, impaling every foe in a line.', kind: 'Melee', color: '#fff3d0', color2: '#ff9a3a', icon: 'spear', dmg: 22, cd: 1.7, amount: 1, area: 230, speed: 0, dur: 0, pierce: 99, growth: ['dmg', 'amt', 'area', 'cd', 'dmg', 'amt'] }),
  banner: W({ id: 'banner', name: 'Rally Banner', desc: 'Plant a war banner. You deal +25% damage near it and it sears nearby foes.', kind: 'Zone', color: '#ffd9a0', color2: '#d1202e', icon: 'flag', dmg: 6, cd: 9, amount: 1, area: 125, speed: 0, dur: 7, pierce: 0, growth: ['area', 'dur', 'dmg', 'cd', 'area', 'dmg'] }),
  arcane: W({ id: 'arcane', name: 'Arcane Missiles', desc: 'Looses a salvo of homing arcane bolts.', kind: 'Homing', color: '#f0e0ff', color2: '#9a5cff', icon: 'wand', dmg: 10, cd: 1.3, amount: 3, area: 1, speed: 380, dur: 2, pierce: 0, growth: ['amt', 'dmg', 'cd', 'amt', 'dmg', 'speed'] }),
  blackhole: W({ id: 'blackhole', name: 'Void Singularity', desc: 'Tear open a rift that drags foes in, then collapses in a blast.', kind: 'Zone', color: '#d6a8ff', color2: '#3a1480', icon: 'orbit', dmg: 7, cd: 8, amount: 1, area: 120, speed: 0, dur: 3.4, pierce: 0, growth: ['dmg', 'area', 'dur', 'cd', 'amt', 'dmg'] }),
  chakram: W({ id: 'chakram', name: 'Razor Chakram', desc: 'Hurl a spinning blade ring that slices through foes and returns.', kind: 'Boomerang', color: '#e8fff4', color2: '#3ae0b0', icon: 'chakram', dmg: 14, cd: 2.2, amount: 1, area: 1, speed: 440, dur: 0, pierce: 99, growth: ['dmg', 'amt', 'area', 'cd', 'dmg', 'speed'] }),
  knifestorm: W({ id: 'knifestorm', name: 'Knife Storm', desc: 'Explode outward in a ring of whirling knives.', kind: 'Projectile', color: '#ffffff', color2: '#b0b8d0', icon: 'knife', dmg: 8, cd: 3.6, amount: 8, area: 1, speed: 520, dur: 0, pierce: 1, growth: ['amt', 'dmg', 'cd', 'pierce', 'amt', 'dmg'] }),
  exparrow: W({ id: 'exparrow', name: 'Explosive Arrow', desc: 'A heavy arrow that detonates on impact.', kind: 'Projectile', color: '#ffe0a8', color2: '#ff7a1a', icon: 'target', dmg: 24, cd: 2.2, amount: 1, area: 62, speed: 600, dur: 0, pierce: 0, growth: ['dmg', 'amt', 'area', 'cd', 'dmg', 'amt'] }),
  roots: W({ id: 'roots', name: 'Entangling Roots', desc: 'Thorned vines erupt, snaring and shredding everything inside.', kind: 'Zone', color: '#b8ff8a', color2: '#2f8a2a', icon: 'sprout', dmg: 8, cd: 5, amount: 1, area: 100, speed: 0, dur: 3, pierce: 0, growth: ['dmg', 'area', 'dur', 'cd', 'amt', 'dmg'] }),
  lightwave: W({ id: 'lightwave', name: 'Wave of Light', desc: 'A radiant crescent sweeps forward, searing foes and mending you.', kind: 'Projectile', color: '#fffbe0', color2: '#ffd24a', icon: 'waves', dmg: 20, cd: 2.6, amount: 1, area: 1, speed: 300, dur: 0, pierce: 99, growth: ['dmg', 'amt', 'area', 'cd', 'dmg', 'speed'] }),
  halo: W({ id: 'halo', name: 'Halo Ring', desc: 'Sacred rings orbit you, burning anything they touch.', kind: 'Orbit', color: '#fff6c0', color2: '#ffc93c', icon: 'ring', dmg: 15, cd: 1.5, amount: 1, area: 130, speed: 2.2, dur: 5, pierce: 0, growth: ['dmg', 'amt', 'dur', 'area', 'amt', 'dmg'] }),
};

export const GROWTH_TEXT: Record<GrowthCode, string> = {
  dmg: '+20% damage',
  amt: '+1 amount',
  cd: '-12% cooldown',
  area: '+20% area',
  pierce: '+1 pierce / chain',
  speed: '+25% speed',
  dur: '+25% duration',
};
export const AWAKEN_TEXT = 'AWAKENED: +40% damage, +1 amount, +15% area';

export function weaponLevelText(def: WeaponDef, level: number): string {
  if (level <= 1) return def.desc;
  if (level >= 8) return AWAKEN_TEXT;
  return GROWTH_TEXT[def.growth[level - 2]];
}

// ---------- Passives ----------
// In-map passive choices grant ATTRIBUTE increases that last only for the
// current map (per design: passives never persist between runs).

export interface PassiveDef {
  id: string;
  attr: AttrId;
  name: string;
  desc: string;
  icon: string;
  max: number;
  apply: (s: BaseStats, lvl: number) => void;
  color: string;
}

const attrTraining = (attr: AttrId): PassiveDef => {
  const a = ATTRS[attr];
  return {
    id: 'p_' + attr,
    attr,
    name: a.name + ' Training',
    desc: '+' + 2 + ' ' + a.short + ' for this map (' + a.per + ' each)',
    icon: a.icon,
    max: 5,
    color: a.color,
    apply: (s, l) => applyAttrs(s, { [attr]: 2 * l }),
  };
};

export const PASSIVES: Record<string, PassiveDef> = {
  p_str: attrTraining('str'),
  p_agi: attrTraining('agi'),
  p_con: attrTraining('con'),
  p_lck: attrTraining('lck'),
  p_int: attrTraining('int'),
  p_wis: attrTraining('wis'),
  p_cha: attrTraining('cha'),
};

// ---------- Enemies ----------

export interface EnemyDef {
  id: string;
  name: string;
  hp: number;
  speed: number;
  dmg: number;
  r: number;
  xp: number;
  from: number; // seconds
  to: number;
  weight: number;
  ai: 'melee' | 'flyer' | 'ranged' | 'boss' | 'charger';
  boss?: boolean;
}

export const ENEMIES: Record<string, EnemyDef> = {
  // shared / legacy
  bat: { id: 'bat', name: 'Cave Bat', hp: 4, speed: 100, dmg: 5, r: 9, xp: 1, from: 0, to: 9999, weight: 6, ai: 'flyer' },
  slime: { id: 'slime', name: 'Slime', hp: 14, speed: 46, dmg: 6, r: 13, xp: 1, from: 0, to: 9999, weight: 5, ai: 'melee' },
  skeleton: { id: 'skeleton', name: 'Skeleton', hp: 24, speed: 62, dmg: 8, r: 12, xp: 2, from: 50, to: 9999, weight: 5, ai: 'melee' },
  ghost: { id: 'ghost', name: 'Wailing Ghost', hp: 20, speed: 74, dmg: 7, r: 12, xp: 2, from: 110, to: 9999, weight: 4, ai: 'flyer' },
  cultist: { id: 'cultist', name: 'Cultist', hp: 30, speed: 54, dmg: 9, r: 12, xp: 3, from: 170, to: 9999, weight: 3, ai: 'ranged' },
  orc: { id: 'orc', name: 'Orc Brute', hp: 84, speed: 56, dmg: 13, r: 17, xp: 5, from: 230, to: 9999, weight: 3.5, ai: 'melee' },
  imp: { id: 'imp', name: 'Fire Imp', hp: 26, speed: 128, dmg: 9, r: 11, xp: 3, from: 300, to: 9999, weight: 3, ai: 'charger' },
  golem: { id: 'golem', name: 'Stone Golem', hp: 380, speed: 38, dmg: 20, r: 27, xp: 18, from: 400, to: 9999, weight: 0.9, ai: 'melee' },
  // forest
  wolf: { id: 'wolf', name: 'Grey Wolf', hp: 26, speed: 118, dmg: 9, r: 13, xp: 2, from: 20, to: 9999, weight: 4, ai: 'charger' },
  shroom: { id: 'shroom', name: 'Spore Shroom', hp: 34, speed: 40, dmg: 8, r: 12, xp: 2, from: 0, to: 9999, weight: 4.5, ai: 'melee' },
  spider: { id: 'spider', name: 'Forest Spider', hp: 20, speed: 105, dmg: 7, r: 11, xp: 2, from: 40, to: 9999, weight: 4, ai: 'melee' },
  // tundra
  snowbat: { id: 'snowbat', name: 'Frost Bat', hp: 8, speed: 112, dmg: 7, r: 9, xp: 2, from: 0, to: 9999, weight: 5, ai: 'flyer' },
  iceslime: { id: 'iceslime', name: 'Ice Slime', hp: 22, speed: 52, dmg: 8, r: 13, xp: 2, from: 0, to: 9999, weight: 4.5, ai: 'melee' },
  frostwolf: { id: 'frostwolf', name: 'Frost Wolf', hp: 34, speed: 128, dmg: 11, r: 13, xp: 3, from: 40, to: 9999, weight: 4, ai: 'charger' },
  frostshade: { id: 'frostshade', name: 'Frost Shade', hp: 30, speed: 88, dmg: 10, r: 12, xp: 3, from: 90, to: 9999, weight: 4, ai: 'flyer' },
  yeti: { id: 'yeti', name: 'Yeti Brute', hp: 120, speed: 50, dmg: 16, r: 19, xp: 6, from: 160, to: 9999, weight: 2.5, ai: 'melee' },
  // ashlands
  cinderhound: { id: 'cinderhound', name: 'Cinder Hound', hp: 40, speed: 132, dmg: 12, r: 13, xp: 3, from: 0, to: 9999, weight: 5, ai: 'charger' },
  magmagolem: { id: 'magmagolem', name: 'Magma Golem', hp: 420, speed: 36, dmg: 22, r: 27, xp: 18, from: 200, to: 9999, weight: 1, ai: 'melee' },
  // crypt
  mummy: { id: 'mummy', name: 'Cursed Mummy', hp: 48, speed: 52, dmg: 11, r: 12, xp: 3, from: 0, to: 9999, weight: 5, ai: 'melee' },
  gargoyle: { id: 'gargoyle', name: 'Gargoyle', hp: 60, speed: 82, dmg: 12, r: 13, xp: 4, from: 60, to: 9999, weight: 4, ai: 'flyer' },
  bonespider: { id: 'bonespider', name: 'Bone Spider', hp: 36, speed: 108, dmg: 10, r: 11, xp: 3, from: 30, to: 9999, weight: 4.5, ai: 'melee' },
  // bosses
  slimeking: { id: 'slimeking', name: 'Slime King', hp: 1300, speed: 44, dmg: 14, r: 46, xp: 120, from: 0, to: 0, weight: 0, ai: 'boss', boss: true },
  treant: { id: 'treant', name: 'Grove Warden', hp: 4200, speed: 36, dmg: 20, r: 48, xp: 260, from: 0, to: 0, weight: 0, ai: 'boss', boss: true },
  icegiant: { id: 'icegiant', name: 'Ice Colossus', hp: 4200, speed: 42, dmg: 20, r: 50, xp: 240, from: 0, to: 0, weight: 0, ai: 'boss', boss: true },
  frostwraith: { id: 'frostwraith', name: 'Frost Wraith', hp: 5200, speed: 64, dmg: 22, r: 42, xp: 320, from: 0, to: 0, weight: 0, ai: 'boss', boss: true },
  magmatitan: { id: 'magmatitan', name: 'Magma Titan', hp: 6800, speed: 48, dmg: 24, r: 50, xp: 380, from: 0, to: 0, weight: 0, ai: 'boss', boss: true },
  demon: { id: 'demon', name: 'Infernal Overlord', hp: 6500, speed: 58, dmg: 22, r: 50, xp: 360, from: 0, to: 0, weight: 0, ai: 'boss', boss: true },
  colossus: { id: 'colossus', name: 'Bone Colossus', hp: 3800, speed: 40, dmg: 18, r: 52, xp: 220, from: 0, to: 0, weight: 0, ai: 'boss', boss: true },
  reaper: { id: 'reaper', name: 'The Reaper', hp: 13000, speed: 78, dmg: 30, r: 42, xp: 800, from: 0, to: 0, weight: 0, ai: 'boss', boss: true },
};

// ---------- Permanent shop ----------

export interface ShopDef {
  id: string;
  name: string;
  desc: string;
  max: number;
  cost: number;
  icon: string;
  apply: (s: BaseStats, lvl: number) => void;
}

export const SHOP: ShopDef[] = [
  { id: 's_range', name: 'Far Reach', desc: '+3% skill & attack range per level', max: 5, cost: 130, icon: 'eye', apply: (s, l) => { s.area += 0.03 * l; } },
  { id: 's_dodge', name: 'Evasion', desc: '+1% dodge chance per level', max: 5, cost: 150, icon: 'ghost', apply: (s, l) => { s.dodge += 0.01 * l; } },
  { id: 's_rarity', name: "Fortune's Favor", desc: '+5% item rarity per level', max: 5, cost: 170, icon: 'clover', apply: (s, l) => { s.find += 0.05 * l; } },
  { id: 's_bag', name: 'Extra Pockets', desc: '+8 inventory slots per level', max: 5, cost: 110, icon: 'wallet', apply: () => {} },
  { id: 's_block', name: 'Bulwark', desc: '+1.5% block chance per level', max: 5, cost: 160, icon: 'shield', apply: (s, l) => { s.block += 0.015 * l; } },
  { id: 's_reroll', name: 'Reroll', desc: '+1 level-up reroll per level', max: 3, cost: 180, icon: 'dice', apply: () => {} },
];

export function shopCost(def: ShopDef, level: number): number {
  return Math.round(def.cost * (1 + level * 0.9));
}

// ---------- Class mastery / rebirth ----------

export const MAX_RANK = 10;
export const MAX_STARS = 5;

export function rankCost(rank: number): number {
  return 50 + 30 * (rank - 1);
}
// cumulative xp needed for a given rank (rank 1 = 0)
export function rankXp(rank: number): number {
  let s = 0;
  for (let r = 1; r < rank; r++) s += rankCost(r);
  return s;
}
export const MAX_RANK_XP = rankXp(MAX_RANK);
export function rankFromXp(xp: number): number {
  let r = 1;
  while (r < MAX_RANK && xp >= rankXp(r + 1)) r++;
  return r;
}

export function rebirthCost(rebirths: number): number {
  return 600 + 450 * rebirths;
}
export function transcendCost(stars: number): number {
  return 1200 + 900 * stars;
}
