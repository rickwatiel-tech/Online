import {
  ATTR_ORDER,
  AttrId,
  AttrLevels,
  BaseClassId,
  BaseStats,
  CLASSES,
  CLASS_ORDER,
  DEFAULT_STATS,
  FORMS,
  SHOP,
  applyAttrs,
  shopCost,
} from './data';
import { Item, RARITIES, SLOTS, Slot, aggregateGear, applyGear, canEquip, itemClasses, salvageValue, upgradeCost } from './gear';
import { FIRST_CLEAR_GOLD, MAP_ORDER, mapDef } from './maps';

export interface MapProgress {
  wins: number;
  bestTime: number;
  bestKills: number;
}
export type Equip = Record<Slot, string | null>;
export interface ClassProgress {
  rebirth: number; // 0..3 — prestige tier (wing colour)
  level: number; // persistent character level (caps per rebirth)
  xp: number; // persistent character xp
  attrs: AttrLevels; // spent attribute points
  unspent: number; // unallocated attribute points
  equip: Equip;
}
export interface SaveData {
  gold: number;
  scrap: number;
  runs: number;
  wins: number;
  bestTime: number;
  bestKills: number;
  totalKills: number;
  muted: boolean;
  selected: string;
  selectedMap: string;
  created: number;
  classes: Record<BaseClassId, ClassProgress>;
  shop: Record<string, number>;
  inventory: Item[];
  mapStats: Record<string, MapProgress>;
}

const BASE_INV_CAP = 80;
export function invCap(s: SaveData): number {
  return BASE_INV_CAP + (s.shop['s_bag'] || 0) * 8;
}
// legacy constant — code that only needs a number keeps compiling
export const INV_CAP = BASE_INV_CAP;

const LEGACY_KEY = 'rebirth-survivors-save-v1';
const saveKey = (user: string) => `rs-save-v2:${user.toLowerCase()}`;
let activeUser = 'guest';
export function setActiveUser(u: string) {
  activeUser = u;
}
export function getActiveUser() {
  return activeUser;
}

const emptyEquip = (): Equip => ({ weapon: null, helm: null, armor: null, boots: null, trinket: null });

const emptyClass = (): ClassProgress => ({ rebirth: 0, level: 1, xp: 0, attrs: {}, unspent: 0, equip: emptyEquip() });

export function defaultSave(): SaveData {
  const classes = {} as Record<BaseClassId, ClassProgress>;
  for (const c of CLASS_ORDER) classes[c] = emptyClass();
  return {
    gold: 150, scrap: 0, runs: 0, wins: 0, bestTime: 0, bestKills: 0, totalKills: 0, muted: false, selected: 'squire',
    selectedMap: 'forest', created: Date.now(), classes, shop: {}, inventory: [], mapStats: {},
  };
}

function validItem(it: unknown): it is Item {
  const i = it as Item;
  return !!i && typeof i.id === 'string' && SLOTS.includes(i.slot) && Array.isArray(i.stats) && typeof i.rarity === 'number';
}

function normalizeItem(it: Item): Item {
  const out: Item = { ...it };
  out.rarity = Math.max(0, Math.min(RARITIES.length - 1, out.rarity | 0));
  out.classes = itemClasses(it);
  if (!Array.isArray(out.stats)) out.stats = [];
  return out;
}

