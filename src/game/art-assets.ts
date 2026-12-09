// Bitmap art pack (public/assets). Images load asynchronously; renderers prefer
// them and fall back to the procedural art until each one arrives.
// Name scheme: hero_<cls>, mob_<enemyId>, boss_<bossId>, prop_<propId>, loot_<slot>,
//             ground_<mapId>, havenfall.

const A = 'assets/';

// Body-axis x fraction within each hero3 art (0..1) — the art is offset so this line lands on the ring center
export const HERO3_ANCHOR: Record<string, number> = {
  squire: 0.51, paladin: 0.52, berserker: 0.48,
  mage: 0.38, pyromancer: 0.45, stormcaller: 0.48,
  thief: 0.56, assassin: 0.545, phantom: 0.553,
  archer: 0.46, ranger: 0.5, sharpshooter: 0.48,
  priest: 0.505, bishop: 0.51, inquisitor: 0.515,
  summoner: 0.44, beastcaller: 0.48, spirittamer: 0.43,
};

const MANIFEST: Record<string, string> = {
  // heroes
  hero_squire: A + 'sprites/hero_knight.png',
  hero_mage: A + 'sprites/hero_mage.png',
  hero_thief: A + 'sprites/hero_rogue.png',
  hero_archer: A + 'sprites/hero_archer.png',
  hero_priest: A + 'sprites/hero_priest.png',
  // monsters
  mob_bat: A + 'sprites/enemy_bat.png',
  mob_slime: A + 'sprites/enemy_slime.png',
  mob_skeleton: A + 'sprites/enemy_skeleton.png',
  mob_ghost: A + 'sprites/enemy_ghost.png',
  mob_golem: A + 'sprites/enemy_golem.png',
  mob_imp: A + 'sprites/enemy_fire_imp.png',
  mob_spider: A + 'sprites/enemy_spider.png',
  mob_bonespider: A + 'mobs/bonespider.png',
  mob_frostwolf: A + 'sprites/enemy_ice_wolf.png',
  mob_wolf: A + 'mobs/wolf.png',
  mob_cultist: A + 'mobs/cultist.png',
  mob_orc: A + 'mobs/orc.png',
  mob_shroom: A + 'mobs/shroom.png',
  mob_treant: A + 'mobs/treant.png',
  mob_snowbat: A + 'sprites/enemy_bat.png',
  mob_iceslime: A + 'mobs/iceslime.png',
  mob_frostshade: A + 'mobs/frostshade.png',
  mob_yeti: A + 'mobs/yeti.png',
  mob_cinderhound: A + 'mobs/hound.png',
  mob_magmagolem: A + 'mobs/magmagolem.png',
  mob_mummy: A + 'mobs/mummy.png',
  mob_gargoyle: A + 'mobs/gargoyle.png',
  // bosses
  mob_slimeking: A + 'sprites/enemy_slime.png',
  mob_colossus: A + 'bosses/boss_colossus.png',
  mob_demon: A + 'bosses/boss_demon.png',
  mob_reaper: A + 'bosses/boss_reaper.png',
  mob_frostwraith: A + 'bosses/boss_frostwraith.png',
  mob_icegiant: A + 'bosses/boss_icegiant.png',
  mob_magmatitan: A + 'bosses/boss_magmatitan.png',
  // props
  prop_pine: A + 'sprites/prop_pine_tree.png',
  prop_pine2: A + 'sprites/prop_pine_tree.png',
  prop_tomb: A + 'sprites/prop_tombstone.png',
  prop_tomb2: A + 'sprites/prop_tombstone.png',
  prop_bush: A + 'sprites/prop_flowering_bush.png',
  prop_crystal: A + 'sprites/prop_ice_crystals.png',
  // loot icons (equipment sheet cells)
  loot_sword: A + 'icons/equip_01.png',
  loot_dagger: A + 'icons/equip_00.png',
  loot_wand: A + 'icons/equip_05.png',
  loot_bow: A + 'icons/equip_15.png',
  loot_mace: A + 'icons/equip_08.png',
  loot_spear: A + 'icons/equip_04.png',
  loot_helm: A + 'icons/equip_06.png',
  loot_hood: A + 'icons/equip_07.png',
  loot_crown: A + 'icons/equip_09.png',
  loot_circlet: A + 'icons/equip_09.png',
  loot_plate: A + 'icons/equip_10.png',
  loot_robe: A + 'icons/equip_13.png',
  loot_vest: A + 'icons/equip_11.png',
  loot_mail: A + 'icons/equip_17.png',
  loot_cloak: A + 'icons/equip_13.png',
  loot_boots: A + 'icons/equip_18.png',
  loot_greaves: A + 'icons/equip_20.png',
  loot_sandals: A + 'icons/equip_21.png',
  loot_treads: A + 'icons/equip_22.png',
  loot_ring: A + 'icons/equip_19.png',
  loot_amulet: A + 'icons/equip_19.png',
  loot_trinket: A + 'icons/equip_35.png',
  // ground tiles
  ground_forest: A + 'ground/forest.png',
  ground_tundra: A + 'ground/tundra.png',
  ground_ashlands: A + 'ground/ashlands.png',
  ground_crypt: A + 'ground/crypt.png',
  // town backdrop
  havenfall: A + 'havenfall.jpg',
};

