// Equipment system: slots, rarities, affixes, generation, upgrading
import type { BaseStats } from './data';

export type Slot = 'weapon' | 'helm' | 'armor' | 'boots' | 'trinket';
export const SLOTS: Slot[] = ['weapon', 'helm', 'armor', 'boots', 'trinket'];

export type StatKey = 'might' | 'hp' | 'armor' | 'regen' | 'speed' | 'cdr' | 'area' | 'magnet' | 'xp' | 'crit' | 'gold' | 'critdmg';
export const STAT_KEYS: StatKey[] = ['might', 'hp', 'armor', 'regen', 'speed', 'cdr', 'area', 'magnet', 'xp', 'crit', 'gold', 'critdmg'];

export interface StatInfo {
  label: string;
  base: number; // value of a common-rarity secondary affix
  kind: 'pct' | 'flat';
}
export const STAT_INFO: Record<StatKey, StatInfo> = {
  might: { label: 'Might', base: 0.05, kind: 'pct' },
  hp: { label: 'Max Health', base: 0.06, kind: 'pct' },
  armor: { label: 'Armor', base: 0.8, kind: 'flat' },
  regen: { label: 'Regeneration', base: 0.25, kind: 'flat' },
  speed: { label: 'Move Speed', base: 0.04, kind: 'pct' },
  cdr: { label: 'Cooldown Reduction', base: 0.03, kind: 'pct' },
  area: { label: 'Area', base: 0.04, kind: 'pct' },
  magnet: { label: 'Pickup Range', base: 12, kind: 'flat' },
  xp: { label: 'Experience', base: 0.05, kind: 'pct' },
  crit: { label: 'Crit Chance', base: 0.02, kind: 'pct' },
  gold: { label: 'Gold Find', base: 0.06, kind: 'pct' },
  critdmg: { label: 'Crit Damage', base: 0.08, kind: 'pct' },
};

export interface SlotInfo {
  name: string;
  icon: string;
  primary: StatKey;
  bases: { name: string; icon: string }[];
}
export const SLOT_INFO: Record<Slot, SlotInfo> = {
  weapon: {
    name: 'Weapon', icon: 'sword', primary: 'might',
    bases: [
      { name: 'Sword', icon: 'sword' }, { name: 'Wand', icon: 'wand' }, { name: 'Dagger', icon: 'knife' },
      { name: 'Bow', icon: 'target' }, { name: 'Mace', icon: 'hammer' }, { name: 'Spear', icon: 'spear' },
    ],
  },
  helm: {
    name: 'Helm', icon: 'hardhat', primary: 'hp',
    bases: [{ name: 'Helm', icon: 'hardhat' }, { name: 'Hood', icon: 'hardhat' }, { name: 'Crown', icon: 'crown' }, { name: 'Circlet', icon: 'crown' }],
  },
  armor: {
    name: 'Armor', icon: 'shirt', primary: 'armor',
    bases: [{ name: 'Plate', icon: 'shield' }, { name: 'Robe', icon: 'shirt' }, { name: 'Vest', icon: 'shirt' }, { name: 'Mail', icon: 'shield' }, { name: 'Cloak', icon: 'shirt' }],
  },
  boots: {
    name: 'Boots', icon: 'boot', primary: 'speed',
    bases: [{ name: 'Boots', icon: 'boot' }, { name: 'Greaves', icon: 'boot' }, { name: 'Sandals', icon: 'boot' }, { name: 'Treads', icon: 'boot' }],
  },
  trinket: {
    name: 'Trinket', icon: 'gem', primary: 'crit',
    bases: [{ name: 'Amulet', icon: 'gem' }, { name: 'Ring', icon: 'ring' }, { name: 'Charm', icon: 'clover' }, { name: 'Talisman', icon: 'eye' }, { name: 'Idol', icon: 'gem' }],
  },
};

export interface RarityInfo {
  name: string;
  color: string;
  mult: number;
  affixes: [number, number]; // secondary affix count range
  weight: number;
  scrap: number;
}
export const RARITIES: RarityInfo[] = [
  { name: 'Common', color: '#c8ccd8', mult: 1, affixes: [0, 1], weight: 60, scrap: 1 },
  { name: 'Uncommon', color: '#5fe07a', mult: 1.25, affixes: [1, 2], weight: 26, scrap: 3 },
  { name: 'Rare', color: '#4cb4ff', mult: 1.6, affixes: [2, 3], weight: 10, scrap: 8 },
  { name: 'Epic', color: '#c070ff', mult: 2.1, affixes: [3, 3], weight: 3.2, scrap: 20 },
  { name: 'Legendary', color: '#ffa01e', mult: 2.8, affixes: [3, 4], weight: 0.8, scrap: 60 },
];

export const MAX_ITEM_LEVEL = 10;
const UP_PER_LEVEL = 0.15;

export interface ItemStat {
  k: StatKey;
  v: number;
}
export interface Item {
  id: string;
  slot: Slot;
  rarity: number;
  name: string;
  base: string;
  icon: string;
  level: number;
  stats: ItemStat[]; // first entry is the primary stat
  found: number;
}

