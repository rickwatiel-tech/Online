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
      base: '#22392b',
      patches: ['#2c4a35', '#1b2f24', '#2f4a3a', '#243d2d', '#3a4a2c', '#1e3328'],
      dirt: ['rgba(92,70,48,0.55)', 'rgba(80,60,42,0.25)'],
      blades: ['#3f6b48', '#2f5a3c', '#56804f'],
      tuft: 'rgba(20,40,28,0.7)',
      pebble: ['#7d8a86', '#6a7470'],
      deco: 'flowers',
      decoColors: ['#d9c7ff', '#fff2a8', '#ffb3c8', '#ffffff', '#a8d8ff'],
    },
    tint: '#c9c8ee',
    fog: '6,3,16',
    ambient: { kind: 'fireflies', c1: '#ffe9a0', c2: '#b6ff9a' },
    hazard: { name: 'TOXIC BLOOM', color: '#8aff5a', dmg: 9, interval: 52, count: 3 },
    props: [
      [0.2, 'pine'], [0.36, 'pine2'], [0.44, 'dead'], [0.54, 'tomb'], [0.6, 'tomb2'], [0.7, 'rock'],
      [0.8, 'bush'], [0.86, 'mush'], [0.9, 'bones'], [0.95, 'brazier'], [1.01, 'crystal'],
    ],
    enemies: { bat: 6, slime: 5, skeleton: 5, ghost: 4, cultist: 3, orc: 3.5, imp: 3, golem: 0.9 },
    rings: [
      [35, 'bat', 16], [130, 'slime', 14], [150, 'bat', 26], [240, 'skeleton', 20],
      [300, 'ghost', 22], [420, 'imp', 20], [480, 'orc', 14],
    ],
    bosses: [[180, 'slimeking'], [360, 'colossus'], [540, 'demon'], [600, 'reaper']],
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
      base: '#26313f',
      patches: ['#2f3e50', '#1e2836', '#38495e', '#2a3a4c', '#41566e', '#222e3c'],
      dirt: ['rgba(70,86,106,0.5)', 'rgba(52,66,86,0.28)'],
      blades: ['#4a6076', '#3a4e62', '#5d7890'],
      tuft: 'rgba(22,34,48,0.7)',
      pebble: ['#93a8bc', '#7c90a6'],
      deco: 'snow',
      decoColors: ['#ffffff', '#d8ecff', '#bfe2ff'],
      tint: 'rgba(214,236,255,0.14)',
    },
    tint: '#d2e0f2',
    fog: '10,18,32',
    ambient: { kind: 'snow', c1: '#eaf6ff', c2: '#ffffff' },
    hazard: { name: 'FROST SHARDS', color: '#bfe9ff', dmg: 11, interval: 46, count: 3 },
    props: [
      [0.18, 'pine'], [0.34, 'pine2'], [0.46, 'dead'], [0.56, 'rock'], [0.66, 'tomb'],
      [0.74, 'bush'], [0.82, 'bones'], [0.9, 'crystal'], [0.96, 'brazier'], [1.01, 'tomb2'],
    ],
    enemies: { bat: 4, slime: 3, skeleton: 4, ghost: 5.5, cultist: 3, orc: 3, imp: 3, golem: 1.3 },
    rings: [
      [35, 'ghost', 14], [130, 'bat', 22], [160, 'slime', 16], [250, 'skeleton', 22],
      [310, 'ghost', 26], [430, 'imp', 22], [500, 'golem', 8],
    ],
    bosses: [[180, 'colossus'], [360, 'slimeking'], [540, 'demon'], [600, 'reaper']],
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
      base: '#33241c',
      patches: ['#412e22', '#271a13', '#4a3527', '#3a281d', '#553a26', '#2c1e16'],
      dirt: ['rgba(120,72,42,0.5)', 'rgba(96,54,32,0.3)'],
      blades: ['#5d422e', '#493322', '#6e4f36'],
      tuft: 'rgba(38,22,14,0.7)',
      pebble: ['#8a6a52', '#6e5240'],
      deco: 'cracks',
      decoColors: ['#ff7a2a', '#ffb35a', '#c2421c'],
    },
    tint: '#e8c4b0',
    fog: '22,10,4',
    ambient: { kind: 'embers', c1: '#ffb35a', c2: '#ff6a2a' },
    hazard: { name: 'METEOR FALL', color: '#ff9a4a', dmg: 14, interval: 42, count: 4 },
    props: [
      [0.16, 'dead'], [0.3, 'rock'], [0.44, 'bones'], [0.56, 'tomb'], [0.66, 'brazier'],
      [0.76, 'dead'], [0.86, 'rock'], [0.93, 'crystal'], [0.97, 'mush'], [1.01, 'tomb2'],
    ],
    enemies: { bat: 3, slime: 2, skeleton: 3, ghost: 2, cultist: 4, orc: 5, imp: 5.5, golem: 1.5 },
    rings: [
      [35, 'imp', 14], [130, 'orc', 12], [160, 'bat', 20], [250, 'cultist', 16],
      [310, 'imp', 26], [430, 'orc', 18], [500, 'golem', 10],
    ],
    bosses: [[180, 'demon'], [360, 'colossus'], [540, 'slimeking'], [600, 'reaper']],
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
      base: '#241f33',
      patches: ['#2e2742', '#1b1729', '#362d4e', '#292240', '#3f3458', '#201a2f'],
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
      [0.14, 'tomb'], [0.3, 'tomb2'], [0.42, 'dead'], [0.52, 'bones'], [0.62, 'mush'],
      [0.72, 'rock'], [0.8, 'pine2'], [0.88, 'crystal'], [0.95, 'brazier'], [1.01, 'tomb'],
    ],
    enemies: { bat: 3, slime: 1.5, skeleton: 6, ghost: 5, cultist: 5, orc: 3, imp: 2, golem: 1.8 },
    rings: [
      [35, 'skeleton', 14], [130, 'ghost', 18], [160, 'bat', 22], [250, 'cultist', 18],
      [310, 'skeleton', 26], [430, 'ghost', 26], [500, 'golem', 12],
    ],
    bosses: [[180, 'colossus'], [360, 'demon'], [540, 'colossus'], [600, 'reaper']],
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