export function normalizeSave(raw: unknown): SaveData {
  const base = defaultSave();
  const d = (raw && typeof raw === 'object' ? raw : {}) as Partial<SaveData> & { classes?: Record<string, any> }; // eslint-disable-line @typescript-eslint/no-explicit-any
  const out: SaveData = {
    ...base,
    ...d,
    classes: base.classes,
    shop: { ...(d.shop || {}) },
    inventory: Array.isArray(d.inventory) ? d.inventory.filter(validItem).map(normalizeItem) : [],
  };
  for (const c of CLASS_ORDER) {
    const src = d.classes?.[c] as any; // eslint-disable-line @typescript-eslint/no-explicit-any
    if (src) {
      const cp = emptyClass();
      // new-style fields
      if (typeof src.level === 'number') cp.level = Math.max(1, Math.floor(src.level));
      if (typeof src.xp === 'number') cp.xp = Math.max(0, Math.floor(src.xp));
      if (typeof src.rebirth === 'number') cp.rebirth = Math.max(0, Math.min(3, Math.floor(src.rebirth)));
      if (src.attrs && typeof src.attrs === 'object') {
        for (const a of ATTR_ORDER) {
          const v = (src.attrs as AttrLevels)[a];
          if (typeof v === 'number' && v > 0) cp.attrs[a] = Math.min(20000, Math.floor(v));
        }
      }
      if (typeof src.unspent === 'number') cp.unspent = Math.max(0, Math.floor(src.unspent));
      // legacy migration: old rank xp / stars / branch rebirths -> character level
      if (typeof src.level !== 'number') {
        const forms = src.forms || {};
        let best = 0;
        for (const f of Object.values(forms) as { xp?: number }[]) best = Math.max(best, f?.xp || 0);
        const legacyLevel = Math.min(100, 1 + Math.floor(best / 260) + (src.rebirths || 0) * 8);
        cp.level = legacyLevel;
        cp.rebirth = 0;
        cp.unspent = legacyLevel * 5;
      }
      cp.equip = { ...emptyEquip(), ...(src.equip || {}) };
      out.classes[c] = cp;
    }
  }
  const ids = new Set(out.inventory.map((i) => i.id));
  for (const c of CLASS_ORDER) for (const s of SLOTS) if (out.classes[c].equip[s] && !ids.has(out.classes[c].equip[s]!)) out.classes[c].equip[s] = null;
  if (!FORMS[out.selected]) out.selected = 'squire';
  if (!CLASS_ORDER.includes(out.selected as BaseClassId)) out.selected = 'squire';
  if (!MAP_ORDER.includes(out.selectedMap)) out.selectedMap = 'forest';
  if (typeof out.scrap !== 'number') out.scrap = 0;
  const mapStats: Record<string, MapProgress> = {};
  for (const id of MAP_ORDER) {
    const ms = (d.mapStats || {})[id];
    mapStats[id] = {
      wins: Math.max(0, (ms && ms.wins) || 0),
      bestTime: Math.max(0, (ms && ms.bestTime) || 0),
      bestKills: Math.max(0, (ms && ms.bestKills) || 0),
    };
  }
  out.mapStats = mapStats;
  return out;
}

