import {
  BaseClassId,
  BaseStats,
  CLASSES,
  CLASS_ORDER,
  DEFAULT_STATS,
  FORMS,
  MAX_RANK_XP,
  MAX_STARS,
  SHOP,
  rankFromXp,
  rebirthCost,
  shopCost,
  transcendCost,
} from './data';
import { Item, RARITIES, SLOTS, Slot, aggregateGear, applyGear, canEquip, itemClasses, salvageValue, upgradeCost } from './gear';
import { FIRST_CLEAR_GOLD, MAP_ORDER, mapDef } from './maps';

export interface FormProgress {
  xp: number;
  stars: number;
}
export interface MapProgress {
  wins: number;
  bestTime: number;
  bestKills: number;
}
export type Equip = Record<Slot, string | null>;
export interface ClassProgress {
  rebirths: number;
  unlocked: string[];
  forms: Record<string, FormProgress>;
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

export const INV_CAP = 80;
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

export function defaultSave(): SaveData {
  const classes = {} as Record<BaseClassId, ClassProgress>;
  for (const c of CLASS_ORDER) {
    classes[c] = { rebirths: 0, unlocked: [c], forms: { [c]: { xp: 0, stars: 0 } }, equip: emptyEquip() };
  }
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
  const d = (raw && typeof raw === 'object' ? raw : {}) as Partial<SaveData>;
  const out: SaveData = {
    ...base,
    ...d,
    classes: base.classes,
    shop: { ...(d.shop || {}) },
    inventory: Array.isArray(d.inventory) ? d.inventory.filter(validItem).map(normalizeItem) : [],
  };
  for (const c of CLASS_ORDER) {
    const src = d.classes?.[c];
    if (src) {
      out.classes[c] = {
        rebirths: src.rebirths || 0,
        unlocked: src.unlocked && src.unlocked.length ? src.unlocked : [c],
        forms: { ...(src.forms || {}) },
        equip: { ...emptyEquip(), ...(src.equip || {}) },
      };
      if (!out.classes[c].forms[c]) out.classes[c].forms[c] = { xp: 0, stars: 0 };
    }
  }
  const ids = new Set(out.inventory.map((i) => i.id));
  for (const c of CLASS_ORDER) for (const s of SLOTS) if (out.classes[c].equip[s] && !ids.has(out.classes[c].equip[s]!)) out.classes[c].equip[s] = null;
  if (!FORMS[out.selected]) out.selected = 'squire';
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

// ---------------------------------------------------------------- forms / rebirth
export function formProgress(s: SaveData, formId: string): FormProgress {
  const f = FORMS[formId];
  const cp = s.classes[f.cls];
  const ex = cp.forms[formId];
  if (ex) return ex;
  const d: FormProgress = { xp: 0, stars: 0 };
  if (cp.unlocked.includes(formId)) cp.forms[formId] = d;
  return d;
}

export function isUnlocked(s: SaveData, formId: string): boolean {
  const f = FORMS[formId];
  return s.classes[f.cls].unlocked.includes(formId);
}

export function isMaxRank(s: SaveData, formId: string): boolean {
  return formProgress(s, formId).xp >= MAX_RANK_XP;
}

export type RebirthAction =
  | { kind: 'none'; reason: string }
  | { kind: 'rebirth'; cost: number; branches: string[] }
  | { kind: 'transcend'; cost: number };

export function rebirthAction(s: SaveData, formId: string): RebirthAction {
  const f = FORMS[formId];
  const cp = s.classes[f.cls];
  const prog = formProgress(s, formId);
  if (f.tier === 0) {
    const locked = CLASSES[f.cls].branches.filter((b) => !cp.unlocked.includes(b));
    if (locked.length === 0) return { kind: 'none', reason: 'Both reborn paths unlocked' };
    return { kind: 'rebirth', cost: rebirthCost(cp.rebirths), branches: locked };
  }
  if (prog.stars >= MAX_STARS) return { kind: 'none', reason: 'Fully transcended' };
  return { kind: 'transcend', cost: transcendCost(prog.stars) };
}

export function doRebirth(s: SaveData, formId: string, branch?: string): boolean {
  const act = rebirthAction(s, formId);
  if (act.kind === 'none') return false;
  if (!isMaxRank(s, formId) || s.gold < act.cost) return false;
  const f = FORMS[formId];
  const cp = s.classes[f.cls];
  const prog = formProgress(s, formId);
  if (act.kind === 'rebirth') {
    if (!branch || !act.branches.includes(branch)) return false;
    s.gold -= act.cost;
    prog.xp = 0;
    cp.rebirths += 1;
    cp.unlocked.push(branch);
    cp.forms[branch] = { xp: 0, stars: 0 };
    s.selected = branch;
  } else {
    s.gold -= act.cost;
    prog.xp = 0;
    prog.stars += 1;
    cp.rebirths += 1;
  }
  writeSave(s);
  return true;
}

export const TRAIN_COST = 120;
export const TRAIN_XP = 110;
export function train(s: SaveData, formId: string): boolean {
  if (s.gold < TRAIN_COST) return false;
  const prog = formProgress(s, formId);
  if (prog.xp >= MAX_RANK_XP) return false;
  s.gold -= TRAIN_COST;
  prog.xp = Math.min(MAX_RANK_XP, prog.xp + TRAIN_XP);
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

export function startWeaponLevel(stars: number): number {
  return 1 + (stars >= 2 ? 1 : 0) + (stars >= 4 ? 1 : 0);
}

export function legacyBonus(s: SaveData, formId: string): number {
  const f = FORMS[formId];
  const cp = s.classes[f.cls];
  const prog = formProgress(s, formId);
  const rank = rankFromXp(prog.xp);
  return (rank - 1) * 0.02 + prog.stars * 0.08 + cp.rebirths * 0.04;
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
    if (s.inventory.length < INV_CAP) { s.inventory.push(it); kept++; }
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
  const b = legacyBonus(s, formId);
  st.might *= 1 + b;
  st.maxHp *= 1 + b;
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
  classXp: number;
  gold: number;
  rankBefore: number;
  rankAfter: number;
  newBest: boolean;
  loot: Item[];
  kept: number;
  autoScrap: number;
  firstClear: boolean;
  mapId: string;
}

export function applyRun(s: SaveData, r: RunResult): RunReward {
  const map = mapDef(r.mapId);
  const prog = formProgress(s, r.formId);
  const rankBefore = rankFromXp(prog.xp);
  let classXp = Math.round((r.time / 4 + r.kills * 0.25 + r.level * 3) * map.xpMul);
  if (r.win) classXp *= 2;
  prog.xp = Math.min(MAX_RANK_XP, prog.xp + classXp);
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
  return { classXp, gold, rankBefore, rankAfter: rankFromXp(prog.xp), newBest, loot: r.loot || [], kept, autoScrap, firstClear, mapId: r.mapId };
}
