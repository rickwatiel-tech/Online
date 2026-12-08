// Expedition maps: each has its own theme, weather, enemy roster, hazards and rewards.
// The town Wayfinder NPC lets the player choose which one to play.

export interface MapTheme {
  base: string; // ground base fill
  patches: string[]; // soft tonal patch colors
  dirt: [string, string]; // dirt patch gradient
  blades: [string, string, string]; // detail stroke tones
  tuft: string; // dark tuft stroke
  pebble: [string, string]; // pebble fills
  deco: 'flowers' | 'snow' | 'cracks' | 'moss';
  decoColors: string[];
  tint?: string; // optional snow/ash dusting overlay color
}

export interface MapAmbient {
  kind: 'fireflies' | 'snow' | 'embers' | 'spores';
  c1: string;
  c2: string;
}

export interface MapHazard {
  name: string;
  color: string;
  dmg: number;
  interval: number; // seconds between volleys
  count: number; // circles per volley
}

export interface MapDef {
  id: string;
  name: string;
  tag: string;
  desc: string;
  danger: number; // 1..4
  accent: string;
  rewardMul: number; // gold found
  xpMul: number; // class xp at end of run
  hpMul: number;
  dmgMul: number;
  spawnMul: number;
  eliteEvery: number; // seconds between elite spawns
  theme: MapTheme;
  tint: string; // screen multiply tint
  fog: string; // vignette rgb triple
  ambient: MapAmbient;
  hazard: MapHazard;
  props: [number, string][]; // prop thresholds, like PROP_THRESH
  enemies: Record<string, number>; // enemy id -> spawn weight
  rings: [number, string, number][]; // horde events: time, type, count
  bosses: [number, string][]; // boss events: time, boss id
}

export const FIRST_CLEAR_GOLD = 400;

export const MAP_ORDER = ['forest', 'tundra', 'ashlands', 'crypt'];