export function readStoredSave(user: string): SaveData | null {
  try {
    let raw = localStorage.getItem(saveKey(user));
    if (!raw && user.toLowerCase() === 'guest') raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return null;
    return normalizeSave(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function loadSave(user: string = activeUser): SaveData {
  return readStoredSave(user) ?? defaultSave();
}

export function writeSaveFor(user: string, s: SaveData) {
  try {
    localStorage.setItem(saveKey(user), JSON.stringify(s));
  } catch {
    /* storage full or unavailable */
  }
}
export function writeSave(s: SaveData) {
  writeSaveFor(activeUser, s);
}
export function deleteStoredSave(user: string) {
  try {
    localStorage.removeItem(saveKey(user));
  } catch {
    /* ignore */
  }
}
export function hasProgress(s: SaveData | null): boolean {
  return !!s && (s.runs > 0 || s.inventory.length > 0 || s.gold !== 150 || Object.keys(s.shop).length > 0);
}

// ---------------------------------------------------------------- character level / rebirth
// Persistent character level lives OUTSIDE maps (the in-map level is separate
// and unlimited). Each level grants 5 attribute points. At the level cap the
// character can enter Rebirth: level resets to 1, attributes reset, and the
// character starts with 100/300/500 points with the cap raised.

export const REBIRTH_CAP = [100, 200, 300, 500];
export const REBIRTH_START = [0, 100, 300, 500];
export const POINTS_PER_LEVEL = 5;

export function levelCap(rebirth: number): number {
  return REBIRTH_CAP[Math.max(0, Math.min(3, rebirth))];
}

export function charXpFor(level: number): number {
  return Math.floor(20 + level * 4 + level * level * 0.08);
}

export function charProgress(s: SaveData, cls: BaseClassId): ClassProgress {
  return s.classes[cls];
}

export interface RebirthInfo {
  can: boolean;
  reason: string;
  rebirth: number;
  next: number; // rebirth index after entering (rebirth + 1)
  starting: number; // attribute points granted at rebirth
  cap: number; // level cap after rebirth
  atCap: boolean;
}

export function rebirthInfo(s: SaveData, cls: BaseClassId): RebirthInfo {
  const cp = charProgress(s, cls);
  const cap = levelCap(cp.rebirth);
  const atCap = cp.level >= cap;
  if (cp.rebirth >= 3) return { can: false, reason: 'Final rebirth reached', rebirth: cp.rebirth, next: 3, starting: 0, cap, atCap };
  if (!atCap) return { can: false, reason: `Reach level ${cap} first`, rebirth: cp.rebirth, next: cp.rebirth + 1, starting: REBIRTH_START[cp.rebirth + 1], cap: levelCap(cp.rebirth + 1), atCap };
  return { can: true, reason: '', rebirth: cp.rebirth, next: cp.rebirth + 1, starting: REBIRTH_START[cp.rebirth + 1], cap: levelCap(cp.rebirth + 1), atCap };
}

// Award character xp (granted at map completion). Returns levels gained.
export function awardCharXp(s: SaveData, cls: BaseClassId, amount: number): number {
  const cp = charProgress(s, cls);
  const cap = levelCap(cp.rebirth);
  cp.xp += Math.max(0, Math.round(amount));
  let gained = 0;
  while (cp.level < cap && cp.xp >= charXpFor(cp.level)) {
    cp.xp -= charXpFor(cp.level);
    cp.level += 1;
    cp.unspent += POINTS_PER_LEVEL;
    gained++;
  }
  if (cp.level >= cap) cp.xp = Math.min(cp.xp, charXpFor(cap) - 1);
  return gained;
}

export function spendAttr(s: SaveData, cls: BaseClassId, attr: AttrId): boolean {
  const cp = charProgress(s, cls);
  if (cp.unspent <= 0) return false;
  cp.unspent -= 1;
  cp.attrs[attr] = (cp.attrs[attr] || 0) + 1;
  return true;
}

export function totalAttrs(cp: ClassProgress): number {
  let n = cp.unspent;
  for (const a of ATTR_ORDER) n += cp.attrs[a] || 0;
  return n;
}

// Enter rebirth: level and attributes reset, character starts with bonus points.
export function doRebirth(s: SaveData, cls: BaseClassId): boolean {
  const info = rebirthInfo(s, cls);
  if (!info.can) return false;
  const cp = charProgress(s, cls);
  cp.rebirth = info.next;
  cp.level = 1;
  cp.xp = 0;
  cp.attrs = {};
  cp.unspent = info.starting;
  writeSave(s);
  return true;
}

export function buyShop(s: SaveData, id: string): boolean {
  const def = SHOP.find((d) => d.id === id);
  if (!def) return false;
  const lvl = s.shop[id] || 0;
  if (lvl >= def.max) return false;
  const cost = shopCost(def, lvl);
  if (s.gold < cost) return false;
  s.gold -= cost;
  s.shop[id] = lvl + 1;
  writeSave(s);
  return true;
}

// ---------------------------------------------------------------- gear
export function findItem(s: SaveData, id: string): Item | undefined {
  return s.inventory.find((i) => i.id === id);
}
export function equippedItems(s: SaveData, cls: BaseClassId): Item[] {
  const out: Item[] = [];
  for (const slot of SLOTS) {
    const id = s.classes[cls].equip[slot];
    const it = id ? findItem(s, id) : undefined;
    if (it) out.push(it);
  }
  return out;
}
export function equippedBy(s: SaveData, id: string): BaseClassId | null {
  for (const c of CLASS_ORDER) for (const slot of SLOTS) if (s.classes[c].equip[slot] === id) return c;
  return null;
}
export function equipItem(s: SaveData, cls: BaseClassId, id: string): boolean {
  const it = findItem(s, id);
  if (!it) return false;
  if (!canEquip(it, cls)) return false; // e.g. no bows for squires, no swords for mages
  const owner = equippedBy(s, id);
  if (owner) s.classes[owner].equip[it.slot] = null;
  s.classes[cls].equip[it.slot] = id;
  writeSave(s);
  return true;
}
export function unequipSlot(s: SaveData, cls: BaseClassId, slot: Slot) {
  s.classes[cls].equip[slot] = null;
  writeSave(s);
}
export function upgradeItem(s: SaveData, id: string): boolean {
  const it = findItem(s, id);
  if (!it) return false;
  const cost = upgradeCost(it);
  if (!cost || s.gold < cost.gold || s.scrap < cost.scrap) return false;
  s.gold -= cost.gold;
  s.scrap -= cost.scrap;
  it.level += 1;
  writeSave(s);
  return true;
}
export function salvageItem(s: SaveData, id: string): number {
  const it = findItem(s, id);
  if (!it) return 0;
  const owner = equippedBy(s, id);
  if (owner) s.classes[owner].equip[it.slot] = null;
  s.inventory = s.inventory.filter((i) => i.id !== id);
  const v = salvageValue(it);
  s.scrap += v;
  writeSave(s);
  return v;
}
export function salvageMany(s: SaveData, maxRarity: number): { count: number; scrap: number } {
  let count = 0, scrap = 0;
  const keep: Item[] = [];
  for (const it of s.inventory) {
    if (it.rarity <= maxRarity && !equippedBy(s, it.id)) { count++; scrap += salvageValue(it); }
    else keep.push(it);
  }
  s.inventory = keep;
  s.scrap += scrap;
  writeSave(s);
  return { count, scrap };
}
export function addItems(s: SaveData, items: Item[]): { kept: number; autoScrap: number } {
  let kept = 0, autoScrap = 0;
  for (const it of items) {
    if (s.inventory.length < invCap(s)) { s.inventory.push(it); kept++; }
    else autoScrap += salvageValue(it);
  }
  s.scrap += autoScrap;
  return { kept, autoScrap };
}

export function buildStats(s: SaveData, formId: string): BaseStats {
  const form = FORMS[formId];
  const cls = CLASSES[form.cls];
  const st: BaseStats = { ...DEFAULT_STATS, ...cls.base };
  for (const k of Object.keys(form.mul) as (keyof BaseStats)[]) st[k] *= form.mul[k]!;
  for (const k of Object.keys(form.add) as (keyof BaseStats)[]) st[k] += form.add[k]!;
  applyAttrs(st, s.classes[form.cls].attrs);
  for (const def of SHOP) {
    const l = s.shop[def.id] || 0;
    if (l > 0) def.apply(st, l);
  }
  applyGear(st, aggregateGear(equippedItems(s, form.cls)));
  return st;
}

export interface RunResult {
  win: boolean;
  time: number;
  kills: number;
  level: number;
  gold: number;
  formId: string;
  mapId: string;
  loot: Item[];
}

export interface RunReward {
  charXp: number;
  levelsGained: number;
  gold: number;
  levelAfter: number;
  newBest: boolean;
  loot: Item[];
  kept: number;
  autoScrap: number;
  firstClear: boolean;
  mapId: string;
}

export function applyRun(s: SaveData, r: RunResult): RunReward {
  const map = mapDef(r.mapId);
  let charXp = Math.round((r.time / 3 + r.kills * 0.35 + r.level * 4) * map.xpMul);
  if (r.win) charXp *= 1.5;
  const cls = FORMS[r.formId].cls;
  // Wisdom grants an experience bonus
  const wis = s.classes[cls].attrs.wis || 0;
  charXp = Math.round(charXp * (1 + 0.0003 * wis));
  const levelsGained = awardCharXp(s, cls, charXp);
  const ms = s.mapStats[r.mapId] ?? { wins: 0, bestTime: 0, bestKills: 0 };
  const firstClear = r.win && ms.wins === 0;
  let gold = r.gold + (r.win ? 250 : 0);
  if (firstClear) gold += FIRST_CLEAR_GOLD;
  s.gold += gold;
  s.runs += 1;
  if (r.win) {
    s.wins += 1;
    ms.wins += 1;
  }
  s.totalKills += r.kills;
  const newBest = r.time > s.bestTime;
  if (newBest) s.bestTime = r.time;
  if (r.kills > s.bestKills) s.bestKills = r.kills;
  if (r.time > ms.bestTime) ms.bestTime = r.time;
  if (r.kills > ms.bestKills) ms.bestKills = r.kills;
  s.mapStats[r.mapId] = ms;
  const { kept, autoScrap } = addItems(s, r.loot || []);
  writeSave(s);
  return { charXp, levelsGained, gold, levelAfter: s.classes[cls].level, newBest, loot: r.loot || [], kept, autoScrap, firstClear, mapId: r.mapId };
}