// ---- v2 art pack: class-form heroes, pets, rarity frames, gear icons ----------
for (const id of [
  'squire', 'berserker', 'paladin', 'mage', 'stormcaller', 'pyromancer',
  'thief', 'assassin', 'phantom', 'archer', 'ranger', 'sharpshooter',
  'priest', 'bishop', 'inquisitor', 'summoner', 'beastcaller', 'spirittamer',
]) MANIFEST['form_' + id] = A + 'forms/form_' + id + '.png';
// v3 character pack: painted hero art (select screen) + class icons
for (const id of [
  'squire', 'berserker', 'paladin', 'mage', 'stormcaller', 'pyromancer',
  'thief', 'assassin', 'phantom', 'archer', 'ranger', 'sharpshooter',
  'priest', 'bishop', 'inquisitor', 'summoner', 'beastcaller', 'spirittamer',
]) MANIFEST['hero3_' + id] = A + 'hero3/hero3_' + id + '.png';
for (const id of ['squire', 'mage', 'thief', 'archer', 'priest', 'summoner']) MANIFEST['clsicon_' + id] = A + 'icons3/clsicon_' + id + '.png';
for (const id of ['wolf', 'fox', 'golem', 'griffin']) MANIFEST['pet_' + id] = A + 'pets/pet_' + id + '.png';
MANIFEST.frame_0 = A + 'gear/frame_common.png';
MANIFEST.frame_1 = A + 'gear/frame_rare.png';
MANIFEST.frame_2 = A + 'gear/frame_epic.png';
MANIFEST.frame_3 = A + 'gear/frame_legendary.png';

// gear icon variants: [base file, has-3(rare), has-2(epic), has-4(legendary)]
const GEAR_ICONS: Record<string, [string, boolean, boolean, boolean, string]> = {
  // slot: [common, rare, epic, legendary, unique]
  sword: ['sword', true, true, false, 'unique_sword'],
  dagger: ['daggers', false, false, false, 'unique_dagger'],
  wand: ['staff', false, false, false, 'unique_wand'],
  bow: ['bow', false, false, false, 'unique_bow'],
  mace: ['axe', false, false, false, 'unique_mace'],
  spear: ['spear', false, false, false, 'unique_spear'],
  helm: ['helmet', true, true, true, 'unique_helm'],
  hood: ['cloak', true, true, true, 'unique_hood'],
  crown: ['ring', true, true, true, 'unique_crown'],
  circlet: ['ring', true, true, true, 'unique_circlet'],
  plate: ['armor', true, true, true, 'unique_plate'],
  robe: ['cloak', true, true, true, 'unique_robe'],
  vest: ['armor', true, true, true, 'unique_vest'],
  mail: ['armor', true, true, true, 'unique_mail'],
  cloak: ['cloak', true, true, true, 'unique_cloak'],
  boots: ['boots', true, true, true, 'unique_boots'],
  greaves: ['boots', true, true, true, 'unique_greaves'],
  sandals: ['boots', true, true, true, 'unique_sandals'],
  treads: ['boots', true, true, true, 'unique_boots'],
  ring: ['ring', true, true, true, 'unique_ring'],
  amulet: ['ring', true, true, true, 'unique_amulet'],
  trinket: ['tome', false, false, false, 'unique_idol'],
};
for (const [slot, [base, has3, has2, has4, uniq]] of Object.entries(GEAR_ICONS)) {
  MANIFEST['gicon_' + slot + '_0'] = A + 'gear/' + base + '.png';
  MANIFEST['gicon_' + slot + '_1'] = A + 'gear/' + (has3 ? base + '-3' : base) + '.png';
  MANIFEST['gicon_' + slot + '_2'] = A + 'gear/' + (has2 ? base + '-2' : base) + '.png';
  MANIFEST['gicon_' + slot + '_3'] = A + 'gear/' + (has4 ? base + '-4' : has2 ? base + '-2' : base) + '.png';
  MANIFEST['gicon_' + slot + '_4'] = A + 'gear/' + uniq + '.png';
}