export const MAPS: Record<string, MapDef> = {
  forest: {
    id: 'forest',
    name: 'Whispering Forest',
    tag: 'Where every legend begins',
    desc: 'Moonlit glades teeming with slimes, bats and restless bones. A gentle start to a deadly night.',
    danger: 1,
    accent: '#7dff8a',
    rewardMul: 1,
    xpMul: 1,
    hpMul: 1,
    dmgMul: 1,
    spawnMul: 1,
    eliteEvery: 80,
    theme: {
      base: '#27301f',
      patches: ['#2f3826', '#20261a', '#333c27', '#2a301f', '#3c3c24', '#222a1c'],
      dirt: ['rgba(88,70,48,0.55)', 'rgba(74,58,40,0.25)'],
      blades: ['#3e4c34', '#2e3a28', '#525c3e'],
      tuft: 'rgba(22,28,18,0.7)',
      pebble: ['#6e7268', '#5c6058'],
      deco: 'flowers',
      decoColors: ['#b8a878', '#c8b890', '#a89878', '#c0c0a8', '#98a890'],
    },
    tint: '#c2c2c8',
    fog: '6,3,16',
    ambient: { kind: 'fireflies', c1: '#ffe9a0', c2: '#b6ff9a' },
    hazard: { name: 'TOXIC BLOOM', color: '#8aff5a', dmg: 9, interval: 52, count: 3 },
    props: [
      [0.2, 'pine'], [0.35, 'pine2'], [0.43, 'dead'], [0.52, 'tomb'], [0.57, 'ruin'], [0.63, 'tomb2'], [0.71, 'rock'],
      [0.81, 'bush'], [0.86, 'mush'], [0.9, 'bones'], [0.95, 'brazier'], [1.01, 'crystal'],
    ],
    enemies: { bat: 6, slime: 5, wolf: 4.5, shroom: 4, spider: 4 },
    rings: [
      [35, 'bat', 16], [130, 'slime', 14], [150, 'bat', 26], [240, 'wolf', 12],
      [300, 'spider', 18], [420, 'shroom', 16], [480, 'wolf', 16],
    ],
    bosses: [[180, 'slimeking'], [360, 'treant'], [540, 'slimeking'], [600, 'treant']],
  },

  tundra: {
    id: 'tundra',
    name: 'Frostveil Tundra',
    tag: 'The cold bites harder than teeth',
    desc: 'A frozen waste howling with specters and pale horrors. The dead here move faster — and guard richer spoils.',
    danger: 2,
    accent: '#8adcff',
    rewardMul: 1.25,
    xpMul: 1.2,
    hpMul: 1.25,
    dmgMul: 1.15,
    spawnMul: 1.1,
    eliteEvery: 72,
    theme: {
      base: '#2b2e34',
      patches: ['#343a42', '#22262c', '#3c444c', '#2c3238', '#465058', '#262a30'],
      dirt: ['rgba(74,78,86,0.5)', 'rgba(56,60,66,0.28)'],
      blades: ['#4c545c', '#3c444a', '#5c666e'],
      tuft: 'rgba(24,28,34,0.7)',
      pebble: ['#8a9098', '#747c84'],
      deco: 'snow',
      decoColors: ['#ffffff', '#d8ecff', '#bfe2ff'],
      tint: 'rgba(214,236,255,0.14)',
    },
    tint: '#d2e0f2',
    fog: '10,18,32',
    ambient: { kind: 'snow', c1: '#eaf6ff', c2: '#ffffff' },
    hazard: { name: 'FROST SHARDS', color: '#bfe9ff', dmg: 11, interval: 46, count: 3 },
    props: [
      [0.18, 'pine'], [0.33, 'pine2'], [0.45, 'dead'], [0.55, 'rock'], [0.63, 'tomb'],
      [0.68, 'ruin'], [0.76, 'bush'], [0.83, 'bones'], [0.9, 'crystal'], [0.96, 'brazier'], [1.01, 'tomb2'],
    ],
    enemies: { snowbat: 5, iceslime: 4.5, frostwolf: 4, frostshade: 4, yeti: 2.5 },
    rings: [
      [35, 'frostshade', 12], [130, 'snowbat', 22], [160, 'iceslime', 16], [250, 'frostwolf', 14],
      [310, 'frostshade', 22], [430, 'frostwolf', 20], [500, 'yeti', 10],
    ],
    bosses: [[180, 'icegiant'], [360, 'frostwraith'], [540, 'icegiant'], [600, 'frostwraith']],
  },

  ashlands: {
    id: 'ashlands',
    name: 'Ashen Wastes',
    tag: 'The ground itself hungers',
    desc: 'Cinders rain over a scorched battlefield where imps and brutes fight for every inch. Only the bold reap the gold.',
    danger: 3,
    accent: '#ff9a4a',
    rewardMul: 1.5,
    xpMul: 1.45,
    hpMul: 1.55,
    dmgMul: 1.3,
    spawnMul: 1.25,
    eliteEvery: 64,
    theme: {
      base: '#2f2620',
      patches: ['#3b2f24', '#241c15', '#443426', '#362a1f', '#4c3a28', '#282018'],
      dirt: ['rgba(110,74,46,0.5)', 'rgba(88,56,34,0.3)'],
      blades: ['#554432', '#423424', '#63523c'],
      tuft: 'rgba(34,24,16,0.7)',
      pebble: ['#7c6852', '#64523e'],
      deco: 'cracks',
      decoColors: ['#ff7a2a', '#ffb35a', '#c2421c'],
    },
    tint: '#e8c4b0',
    fog: '22,10,4',
    ambient: { kind: 'embers', c1: '#ffb35a', c2: '#ff6a2a' },
    hazard: { name: 'METEOR FALL', color: '#ff9a4a', dmg: 14, interval: 42, count: 4 },
    props: [
      [0.16, 'dead'], [0.3, 'rock'], [0.43, 'bones'], [0.54, 'tomb'], [0.59, 'ruin'], [0.68, 'brazier'],
      [0.77, 'dead'], [0.86, 'rock'], [0.92, 'crystal'], [0.97, 'mush'], [1.01, 'tomb2'],
    ],
    enemies: { imp: 4, orc: 4.5, cultist: 4, magmagolem: 1.2, cinderhound: 5 },
    rings: [
      [35, 'cinderhound', 12], [130, 'orc', 12], [160, 'imp', 18], [250, 'cultist', 16],
      [310, 'cinderhound', 22], [430, 'orc', 18], [500, 'magmagolem', 8],
    ],
    bosses: [[180, 'demon'], [360, 'magmatitan'], [540, 'demon'], [600, 'magmatitan']],
  },

  crypt: {
    id: 'crypt',
    name: 'Hollow Crypt',
    tag: 'Every grave is a doorway',
    desc: 'A necropolis breathing with ancient malice. Elites stalk its halls in numbers — and their treasure hoards are the richest of all.',
    danger: 4,
    accent: '#b06aff',
    rewardMul: 1.85,
    xpMul: 1.7,
    hpMul: 1.9,
    dmgMul: 1.5,
    spawnMul: 1.35,
    eliteEvery: 56,
    theme: {
      base: '#26242e',
      patches: ['#2e2c38', '#1d1c24', '#363440', '#2a2832', '#3e3c48', '#22212a'],
      dirt: ['rgba(66,52,96,0.5)', 'rgba(48,38,72,0.3)'],
      blades: ['#3c3155', '#2f2744', '#4a3c66'],
      tuft: 'rgba(18,12,32,0.7)',
      pebble: ['#7c6ba0', '#645586'],
      deco: 'moss',
      decoColors: ['#8aff9a', '#b06aff', '#dfffc8'],
    },
    tint: '#c6bce6',
    fog: '12,8,26',
    ambient: { kind: 'spores', c1: '#b06aff', c2: '#8affc8' },
    hazard: { name: 'GRASPING SOULS', color: '#b06aff', dmg: 17, interval: 38, count: 5 },
    props: [
      [0.14, 'tomb'], [0.28, 'tomb2'], [0.4, 'dead'], [0.49, 'bones'], [0.55, 'ruin'], [0.65, 'mush'],
      [0.73, 'rock'], [0.81, 'pine2'], [0.88, 'crystal'], [0.95, 'brazier'], [1.01, 'tomb'],
    ],
    enemies: { skeleton: 5.5, ghost: 4.5, mummy: 5, gargoyle: 4, bonespider: 4.5 },
    rings: [
      [35, 'skeleton', 14], [130, 'bonespider', 18], [160, 'mummy', 18], [250, 'gargoyle', 14],
      [310, 'skeleton', 26], [430, 'ghost', 22], [500, 'gargoyle', 18],
    ],
    bosses: [[180, 'colossus'], [360, 'reaper'], [540, 'colossus'], [600, 'reaper']],
  },
};

export function mapDef(id: string | undefined): MapDef {
  return (id && MAPS[id]) || MAPS.forest;
}

// human-readable modifier chips for the map-select UI
export function mapMods(m: MapDef): string[] {
  const mods: string[] = [];
  const pct = (v: number) => Math.round((v - 1) * 100);
  if (m.rewardMul > 1) mods.push(`Gold +${pct(m.rewardMul)}%`);
  if (m.xpMul > 1) mods.push(`XP +${pct(m.xpMul)}%`);
  if (m.hpMul > 1) mods.push(`Enemy HP +${pct(m.hpMul)}%`);
  if (m.dmgMul > 1) mods.push(`Enemy dmg +${pct(m.dmgMul)}%`);
  return mods;
}