const PREFIX: string[][] = [
  ['Worn', 'Plain', 'Rusty', 'Battered', 'Simple'],
  ['Sturdy', 'Fine', 'Polished', 'Hardy', 'Tempered'],
  ['Runed', 'Gleaming', 'Blessed', 'Keen', 'Gilded'],
  ['Arcane', 'Cursed', 'Voidtouched', 'Ancient', 'Infernal'],
  ['Celestial', 'Dragonbone', 'Phoenix', 'Eternal', 'Godforged'],
];
const SUFFIX: Record<StatKey, string> = {
  might: 'of Might', hp: 'of Vitality', armor: 'of the Bulwark', regen: 'of Renewal', speed: 'of the Wind', cdr: 'of Haste',
  area: 'of Reach', magnet: 'of Attraction', xp: 'of Wisdom', crit: 'of Fortune', gold: 'of Greed', critdmg: 'of Ruin',
};

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
function pickOne<T>(a: T[]): T {
  return a[Math.floor(Math.random() * a.length)];
}
function roundVal(k: StatKey, v: number): number {
  if (k === 'magnet') return Math.max(1, Math.round(v));
  if (k === 'armor' || k === 'regen') return Math.round(v * 10) / 10;
  return Math.round(v * 1000) / 1000;
}

export interface GenOpts {
  slot?: Slot;
  minRarity?: number;
  time?: number;
  luck?: number;
  boss?: boolean;
  elite?: boolean;
}

export function generateItem(o: GenOpts = {}): Item {
  const slot = o.slot ?? pickOne(SLOTS);
  const info = SLOT_INFO[slot];
  const time = o.time ?? 0;
  const weights = RARITIES.map((r, i) => {
    if (i < (o.minRarity ?? 0)) return 0;
    let w = r.weight;
    if (i >= 2) w *= 1 + time / 240 + (o.luck ?? 0) * 3;
    if (o.boss && i >= 3) w *= 3;
    return w;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  let rarity = 0;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) { rarity = i; break; }
  }
  const R = RARITIES[rarity];
  const base = pickOne(info.bases);
  const stats: ItemStat[] = [{ k: info.primary, v: roundVal(info.primary, STAT_INFO[info.primary].base * R.mult * 1.4 * rnd(0.88, 1.12)) }];
  const pool = STAT_KEYS.filter((k) => k !== info.primary);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const n = R.affixes[0] + Math.floor(Math.random() * (R.affixes[1] - R.affixes[0] + 1));
  for (let i = 0; i < n; i++) {
    const k = pool[i];
    stats.push({ k, v: roundVal(k, STAT_INFO[k].base * R.mult * rnd(0.85, 1.15)) });
  }
  let name = `${pickOne(PREFIX[rarity])} ${base.name}`;
  if (rarity >= 2) name += ` ${SUFFIX[stats[stats.length > 1 ? 1 : 0].k]}`;
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    slot, rarity, name, base: base.name, icon: base.icon, level: 0, stats, found: Date.now(),
  };
}

export function statValue(item: Item, st: ItemStat): number {
  return st.v * (1 + UP_PER_LEVEL * item.level);
}

export function fmtStat(k: StatKey, v: number): string {
  const info = STAT_INFO[k];
  if (info.kind === 'pct') {
    const p = v * 100;
    return `${k === 'cdr' ? '-' : '+'}${p >= 10 ? p.toFixed(0) : p.toFixed(1)}%`;
  }
  if (k === 'magnet') return `+${Math.round(v)}`;
  if (k === 'regen') return `+${v.toFixed(2)}/s`;
  return `+${v.toFixed(1)}`;
}

export function itemPower(item: Item): number {
  let p = 0;
  for (const st of item.stats) p += statValue(item, st) / STAT_INFO[st.k].base;
  return Math.round(p * 10) / 10;
}

export function upgradeCost(item: Item): { gold: number; scrap: number } | null {
  if (item.level >= MAX_ITEM_LEVEL) return null;
  return {
    gold: Math.round((25 + 30 * item.level) * (1 + 0.5 * item.rarity)),
    scrap: Math.round((1 + item.level) * (1 + item.rarity * 0.8)),
  };
}

export function salvageValue(item: Item): number {
  return Math.max(1, Math.round(RARITIES[item.rarity].scrap * (1 + item.level * 0.6)));
}

export function aggregateGear(items: Item[]): Record<StatKey, number> {
  const g = {} as Record<StatKey, number>;
  for (const k of STAT_KEYS) g[k] = 0;
  for (const it of items) for (const st of it.stats) g[st.k] += statValue(it, st);
  return g;
}

export function applyGear(s: BaseStats, g: Record<StatKey, number>) {
  s.might += g.might;
  s.maxHp *= 1 + g.hp;
  s.armor += g.armor;
  s.regen += g.regen;
  s.speed *= 1 + g.speed;
  s.cooldown *= 1 - Math.min(0.4, g.cdr);
  s.area += g.area;
  s.magnet += g.magnet;
  s.growth += g.xp;
  s.luck += g.crit;
  s.greed += g.gold;
  s.critDmg += g.critdmg;
}