// transparent held-weapon sprites for characters (wielded items)
const HELD: Record<string, string> = {
  sword: 'sword', dagger: 'daggers', wand: 'staff', bow: 'bow', mace: 'axe', spear: 'spear',
};
for (const [base, file] of Object.entries(HELD)) MANIFEST['held_' + base] = A + 'gear/' + file + '.png';

// painted geared loadout heroes (class + gear tier) for the armory panel
for (const cls of ['squire', 'ranger', 'mage', 'rogue', 'cleric', 'summoner']) {
  for (const t of [0, 1, 2, 3]) MANIFEST[`loadout_${cls}_t${t}`] = A + `gear/loadout/${cls}_t${t}.png`;
}

// tiered in-game character sprites (graphics pack style): class x gear tier 0..4
for (const cls of ['squire', 'archer', 'mage', 'thief', 'priest', 'summoner']) {
  for (const t of [0, 1, 2, 3, 4]) MANIFEST[`form_${cls}_t${t}`] = A + `sprites/tier/${cls}_t${t}.png`;
}

/** Gear icon file (under assets/) for an item base + rarity tier, or null if unknown. */
export function gearIconFile(base: string, rarity: number): string | null {
  const e = GEAR_ICONS[base.toLowerCase()];
  if (!e) return null;
  const [common, has3, has2, has4, uniq] = e;
  const file = rarity >= 4 ? uniq
    : rarity === 3 ? (has4 ? common + '-4' : has2 ? common + '-2' : common)
      : rarity === 2 ? (has2 ? common + '-2' : common)
        : rarity === 1 ? (has3 ? common + '-3' : common)
          : common;
  return 'gear/' + file + '.png';
}

// v2 fx clips: skills.png sliced into animation frames (slice-fx.cjs)
export const FX_CLIPS: Record<string, number> = {
  r1: 2, r2: 5, r3: 5, r4: 6, r5: 5, r6: 3, r7: 2, r8: 3, r9: 2, r10: 5,
  r11: 5, r12: 4, r13: 4, r14: 5, r15: 5, r16: 9, r17: 10, r18: 3, r19: 8,
  r20: 1, r21: 1, r22: 4, r23: 4, r24: 4, r25: 5, r26: 8, r27: 21,
};
for (const [clip, n] of Object.entries(FX_CLIPS)) {
  for (let i = 0; i < n; i++) MANIFEST['fx_' + clip + '_' + i] = A + 'fx2/' + clip + '_' + i + '.png';
}

const loaded: Record<string, HTMLImageElement> = {};
const listeners: Array<(name: string) => void> = [];

function start() {
  if (typeof Image === 'undefined') return; // non-browser (tests) -> procedural fallback
  for (const [name, url] of Object.entries(MANIFEST)) {
    const img = new Image();
    img.onload = () => {
      // test environments may wrap a native drawable in `_native`
      const nat = (img as unknown as { _native?: HTMLImageElement })._native;
      loaded[name] = nat || img;
      for (const fn of listeners) fn(name);
    };
    img.src = url;
  }
}

/** The loaded bitmap for `name`, or null while/if unavailable. */
export function art(name: string): HTMLImageElement | null {
  return loaded[name] || null;
}

/** Called with the name of each bitmap as it finishes loading. */
export function onArt(fn: (name: string) => void) {
  listeners.push(fn);
}

start();
