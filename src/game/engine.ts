// Core game simulation (DOM-free so it can be tested headlessly)
import {
  BaseStats,
  CLASSES,
  ClassDef,
  ENEMIES,
  EnemyDef,
  FORMS,
  FormDef,
  GrowthCode,
  PASSIVES,
  PerkId,
  WEAPONS,
  WeaponDef,
  weaponLevelText,
  weaponPower,
} from './data';
import { RunResult, SaveData, buildStats } from './meta';
import { MapDef, mapDef } from './maps';
import { sfx } from './audio';
import { Item, RARITIES, generateItem } from './gear';

const TAU = Math.PI * 2;
const rand = Math.random;
const rr = (a: number, b: number) => a + rand() * (b - a);
const pick = <T,>(a: T[]): T => a[Math.floor(rand() * a.length)];
function angDiff(a: number, b: number) {
  let d = a - b;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return d;
}

export interface Enemy {
  id: number;
  type: string;
  def: EnemyDef;
  x: number;
  y: number;
  kx: number;
  ky: number;
  hp: number;
  maxHp: number;
  r: number;
  speed: number;
  dmg: number;
  xp: number;
  flash: number;
  t: number;
  spawn: number;
  slowT: number;
  slowAmt: number;
  burnT: number;
  burnDps: number;
  poisonT: number;
  poisonDps: number;
  stunT: number;
  dotAcc: number;
  elite: boolean;
  boss: boolean;
  final: boolean; // the map's final boss — killing it wins the run
  phase: number;
  a1: number;
  a2: number;
  a3: number;
  a4: number;
  st: number;
  stT: number;
  sx: number;
  sy: number;
  face: number;
  dead: boolean;
  cd: Record<string, number>;
  shootT: number;
}

export interface Pet {
  type: 'wolf' | 'fox' | 'golem' | 'griffin';
  x: number;
  y: number;
  ang: number;
  hop: number;
  atkT: number;
  fade: number;
}

export interface Proj {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  crit: boolean;
  pierce: number;
  life: number;
  maxLife: number;
  style: string;
  c1: string;
  c2: string;
  rot: number;
  size: number;
  hit: Set<number>;
  explode: number;
  homing: number;
  bounce: number;
  boom: number; // outbound time for boomerangs (0 = not a boomerang)
  returning: boolean;
  rehit: number;
  hitAt: Map<number, number>;
  trailT: number;
  wid: string;
  speed: number;
  burn: number;
  kb: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  s0: number;
  s1: number;
  color: string;
  drag: number;
  grav: number;
  shape: number; // 0 glow 1 spark 2 ring 3 smoke 4 shard 5 ember
  add: boolean;
  rot: number;
  vr: number;
  a: number;
}

export interface Fx {
  kind: string;
  x: number;
  y: number;
  t: number;
  dur: number;
  ang: number;
  size: number;
  c1: string;
  c2: string;
  follow: boolean;
  z: 0 | 1;
  d: Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  update?: (dt: number, f: Fx) => void;
}

export interface Zone {
  kind: 'poison' | 'smoke' | 'rain' | 'sanct' | 'trap' | 'void' | 'roots' | 'banner';
  x: number;
  y: number;
  r: number;
  life: number;
  max: number;
  t: number;
  tick: number;
  interval: number;
  dmg: number;
  c1: string;
  c2: string;
  seed: number;
  slow: number;
  heal: number;
  armed: number;
  crit: boolean;
}

export interface Pickup {
  kind: 'gem' | 'coin' | 'heart' | 'magnet' | 'bomb' | 'chest' | 'loot';
  item?: Item;
  x: number;
  y: number;
  v: number;
  t: number;
  pulled: boolean;
  speed: number;
  z: number;
  zv: number;
}

export interface EProj {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  life: number;
  color: string;
  t: number;
}

export interface Hazard {
  x: number;
  y: number;
  r: number;
  t: number;
  delay: number;
  dmg: number;
  color: string;
}

export interface FloatText {
  x: number;
  y: number;
  vy: number;
  life: number;
  max: number;
  txt: string;
  color: string;
  size: number;
}

export interface Orb {
  x: number;
  y: number;
  ang: number;
  wid: string;
  s: number;
  color: string;
  color2: string;
}

export interface WeaponState {
  id: string;
  def: WeaponDef;
  level: number;
  timer: number;
  dmgMult: number;
  cdMult: number;
  areaMult: number;
  amountAdd: number;
  pierceAdd: number;
  speedMult: number;
  durMult: number;
  active: boolean;
  phase: number;
  angle: number;
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  face: number;
  faceSm: number;
  aim: number;
  hp: number;
  maxHp: number;
  iframes: number;
  invuln: number;
  hurt: number;
  walkT: number;
  moving: boolean;
  cast: number;
  hidden: boolean;
  boost: number;
  aegisCd: number;
  dustT: number;
  dashT: number;
  dashCd: number;
}

export interface Choice {
  kind: 'weapon' | 'passive' | 'heal' | 'gold';
  id: string;
  name: string;
  desc: string;
  level: number;
  isNew: boolean;
  icon: string;
  color: string;
  tag: string;
}

export interface HudState {
  hp: number;
  maxHp: number;
  xp: number;
  xpNext: number;
  level: number;
  time: number;
  kills: number;
  gold: number;
  ultCd: number;
  ultMax: number;
  ultName: string;
  weapons: { id: string; level: number }[];
  passives: { id: string; level: number }[];
  boss: { name: string; hp: number; maxHp: number } | null;
  rerolls: number;
  enemies: number;
  loot: number;
  dashCd: number;
  dashMax: number;
}

export interface GameOptions {
  save: SaveData;
  formId: string;
  mapId?: string;
  onHud?: (h: HudState) => void;
  onLevelUp?: (choices: Choice[]) => void;
  onEnd?: (r: RunResult) => void;
  onBanner?: (title: string, sub: string, color: string) => void;
}

interface HitOpts {
  crit?: boolean;
  kx?: number;
  ky?: number;
  kb?: number;
  slow?: number;
  slowT?: number;
  stun?: number;
  burn?: number;
  burnT?: number;
  poison?: number;
  poisonT?: number;
  src?: 'weapon' | 'dot' | 'misc';
  color?: string;
  quiet?: boolean;
}

export const xpFor = (level: number) => Math.floor(3 + level * 4.5 + level * level * 0.28);

const WIN_TIME = 600;

export class Game {
  opts: GameOptions;
  form: FormDef;
  cls: ClassDef;
  perk: PerkId;
  tier: number;
  stars: number;
  power: number;
  metaStats: BaseStats;
  stats: BaseStats;

  state: 'play' | 'levelup' | 'ending' = 'play';
  time = 0;
  kills = 0;
  gold = 0;
  level = 1;
  xp = 0;
  xpNext = xpFor(1);
  pendingChoices = 0;
  choices: Choice[] = [];
  rerolls = 0;
  revives = 0;
  won = false;
  endTimer = 0;
  slowT = 0;
  loot: Item[] = [];
  buff = 1;
  private lastLeech = -9;

  player: Player;
  enemies: Enemy[] = [];
  projs: Proj[] = [];
  eprojs: EProj[] = [];
  pickups: Pickup[] = [];
  zones: Zone[] = [];
  fx: Fx[] = [];
  parts: Particle[] = [];
  texts: FloatText[] = [];
  hazards: Hazard[] = [];
  orbs: Orb[] = [];
  delayed: { t: number; fn: () => void }[] = [];
  weapons: WeaponState[] = [];
  passives: Record<string, number> = {};

  cam = { x: 0, y: 0 };
  shake = 0;
  flashA = 0;
  flashColor = '#ffffff';
  hurtFlash = 0;
  viewR = 520;
  zoom = 1;
  input = { x: 0, y: 0 };
  wantUlt = false;
  wantDash = false;
  dashMax = 2.1;

  ultCd = 8;
  ultMax = 40;
  pets: Pet[] = [];
  petFrenzy = 0;
  boss: Enemy | null = null;
  map: MapDef;

  private nextId = 1;
  private spawnT = 0.5;
  private hazardT = 55;
  private hudT = 0;
  private events: { t: number; fn: () => void }[] = [];
  private eliteIdx = 0;
  private rageAcc = 0;
  private grid = new Map<number, Enemy[]>();
  private freeParts: Particle[] = [];
  private regenAcc = 0;

  constructor(opts: GameOptions) {
    this.opts = opts;
    this.map = mapDef(opts.mapId);
    const save = opts.save;
    this.form = FORMS[opts.formId];
    this.cls = CLASSES[this.form.cls];
    this.perk = this.form.perk.id;
    this.tier = save.classes[this.form.cls]?.rebirth || 0;
    this.stars = 0;
    this.power = 1;
    this.metaStats = buildStats(save, opts.formId);
    this.stats = { ...this.metaStats };
    this.rerolls = save.shop['s_reroll'] || 0;
    this.revives = save.shop['s_revive'] || 0;
    this.player = {
      x: 0, y: 0, vx: 0, vy: 0, face: 1, faceSm: 1, aim: 0, hp: 1, maxHp: 1, iframes: 0, invuln: 0, hurt: 0,
      walkT: 0, moving: false, cast: 0, hidden: false, boost: 0, aegisCd: 0, dustT: 0, dashT: 0, dashCd: 0,
    };
    const sl = 1;
    for (const id of this.form.start) {
      const w = this.addWeapon(id);
      for (let i = 1; i < sl; i++) this.levelWeapon(w);
    }
    this.recalc(true);
    this.player.hp = this.player.maxHp;
    this.ultMax = this.cls.ult.cd;
    this.ultCd = 10;
    this.buildEvents();
  }

  // ------------------------------------------------------------ setup
  private buildEvents() {
    const ev = (t: number, fn: () => void) => this.events.push({ t, fn });
    for (let t = 90; t <= 580; t += this.map.eliteEvery) ev(t, () => this.spawnElite());
    for (const [t, type, n] of this.map.rings) ev(t, () => this.ring(type, n));
    for (const [t, type] of this.map.bosses) ev(t, () => this.spawnBoss(type, t >= WIN_TIME - 0.5));
    this.events.sort((a, b) => a.t - b.t);
  }

  private addWeapon(id: string): WeaponState {
    const def = WEAPONS[id];
    const w: WeaponState = {
      id, def, level: 1, timer: 0.4 + rand() * 0.3, dmgMult: 1, cdMult: 1, areaMult: 1, amountAdd: 0,
      pierceAdd: 0, speedMult: 1, durMult: 1, active: false, phase: 0, angle: rand() * TAU,
    };
    if (def.kind === 'Orbit') {
      w.active = true;
      w.phase = 0;
    }
    this.weapons.push(w);
    return w;
  }

  private levelWeapon(w: WeaponState) {
    if (w.level >= 8) return;
    w.level++;
    if (w.level >= 8) {
      w.dmgMult *= 1.4;
      w.amountAdd += 1;
      w.areaMult *= 1.15;
      return;
    }
    const code: GrowthCode = w.def.growth[w.level - 2];
    switch (code) {
      case 'dmg': w.dmgMult *= 1.2; break;
      case 'amt': w.amountAdd += 1; break;
      case 'cd': w.cdMult *= 0.88; break;
      case 'area': w.areaMult *= 1.2; break;
      case 'pierce': w.pierceAdd += 1; break;
      case 'speed': w.speedMult *= 1.25; break;
      case 'dur': w.durMult *= 1.25; break;
    }
  }

  recalc(first = false) {
    const s: BaseStats = { ...this.metaStats };
    for (const id of Object.keys(this.passives)) PASSIVES[id].apply(s, this.passives[id]);
    s.cooldown = Math.max(0.35, s.cooldown);
    this.stats = s;
    const P = this.player;
    const ratio = first ? 1 : P.hp / Math.max(1, P.maxHp);
    const old = P.maxHp;
    P.maxHp = s.maxHp;
    if (first) P.hp = P.maxHp;
    else if (P.maxHp > old) P.hp = Math.min(P.maxHp, P.hp + (P.maxHp - old));
    else P.hp = Math.min(P.hp, P.maxHp * Math.max(ratio, 0));
  }

  // ------------------------------------------------------------ helpers
  schedule(delay: number, fn: () => void) {
    this.delayed.push({ t: delay, fn });
  }

  addFx(kind: string, x: number, y: number, dur: number, o: Partial<Fx> & { d?: Record<string, any> } = {}): Fx { // eslint-disable-line @typescript-eslint/no-explicit-any
    const f: Fx = {
      kind, x, y, t: 0, dur, ang: o.ang ?? 0, size: o.size ?? 1, c1: o.c1 ?? '#fff', c2: o.c2 ?? '#fff',
      follow: o.follow ?? false, z: o.z ?? 1, d: o.d ?? {}, update: o.update,
    };
    if (this.fx.length < 260) this.fx.push(f);
    return f;
  }

  p(o: Partial<Particle> & { x: number; y: number }) {
    if (this.parts.length > 1500) return;
    const q = this.freeParts.pop() || ({} as Particle);
    q.x = o.x; q.y = o.y; q.vx = o.vx ?? 0; q.vy = o.vy ?? 0;
    q.life = q.max = o.life ?? 0.5;
    q.s0 = o.s0 ?? 4; q.s1 = o.s1 ?? 0; q.color = o.color ?? '#fff';
    q.drag = o.drag ?? 0; q.grav = o.grav ?? 0; q.shape = o.shape ?? 0; q.add = o.add ?? true;
    q.rot = o.rot ?? 0; q.vr = o.vr ?? 0; q.a = o.a ?? 1;
    this.parts.push(q);
  }

  burst(x: number, y: number, n: number, color: string, o: { speed?: number; life?: number; size?: number; add?: boolean; shape?: number; grav?: number; drag?: number; ang?: number; spread?: number; end?: number } = {}) {
    for (let i = 0; i < n; i++) {
      const a = (o.ang ?? 0) + (rand() - 0.5) * (o.spread ?? TAU);
      const sp = (o.speed ?? 120) * (0.35 + rand() * 0.75);
      this.p({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: (o.life ?? 0.5) * (0.6 + rand() * 0.6),
        s0: (o.size ?? 4) * (0.6 + rand() * 0.8), s1: o.end ?? 0, color, drag: o.drag ?? 2, grav: o.grav ?? 0,
        shape: o.shape ?? 0, add: o.add ?? true, rot: rand() * TAU, vr: rr(-6, 6),
      });
    }
  }

  text(x: number, y: number, txt: string, color: string, size = 14) {
    if (this.texts.length > 70) return;
    this.texts.push({ x: x + rr(-6, 6), y, vy: -42, life: 0.8, max: 0.8, txt, color, size });
  }

  nearest(x: number, y: number, maxD: number, skip?: Set<number>): Enemy | null {
    let best: Enemy | null = null;
    let bd = maxD * maxD;
    for (const e of this.enemies) {
      if (e.dead || (skip && skip.has(e.id))) continue;
      const dx = e.x - x, dy = e.y - y;
      const raw = dx * dx + dy * dy;
      if (raw > bd * 2.9) continue;
      const d = e.boss ? raw * 0.35 : raw;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  enemiesNear(x: number, y: number, range: number): Enemy[] {
    const out: Enemy[] = [];
    const r2 = range * range;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.x - x, dy = e.y - y;
      if (dx * dx + dy * dy <= r2) out.push(e);
    }
    return out;
  }

  randomTargets(n: number, range: number): { x: number; y: number; e: Enemy | null }[] {
    const P = this.player;
    const c = this.enemiesNear(P.x, P.y, range);
    for (let i = c.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [c[i], c[j]] = [c[j], c[i]];
    }
    const out: { x: number; y: number; e: Enemy | null }[] = [];
    for (let i = 0; i < n; i++) {
      if (c[i]) out.push({ x: c[i].x, y: c[i].y, e: c[i] });
      else {
        const a = rand() * TAU, d = rr(70, Math.min(range, 300));
        out.push({ x: P.x + Math.cos(a) * d, y: P.y + Math.sin(a) * d, e: null });
      }
    }
    return out;
  }

  aim(maxD = 420): { ang: number; t: Enemy | null } {
    const P = this.player;
    const t = this.nearest(P.x, P.y, maxD);
    if (t) return { ang: Math.atan2(t.y - P.y, t.x - P.x), t };
    return { ang: P.aim, t: null };
  }

  private faceAng(ang: number) {
    this.player.face = Math.cos(ang) >= 0 ? 1 : -1;
    this.player.cast = 1;
  }

  private perkMul(): number {
    let m = this.buff;
    if (this.perk === 'rage') m *= 1 + 0.7 * (1 - this.player.hp / Math.max(1, this.player.maxHp));
    return m;
  }
  dmgOf(w: WeaponState) { return w.def.dmg * w.dmgMult * this.stats.might * this.perkMul(); }
  areaOf(w: WeaponState) { return w.def.area * w.areaMult * this.stats.area; }
  sizeOf(w: WeaponState) { return w.areaMult * Math.sqrt(this.stats.area); }
  amountOf(w: WeaponState) { return Math.max(1, w.def.amount + w.amountAdd + this.stats.amount); }
  private isProjKind(w: WeaponState) { return w.def.kind === 'Projectile' || w.def.kind === 'Homing' || w.def.kind === 'Beam'; }
  pierceOf(w: WeaponState) { return w.def.pierce + w.pierceAdd + (this.perk === 'deadeye' && this.isProjKind(w) ? 1 : 0) + this.stats.pierce; }
  speedOf(w: WeaponState) { return w.def.speed * w.speedMult * this.stats.projSpeed; }
  durOf(w: WeaponState) { return w.def.dur * w.durMult * this.stats.duration; }
  cdOf(w: WeaponState) { return Math.max(0.2, w.def.cd * w.cdMult * this.stats.cooldown); }

  roll(w: WeaponState | null, dmg: number, critBonus = 0): { d: number; crit: boolean } {
    let d = dmg;
    if (w) {
      const pw = weaponPower(w.def.id);
      d *= pw === 'magic' ? this.stats.magic : pw === 'support' ? this.stats.support : this.stats.phys;
      if (this.perk === 'deadeye' && this.isProjKind(w)) d *= 1.25;
    }
    const crit = rand() < this.stats.luck + critBonus;
    if (crit) {
      d *= this.perk === 'execute' ? this.stats.critDmg + 1 : this.stats.critDmg;
      if (rand() < Math.min(0.5, this.stats.doubleCrit)) d *= this.stats.critDmg;
    }
    return { d, crit };
  }

  // ------------------------------------------------------------ damage
  hitEnemy(e: Enemy, dmg: number, o: HitOpts = {}) {
    if (e.dead) return;
    e.hp -= dmg;
    e.flash = 0.09;
    if (o.kb && (o.kx !== undefined || o.ky !== undefined)) {
      const mass = (e.boss ? 0.04 : e.elite ? 0.35 : e.r > 20 ? 0.5 : 1) * this.stats.knockback;
      e.kx += (o.kx || 0) * o.kb * mass;
      e.ky += (o.ky || 0) * o.kb * mass;
      const m = Math.hypot(e.kx, e.ky);
      if (m > 650) { e.kx *= 650 / m; e.ky *= 650 / m; }
    }
    if (o.slow && (!e.boss || o.slow < 0.5)) {
      e.slowAmt = Math.max(e.slowAmt, e.boss ? o.slow * 0.5 : o.slow);
      e.slowT = Math.max(e.slowT, o.slowT ?? 1.5);
    }
    if (o.stun && !e.boss) e.stunT = Math.max(e.stunT, o.stun);
    if (o.burn) { e.burnDps = Math.max(e.burnDps, o.burn); e.burnT = Math.max(e.burnT, o.burnT ?? 3); }
    if (o.poison) { e.poisonDps = Math.max(e.poisonDps, o.poison); e.poisonT = Math.max(e.poisonT, o.poisonT ?? 3); }
    const src = o.src ?? 'misc';
    if (!o.quiet || o.crit) {
      this.text(e.x, e.y - e.r - 6, String(Math.max(1, Math.round(dmg))), o.crit ? '#ffe14a' : src === 'dot' ? '#b8ffb0' : '#ffffff', o.crit ? 19 : e.boss ? 15 : 13);
    }
    if (src !== 'dot') {
      this.p({ x: e.x, y: e.y, vx: rr(-60, 60), vy: rr(-60, 60), life: 0.25, s0: o.crit ? 6 : 3.5, s1: 0, color: o.color ?? '#ffffff', drag: 4, shape: 0 });
      if (o.crit) this.burst(e.x, e.y, 5, '#ffe14a', { speed: 160, life: 0.3, size: 2.5, shape: 1 });
      sfx('hit');
    }
    if (src === 'weapon') {
      if (this.perk === 'ignite' && rand() < 0.3 && !o.burn) { e.burnDps = Math.max(e.burnDps, dmg * 0.5 + 4); e.burnT = Math.max(e.burnT, 3); }
      if (this.perk === 'overload' && rand() < 0.18) this.chainFrom(e, 3, 150, Math.max(4, dmg * 0.55), '#a8e6ff');
      if (this.perk === 'rage') {
        this.rageAcc += 0.3;
        if (this.rageAcc >= 1) { this.rageAcc -= 1; this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1); }
      }
      if (this.perk === 'execute' && !e.boss && e.hp > 0 && e.hp < e.maxHp * 0.15) {
        e.hp = 0;
        this.text(e.x, e.y - e.r - 20, 'EXECUTE', '#ff4060', 14);
      }
    }
    if (e.hp <= 0) this.killEnemy(e);
  }

  private chainFrom(e: Enemy, jumps: number, range: number, dmg: number, color: string) {
    const hit = new Set<number>([e.id]);
    const pts = [{ x: e.x, y: e.y }];
    let cur = e;
    for (let i = 0; i < jumps; i++) {
      const n = this.nearest(cur.x, cur.y, range, hit);
      if (!n) break;
      hit.add(n.id);
      pts.push({ x: n.x, y: n.y });
      this.hitEnemy(n, dmg, { src: 'misc', color, stun: 0.2, quiet: true });
      cur = n;
    }
    if (pts.length > 1) this.addFx('bolt', 0, 0, 0.25, { c1: color, c2: '#6a86ff', d: { pts, seed: rand() } });
  }

  aoe(x: number, y: number, R: number, dmg: number, o: HitOpts = {}): number {
    let n = 0;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.x - x, dy = e.y - y;
      const rad = R + e.r * 0.6;
      if (dx * dx + dy * dy <= rad * rad) {
        const d = Math.hypot(dx, dy) || 1;
        this.hitEnemy(e, dmg, { ...o, kx: dx / d, ky: dy / d });
        n++;
      }
    }
    return n;
  }

  private killEnemy(e: Enemy) {
    if (e.dead) return;
    e.dead = true;
    this.kills++;
    const col = e.type === 'slime' || e.type === 'slimeking' ? '#6aff7a' : e.type === 'ghost' ? '#aee8ff' : e.type === 'imp' || e.type === 'demon' ? '#ff7a3a' : e.type === 'bat' ? '#b77aff' : e.type === 'cultist' ? '#d04aff' : '#e8e0c8';
    this.burst(e.x, e.y, e.boss ? 40 : 7, col, { speed: e.boss ? 320 : 130, life: 0.5, size: e.boss ? 7 : 3.5, drag: 3 });
    if (!e.boss) this.p({ x: e.x, y: e.y, vx: 0, vy: -26, life: 0.7, s0: 5, s1: 0, color: '#9fd8ff', drag: 1, shape: 0 });
    this.p({ x: e.x, y: e.y + e.r * 0.5, life: 0.4, s0: e.r * 0.8, s1: e.r * 2, color: '#000000', shape: 3, add: false, a: 0.3 });
    sfx('kill');
    // Kills grant experience and gold automatically — no pickups needed.
    this.gainXp(e.xp);
    this.gold += e.xp * 0.3 * this.stats.greed;
    this.onKillExtras(e);
    const rnd = rand();
    if (rnd < 0.004) this.dropPickup('heart', e.x, e.y, 0);
    else if (rnd < 0.0055) this.dropPickup('bomb', e.x, e.y, 0);
    if (e.elite) {
      this.dropPickup('chest', e.x, e.y, 1);
      this.gold += Math.round(10 * this.stats.greed);
    }
    if (e.boss) {
      this.dropPickup('chest', e.x - 20, e.y, 2);
      this.dropPickup('chest', e.x + 20, e.y, 2);
      this.dropPickup('heart', e.x, e.y + 24, 0);
      this.gold += Math.round(40 * this.stats.greed);
      this.addFx('ring', e.x, e.y, 0.9, { size: 280, c1: col, c2: '#fff' });
      this.shake = 14;
      this.slowT = 0.9;
      this.flashA = 0.5;
      this.flashColor = '#ffffff';
      if (this.boss === e) this.boss = this.enemies.find((x) => x.boss && !x.dead && x !== e) || null;
      // clear boss projectiles
      this.eprojs.length = 0;
      this.hazards.length = 0;
      if (e.final) this.finish(true);
    }
    if (this.perk === 'purge' && rand() < 0.15) {
      this.addFx('boom', e.x, e.y, 0.45, { size: 70, c1: '#fff2b0', c2: '#ff9a2a' });
      this.aoe(e.x, e.y, 70, 18 + this.level * 1.5 * this.stats.might, { src: 'misc', kb: 140, quiet: true, color: '#ffd27a' });
    }
  }

  dropPickup(kind: Pickup['kind'], x: number, y: number, v: number) {
    this.pickups.push({ kind, x, y, v, t: 0, pulled: false, speed: 0, z: 0, zv: kind === 'gem' ? rr(40, 90) : rr(90, 150) });
  }

  // Healing effects scale with Wisdom (healMul).
  heal(n: number) {
    const P = this.player;
    if (n <= 0 || P.hp <= 0) return;
    P.hp = Math.min(P.maxHp, P.hp + n * (1 + this.stats.healMul));
  }

    private onKillExtras(e: Enemy) {
    const st = this.stats;
    if (st.lifesteal > 0 && this.time - this.lastLeech > 0.25 && rand() < st.lifesteal) {
      this.lastLeech = this.time;
      this.heal(3);
      this.p({ x: e.x, y: e.y, vx: 0, vy: -34, life: 0.6, s0: 6, s1: 0, color: '#ff4a6a' });
    }
    let n = 0, min = 0;
    if (e.boss) { n = e.final ? 3 : 2; min = 2; }
    else if (e.elite) { n = 1 + (rand() < 0.35 ? 1 : 0); min = 1; }
    else if (rand() < 0.0022 + this.time * 0.000003) n = 1;
    for (let i = 0; i < n; i++) {
      const it = generateItem({ time: this.time, luck: st.luck + st.find, minRarity: min, boss: e.boss, elite: e.elite });
      if (e.final) this.collectItem(it);
      else this.pickups.push({ kind: 'loot', item: it, x: e.x + (n > 1 ? rr(-30, 30) : 0), y: e.y + (n > 1 ? rr(-30, 30) : 0), v: it.rarity, t: 0, pulled: false, speed: 0, z: 0, zv: rr(150, 230) });
    }
  }

  private collectItem(it: Item) {
    const P = this.player;
    const R = RARITIES[it.rarity];
    this.loot.push(it);
    this.text(P.x, P.y - 62, it.name, R.color, 14);
    this.burst(P.x, P.y - 20, 10 + it.rarity * 6, R.color, { speed: 170, life: 0.7, size: 4, grav: 80 });
    if (it.rarity >= 3) {
      this.addFx('pulse', P.x, P.y, 0.9, { size: 150, c1: R.color, c2: '#ffffff', follow: true, d: { lvl: 2 } });
      this.banner(R.name.toUpperCase() + ' FOUND', it.name, R.color);
    }
    sfx('pick');
  }

  result(win: boolean): RunResult {
    return { win, time: this.time, kills: this.kills, level: this.level, gold: Math.round(this.gold), formId: this.form.id, mapId: this.map.id, loot: this.loot };
  }

  private doDash() {
    const P = this.player;
    let ix = this.input.x, iy = this.input.y;
    let m = Math.hypot(ix, iy);
    if (m < 0.1) {
      ix = Math.cos(P.aim);
      iy = Math.sin(P.aim);
      m = 1;
    }
    ix /= m;
    iy /= m;
    P.dashT = 0.17;
    P.dashCd = this.dashMax;
    P.iframes = Math.max(P.iframes, 0.32);
    P.vx = ix * this.stats.speed * 3.4;
    P.vy = iy * this.stats.speed * 3.4;
    if (Math.abs(ix) > 0.15) P.face = ix > 0 ? 1 : -1;
    this.addFx('ghost', P.x, P.y, 0.45, { d: { face: P.face, moving: true, t: this.time } });
    this.burst(P.x, P.y - 14, 10, this.form.palette.glow, { speed: 170, life: 0.4, size: 4 });
    sfx('dash');
  }

  gainXp(v: number) {
    this.xp += v * this.stats.growth * (1 + this.stats.xpGain);
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level++;
      this.xpNext = xpFor(this.level);
      this.pendingChoices++;
      const P = this.player;
      this.addFx('ring', P.x, P.y, 0.7, { size: 110, c1: '#ffe27a', c2: '#fff', follow: true });
      this.burst(P.x, P.y, 16, '#ffe27a', { speed: 190, life: 0.6, size: 4 });
      sfx('level');
    }
  }

  hurtPlayer(raw: number) {
    const P = this.player;
    if (this.state === 'ending') return;
    if (P.iframes > 0 || P.invuln > 0) return;
    const dodgeC = Math.min(0.6, this.stats.dodge + (this.perk === 'shadowstep' ? 0.22 : 0));
    if (dodgeC > 0 && rand() < dodgeC) {
      P.iframes = 0.35;
      this.text(P.x, P.y - 54, 'DODGE', '#d8b8ff', 14);
      this.addFx('ghost', P.x, P.y, 0.5, { d: { face: P.face, moving: P.moving, t: this.time } });
      this.burst(P.x, P.y - 20, 10, this.form.palette.glow, { speed: 140, life: 0.5, size: 4 });
      return;
    }
    let dmg = Math.max(1, Math.round(Math.max(Math.ceil(raw * 0.3), raw - this.stats.armor) * (1 - Math.min(0.6, this.stats.resist))));
    // Block: chance to halve incoming damage (Strength/Alacrity/Luck).
    if (this.stats.block > 0 && rand() < Math.min(0.35, this.stats.block)) {
      dmg = Math.max(1, Math.round(dmg * 0.5));
      this.text(P.x, P.y - 70, 'BLOCK', '#8fd8ff', 14);
    }
    P.hp -= dmg;
    P.iframes = 0.65;
    P.hurt = 0.3;
    this.hurtFlash = 0.5;
    this.shake = Math.max(this.shake, 7);
    this.text(P.x, P.y - 54, '-' + dmg, '#ff5a5a', 17);
    this.burst(P.x, P.y - 18, 9, '#ff4a4a', { speed: 150, life: 0.45, size: 4 });
    sfx('hurt');
    if (this.stats.thorns > 0) {
      this.addFx('ring', P.x, P.y, 0.4, { size: 80, c1: '#7dff7a', c2: '#ffffff', follow: true });
      this.aoe(P.x, P.y, 75, this.stats.thorns * this.stats.might, { src: 'misc', kb: 240, quiet: true, color: '#7dff7a' });
    }
    if (this.perk === 'aegis' && P.aegisCd <= 0) {
      P.aegisCd = 3.2;
      this.addFx('pulse', P.x, P.y, 0.7, { size: 190, c1: '#ffe9a0', c2: '#ffffff', follow: true });
      this.aoe(P.x, P.y, 190, 26 + this.level * 2.2 * this.stats.might, { src: 'misc', kb: 520, stun: 0.5, color: '#ffe9a0' });
      this.shake = Math.max(this.shake, 9);
      sfx('pulse');
    }
    if (P.hp <= 0) {
      if (this.revives > 0) {
        this.revives--;
        P.hp = P.maxHp * 0.6;
        P.invuln = 3;
        this.addFx('pulse', P.x, P.y, 1, { size: 420, c1: '#fff2b0', c2: '#ffffff', follow: true });
        this.aoe(P.x, P.y, 420, 9999, { src: 'misc', kb: 700, quiet: true });
        this.eprojs.length = 0;
        this.flashA = 0.8;
        this.flashColor = '#fff4c0';
        this.banner('REVIVED', 'Second Chance', '#ffe27a');
      } else {
        this.finish(false);
      }
    }
  }

  private finish(win: boolean) {
    if (this.state === 'ending') return;
    this.state = 'ending';
    this.won = win;
    this.endTimer = win ? 2.6 : 1.8;
    if (win) {
      for (const p of this.pickups) if (p.kind === 'loot' && p.item) this.loot.push(p.item);
      this.pickups = this.pickups.filter((p) => p.kind !== 'loot');
    }
    this.slowT = win ? 1.5 : 1.0;
    const P = this.player;
    if (!win) {
      this.addFx('boom', P.x, P.y, 0.8, { size: 120, c1: '#ffffff', c2: '#ff3a3a' });
      this.burst(P.x, P.y - 16, 40, '#ff6a6a', { speed: 300, life: 0.9, size: 5 });
      P.hidden = true;
    }
    sfx(win ? 'win' : 'lose');
  }

  private banner(t: string, s: string, c: string) {
    this.opts.onBanner?.(t, s, c);
  }

  // ------------------------------------------------------------ spawning
  private enemyMul() {
    const m = this.time / 60;
    return {
      hp: this.map.hpMul * (1 + 0.42 * m + 0.05 * m * m),
      dmg: this.map.dmgMul * (1 + 0.12 * m),
      spd: 1 + 0.02 * m,
    };
  }

  spawnEnemy(type: string, x: number, y: number, o: { elite?: boolean; hpMul?: number } = {}): Enemy {
    const def = ENEMIES[type];
    const m = this.enemyMul();
    const elite = !!o.elite;
    const e: Enemy = {
      id: this.nextId++, type, def, x, y, kx: 0, ky: 0,
      hp: def.hp * (def.boss ? this.map.hpMul * (1 + 0.12 * (this.time / 60)) : m.hp) * (elite ? 9 : 1) * (o.hpMul ?? 1), maxHp: 0,
      r: def.r * (elite ? 1.35 : 1), speed: def.speed * Math.min(1.35, m.spd) * (elite ? 0.9 : 1) * rr(0.92, 1.08),
      dmg: def.dmg * m.dmg * (elite ? 1.3 : 1), xp: def.xp * (elite ? 6 : 1), flash: 0, t: rand() * 10, spawn: def.boss ? 1 : 0,
      slowT: 0, slowAmt: 0, burnT: 0, burnDps: 0, poisonT: 0, poisonDps: 0, stunT: 0, dotAcc: 0, elite, boss: !!def.boss, final: false,
      phase: rand() * TAU, a1: rr(2, 4), a2: rr(3, 5), a3: rr(6, 9), a4: rr(5, 8), st: 0, stT: 0, sx: 0, sy: 0, face: 1, dead: false, cd: {},
      shootT: rr(1, 3),
    };
    e.maxHp = e.hp;
    this.enemies.push(e);
    return e;
  }

  private spawnPos(dist?: number) {
    const P = this.player;
    const a = rand() * TAU;
    const d = dist ?? this.viewR + 50 + rand() * 60;
    return { x: P.x + Math.cos(a) * d, y: P.y + Math.sin(a) * d };
  }

  private spawnRandom() {
    const t = this.time;
    const min = t / 60;
    let total = 0;
    const cand: [EnemyDef, number][] = [];
    for (const id of Object.keys(this.map.enemies)) {
      const d = ENEMIES[id];
      if (!d || d.boss || t < d.from || t > d.to) continue;
      let w = this.map.enemies[id];
      if (id === 'bat') w *= Math.max(0.25, 1 - min * 0.08);
      if (id === 'slime') w *= Math.max(0.2, 1 - min * 0.09);
      total += w;
      cand.push([d, w]);
    }
    if (cand.length === 0) return;
    let r = rand() * total;
    let chosen = cand[0][0];
    for (const [d, w] of cand) {
      r -= w;
      if (r <= 0) { chosen = d; break; }
    }
    const pos = this.spawnPos();
    this.spawnEnemy(chosen.id, pos.x, pos.y);
  }

  private ring(type: string, n: number) {
    const P = this.player;
    this.banner('HORDE INCOMING', 'They are surrounding you!', '#ff8a6a');
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const d = this.viewR * 0.95;
      this.spawnEnemy(type, P.x + Math.cos(a) * d, P.y + Math.sin(a) * d);
    }
  }

  private spawnElite() {
    const t = this.time;
    const ids = Object.keys(this.map.enemies).filter((id) => !ENEMIES[id].boss && ENEMIES[id].from <= t && id !== 'bat');
    if (ids.length === 0) return;
    const type = ids[Math.min(ids.length - 1, Math.floor(rand() * ids.length))];
    const pos = this.spawnPos();
    this.spawnEnemy(type, pos.x, pos.y, { elite: true });
    this.eliteIdx++;
    this.banner('ELITE', ENEMIES[type].name + ' appears — it guards a treasure', '#ffd54a');
  }

  private spawnBoss(type: string, final = false) {
    const pos = this.spawnPos(this.viewR * 0.8);
    const e = this.spawnEnemy(type, pos.x, pos.y);
    e.a1 = 3; e.a2 = 4; e.a3 = 7; e.a4 = 6;
    e.final = final;
    this.boss = e;
    this.banner(final ? 'FINAL BOSS' : 'BOSS', e.def.name, '#ff4a5a');
    this.addFx('ring', pos.x, pos.y, 1.2, { size: 260, c1: '#ff4a5a', c2: '#ffffff' });
    this.shake = 10;
    sfx('boss');
  }

  private shootE(x: number, y: number, ang: number, speed: number, dmg: number, color: string, r = 7) {
    if (this.eprojs.length > 220) return;
    this.eprojs.push({ x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r, dmg: dmg * this.enemyMul().dmg, life: 6, color, t: 0 });
  }

  private radial(x: number, y: number, n: number, speed: number, dmg: number, color: string, off = 0) {
    for (let i = 0; i < n; i++) this.shootE(x, y, off + (i / n) * TAU, speed, dmg, color);
  }

  private hazard(x: number, y: number, r: number, delay: number, dmg: number, color: string) {
    this.hazards.push({ x, y, r, t: 0, delay, dmg: dmg * this.enemyMul().dmg, color });
  }

  // ------------------------------------------------------------ main update
  update(rawDt: number) {
    let dt = Math.min(rawDt, 0.05);
    if (this.slowT > 0) {
      this.slowT -= rawDt;
      dt *= 0.3;
    }
    if (this.state === 'levelup') return;
    if (this.state === 'ending') {
      this.endTimer -= rawDt;
      this.updateFx(dt);
      this.updateParticles(dt);
      this.updateTexts(dt);
      this.updateCam(dt);
      if (this.endTimer <= 0) {
        this.endTimer = 9999;
        this.opts.onEnd?.(this.result(this.won));
      }
      return;
    }
    this.time += dt;
    this.updatePlayer(dt);
    this.player.faceSm += (this.player.face - this.player.faceSm) * Math.min(1, dt * 15);
    this.director(dt);
    this.updateEnemies(dt);
    this.updateWeapons(dt);
    this.updatePets(dt);
    this.updateProjs(dt);
    this.updateEProjs(dt);
    this.updateZones(dt);
    this.updatePickups(dt);
    this.updateHazards(dt);
    this.updateFx(dt);
    this.updateParticles(dt);
    this.updateTexts(dt);
    this.updateDelayed(dt);
    this.updateCam(dt);
    if (this.flashA > 0) this.flashA = Math.max(0, this.flashA - dt * 1.8);
    if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt * 1.5);
    this.shake *= Math.exp(-9 * dt);
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.hudT -= dt;
    if (this.hudT <= 0) {
      this.hudT = 0.1;
      this.emitHud();
    }
    if (this.pendingChoices > 0 && this.state === 'play') this.openLevelUp();
  }

  private updateCam(dt: number) {
    const P = this.player;
    const k = Math.min(1, dt * 9);
    this.cam.x += (P.x - this.cam.x) * k;
    this.cam.y += (P.y - this.cam.y) * k;
  }

  emitHud() {
    const P = this.player;
    this.opts.onHud?.({
      hp: P.hp, maxHp: P.maxHp, xp: this.xp, xpNext: this.xpNext, level: this.level, time: this.time, kills: this.kills,
      gold: Math.round(this.gold), ultCd: Math.max(0, this.ultCd), ultMax: this.ultMax, ultName: this.cls.ult.name,
      weapons: this.weapons.map((w) => ({ id: w.id, level: w.level })),
      passives: Object.keys(this.passives).map((id) => ({ id, level: this.passives[id] })),
      boss: this.boss && !this.boss.dead ? { name: this.boss.def.name, hp: Math.max(0, this.boss.hp), maxHp: this.boss.maxHp } : null,
      rerolls: this.rerolls,
      enemies: this.enemies.length,
      loot: this.loot.length,
      dashCd: Math.max(0, P.dashCd),
      dashMax: this.dashMax,
    });
  }

  private updateDelayed(dt: number) {
    const cur = this.delayed;
    this.delayed = [];
    for (const d of cur) {
      d.t -= dt;
      if (d.t <= 0) d.fn();
      else this.delayed.push(d);
    }
  }

  // ------------------------------------------------------------ player
  private updatePlayer(dt: number) {
    const P = this.player;
    let ix = this.input.x, iy = this.input.y;
    const m = Math.hypot(ix, iy);
    if (m > 1) { ix /= m; iy /= m; }
    if (P.boost > 0) P.boost -= dt;
    const sp = this.stats.speed * (P.boost > 0 ? 1.25 : 1);
    const k = Math.min(1, dt * 14);
    if (P.dashCd > 0) P.dashCd -= dt;
    if (this.wantDash) {
      this.wantDash = false;
      if (P.dashCd <= 0 && !P.hidden) this.doDash();
    }
    if (P.dashT > 0) {
      P.dashT -= dt;
      P.vx *= Math.exp(-1.8 * dt);
      P.vy *= Math.exp(-1.8 * dt);
      if (rand() < dt * 40) this.addFx('ghost', P.x, P.y, 0.32, { d: { face: P.face, moving: true, t: this.time } });
    } else {
      P.vx += (ix * sp - P.vx) * k;
      P.vy += (iy * sp - P.vy) * k;
    }
    P.x += P.vx * dt;
    P.y += P.vy * dt;
    P.moving = Math.hypot(P.vx, P.vy) > 14;
    if (m > 0.1) {
      P.aim = Math.atan2(iy, ix);
      if (Math.abs(ix) > 0.15) P.face = ix > 0 ? 1 : -1;
    }
    P.walkT += dt;
    if (P.iframes > 0) P.iframes -= dt;
    if (P.invuln > 0) P.invuln -= dt;
    if (P.hurt > 0) P.hurt -= dt;
    if (P.aegisCd > 0) P.aegisCd -= dt;
    if (P.cast > 0) P.cast = Math.max(0, P.cast - dt * 4.5);
    this.regenAcc += this.stats.regen * dt;
    if (this.regenAcc >= 1) {
      this.regenAcc -= 1;
      this.heal(1);
    }
    this.ultCd -= dt;
    if (this.wantUlt) {
      this.wantUlt = false;
      if (this.ultCd <= 0) this.castUlt();
    }
    if (P.moving && !P.hidden) {
      P.dustT -= dt;
      if (P.dustT <= 0) {
        P.dustT = 0.1;
        this.p({ x: P.x - P.vx * 0.04, y: P.y + 2, vx: -P.vx * 0.1, vy: rr(-12, -2), life: 0.45, s0: 4, s1: 9, color: '#b8c8a0', drag: 2, shape: 3, add: false, a: 0.22 });
      }
    }
    if (this.form.tier === 1 && rand() < dt * 8) {
      const a = rand() * TAU;
      this.p({ x: P.x + Math.cos(a) * 22, y: P.y - 4, vx: 0, vy: -rr(20, 45), life: 0.9, s0: 2.6, s1: 0, color: this.form.palette.glow, shape: 0 });
    }
  }

  // ------------------------------------------------------------ director / enemies
  private director(dt: number) {
    const min = this.time / 60;
    while (this.events.length && this.events[0].t <= this.time) this.events.shift()!.fn();
    const bossMul = this.boss ? 0.55 : 1;
    const target = Math.min(24 + min * 24 + min * min * 0.9, 300) * this.map.spawnMul * bossMul;
    this.spawnT -= dt;
    if (this.spawnT <= 0 && this.enemies.length < target) {
      const batch = 1 + Math.floor(min / 2.5) + (rand() < 0.3 ? 1 : 0);
      for (let i = 0; i < batch; i++) this.spawnRandom();
      this.spawnT = Math.max(0.1, 0.6 - min * 0.04);
    }
    // map-themed ambient hazard volleys
    if (this.time > 50) {
      this.hazardT -= dt;
      if (this.hazardT <= 0) {
        this.hazardT = this.map.hazard.interval * rr(0.85, 1.15);
        const P = this.player;
        for (let i = 0; i < this.map.hazard.count; i++) {
          const a = rand() * TAU;
          const d = rr(30, this.viewR * 0.72);
          this.hazard(P.x + Math.cos(a) * d, P.y + Math.sin(a) * d, rr(46, 82), rr(1.5, 2.5), this.map.hazard.dmg, this.map.hazard.color);
        }
      }
    }
  }

  private updateEnemies(dt: number) {
    const P = this.player;
    const em = this.enemyMul();
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.t += dt;
      if (e.flash > 0) e.flash -= dt;
      if (e.spawn < 1) e.spawn = Math.min(1, e.spawn + dt * 3);
      // damage over time
      if (e.burnT > 0 || e.poisonT > 0) {
        e.dotAcc += dt;
        if (e.burnT > 0) {
          e.burnT -= dt;
          if (rand() < dt * 14) this.p({ x: e.x + rr(-e.r, e.r) * 0.6, y: e.y + rr(-e.r, 0), vx: 0, vy: -rr(30, 60), life: 0.4, s0: 4, s1: 0, color: rand() < 0.5 ? '#ff8a2a' : '#ffd25a' });
        }
        if (e.poisonT > 0) {
          e.poisonT -= dt;
          if (rand() < dt * 8) this.p({ x: e.x + rr(-e.r, e.r) * 0.6, y: e.y + rr(-e.r, 0), vx: 0, vy: -rr(20, 40), life: 0.5, s0: 3, s1: 0, color: '#8aff5a' });
        }
        if (e.dotAcc >= 0.5) {
          const dps = (e.burnT > 0 ? e.burnDps : 0) + (e.poisonT > 0 ? e.poisonDps : 0);
          e.dotAcc = 0;
          if (dps > 0) this.hitEnemy(e, dps * 0.5, { src: 'dot', quiet: true });
          if (e.dead) continue;
        }
      }
      const dx = P.x - e.x, dy = P.y - e.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      const nx = dx / dist, ny = dy / dist;
      let sp = e.speed;
      if (e.slowT > 0) { e.slowT -= dt; sp *= 1 - e.slowAmt; if (e.slowT <= 0) e.slowAmt = 0; }
      let mx = 0, my = 0;
      if (e.stunT > 0) e.stunT -= dt;
      else if (e.spawn >= 0.6) {
        switch (e.def.ai) {
          case 'melee':
            mx = nx * sp; my = ny * sp;
            break;
          case 'flyer': {
            const w = Math.sin(e.t * 3 + e.phase) * 0.7;
            const ax = nx * Math.cos(w) - ny * Math.sin(w), ay = nx * Math.sin(w) + ny * Math.cos(w);
            mx = ax * sp; my = ay * sp;
            break;
          }
          case 'ranged': {
            const want = dist > 250 ? 1 : dist < 170 ? -0.7 : 0.15;
            mx = nx * sp * want + -ny * sp * 0.25; my = ny * sp * want + nx * sp * 0.25;
            e.shootT -= dt;
            if (e.shootT <= 0 && dist < 460) {
              e.shootT = rr(2.2, 3.2);
              this.shootE(e.x, e.y, Math.atan2(dy, dx), 175, e.dmg * 0.9 / em.dmg, '#ff4a8a', 7);
              this.p({ x: e.x, y: e.y - 8, life: 0.25, s0: 10, s1: 0, color: '#ff4a8a' });
            }
            break;
          }
          case 'charger': {
            if (e.st === 0) {
              mx = nx * sp; my = ny * sp;
              e.stT -= dt;
              if (e.stT <= 0 && dist < 380 && dist > 90) { e.st = 1; e.stT = 0.45; e.sx = nx; e.sy = ny; }
              if (e.st === 0 && e.stT <= 0) e.stT = rr(2, 3.5);
            } else if (e.st === 1) {
              e.stT -= dt;
              if (rand() < dt * 30) this.p({ x: e.x, y: e.y - 6, vx: rr(-20, 20), vy: -rr(20, 50), life: 0.3, s0: 4, color: '#ffb347' });
              if (e.stT <= 0) { e.st = 2; e.stT = 0.5; }
            } else {
              mx = e.sx * sp * 3.4; my = e.sy * sp * 3.4;
              e.stT -= dt;
              if (rand() < dt * 40) this.p({ x: e.x, y: e.y, life: 0.3, s0: 5, s1: 0, color: '#ff6a2a' });
              if (e.stT <= 0) { e.st = 0; e.stT = rr(2.5, 4); }
            }
            break;
          }
          case 'boss': {
            const r = this.bossAI(e, dt, nx, ny, dist);
            mx = r[0]; my = r[1];
            break;
          }
        }
      }
      e.x += (mx + e.kx) * dt;
      e.y += (my + e.ky) * dt;
      const decay = Math.exp(-8 * dt);
      e.kx *= decay; e.ky *= decay;
      if (Math.abs(mx) > 2) e.face = mx > 0 ? 1 : -1;
      if (dist < e.r + 9) this.hurtPlayer(e.dmg);
      if (dist > this.viewR * 2.3 && !e.boss) {
        const a = Math.atan2(-dy, -dx) + rr(-1.2, 1.2) + Math.PI;
        e.x = P.x + Math.cos(a) * (this.viewR + 60);
        e.y = P.y + Math.sin(a) * (this.viewR + 60);
      }
    }
    this.separate(dt);
  }

  private separate(dt: number) {
    const cs = 44;
    const grid = this.grid;
    grid.clear();
    for (const e of this.enemies) {
      if (e.dead) continue;
      const key = Math.floor(e.x / cs) * 100003 + Math.floor(e.y / cs);
      const a = grid.get(key);
      if (a) a.push(e);
      else grid.set(key, [e]);
    }
    const k = Math.min(1, dt * 10);
    for (const e of this.enemies) {
      if (e.dead || e.boss) continue;
      const cx = Math.floor(e.x / cs), cy = Math.floor(e.y / cs);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const a = grid.get((cx + ox) * 100003 + (cy + oy));
          if (!a) continue;
          for (const o of a) {
            if (o === e) continue;
            const dx = e.x - o.x, dy = e.y - o.y;
            const min = (e.r + o.r) * 0.8;
            const d2 = dx * dx + dy * dy;
            if (d2 < min * min && d2 > 0.0001) {
              const d = Math.sqrt(d2);
              const push = (min - d) * 0.5 * k * (o.boss ? 2 : 1);
              e.x += (dx / d) * push;
              e.y += (dy / d) * push;
            }
          }
        }
      }
    }
  }

  private bossAI(e: Enemy, dt: number, nx: number, ny: number, dist: number): [number, number] {
    const P = this.player;
    let sp = e.speed;
    e.a1 -= dt; e.a2 -= dt; e.a3 -= dt; e.a4 -= dt;
    const toP = Math.atan2(P.y - e.y, P.x - e.x);
    switch (e.type) {
      case 'slimeking': {
        sp *= 0.4 + 1.1 * Math.abs(Math.sin(e.t * 2));
        if (e.a2 <= 0) {
          e.a2 = 3.4;
          this.radial(e.x, e.y, 12, 150, 9, '#7dffb0', rand() * TAU);
          this.addFx('ring', e.x, e.y, 0.5, { size: 90, c1: '#7dffb0', c2: '#fff' });
        }
        if (e.a1 <= 0) {
          e.a1 = 6.5;
          for (let i = 0; i < 5; i++) {
            const a = rand() * TAU;
            this.spawnEnemy('slime', e.x + Math.cos(a) * 70, e.y + Math.sin(a) * 70);
          }
        }
        break;
      }
      case 'colossus': {
        if (e.a1 <= 0) {
          e.a1 = 2.8;
          for (let i = -2; i <= 2; i++) this.shootE(e.x, e.y, toP + i * 0.2, 200, 12, '#efe6c8', 8);
        }
        if (e.a2 <= 0) {
          e.a2 = 7;
          for (let i = 0; i < 4; i++) this.hazard(P.x + (i ? rr(-110, 110) : 0), P.y + (i ? rr(-110, 110) : 0), 78, 1 + i * 0.12, 26, '#ffd070');
        }
        if (e.a3 <= 0) {
          e.a3 = 11;
          for (let i = 0; i < 8; i++) {
            const a = rand() * TAU;
            this.spawnEnemy('skeleton', e.x + Math.cos(a) * 80, e.y + Math.sin(a) * 80);
          }
        }
        break;
      }
      case 'demon': {
        if (e.st === 1) {
          e.stT -= dt;
          sp = 0;
          if (e.stT <= 0) { e.st = 2; e.stT = 0.65; }
        } else if (e.st === 2) {
          e.stT -= dt;
          sp = 520;
          if (rand() < dt * 50) this.p({ x: e.x, y: e.y, life: 0.5, s0: 18, s1: 0, color: '#ff6a2a' });
          if (e.stT <= 0) e.st = 0;
          return [e.sx * sp, e.sy * sp];
        } else {
          if (e.a1 <= 0) {
            e.a1 = 2.4;
            for (let i = -1; i <= 1; i++) this.shootE(e.x, e.y, toP + i * 0.22, 230, 15, '#ff7a2a', 9);
          }
          if (e.a2 <= 0) {
            e.a2 = 6.5;
            this.radial(e.x, e.y, 20, 190, 12, '#ff5a2a', rand() * TAU);
            this.addFx('ring', e.x, e.y, 0.6, { size: 130, c1: '#ff7a2a', c2: '#fff' });
          }
          if (e.a3 <= 0) {
            e.a3 = 8.5;
            e.st = 1; e.stT = 0.8; e.sx = nx; e.sy = ny;
            this.addFx('aim', e.x, e.y, 0.8, { ang: Math.atan2(ny, nx), size: 520, c1: '#ff3a3a', c2: '#fff' });
          }
          if (e.a4 <= 0) {
            e.a4 = 10;
            for (let i = 0; i < 3; i++) this.hazard(P.x + rr(-130, 130), P.y + rr(-130, 130), 70, 1.0 + i * 0.15, 24, '#ff6a2a');
          }
        }
        break;
      }
      case 'reaper': {
        if (e.a1 <= 0) {
          e.a1 = 2.6;
          for (let i = -3; i <= 3; i++) this.shootE(e.x, e.y, toP + i * 0.17, 210, 16, '#b46aff', 8);
        }
        if (e.a2 <= 0) {
          e.a2 = 6;
          for (let i = 0; i < 5; i++) this.hazard(P.x + (i ? rr(-160, 160) : 0), P.y + (i ? rr(-160, 160) : 0), 72, 0.9 + i * 0.1, 30, '#b46aff');
        }
        if (e.a3 <= 0) {
          e.a3 = 9;
          for (let i = 0; i < 10; i++) {
            const a = rand() * TAU;
            this.spawnEnemy('ghost', e.x + Math.cos(a) * 90, e.y + Math.sin(a) * 90);
          }
        }
        if (e.a4 <= 0) {
          e.a4 = 8;
          this.burst(e.x, e.y, 24, '#6af0ff', { speed: 200, life: 0.6, size: 6 });
          const a = rand() * TAU;
          e.x = P.x + Math.cos(a) * 190;
          e.y = P.y + Math.sin(a) * 190;
          this.burst(e.x, e.y, 24, '#6af0ff', { speed: 200, life: 0.6, size: 6 });
          this.addFx('ring', e.x, e.y, 0.5, { size: 110, c1: '#6af0ff', c2: '#fff' });
        }
        if (dist < 120) sp *= 0.5;
        break;
      }
      case 'treant': {
        sp *= 0.45 + 0.7 * Math.abs(Math.sin(e.t * 1.6));
        if (e.a1 <= 0) {
          e.a1 = 3.2;
          this.radial(e.x, e.y, 14, 155, 11, '#7dff8a', rand() * TAU);
          this.addFx('ring', e.x, e.y, 0.55, { size: 110, c1: '#7dff8a', c2: '#fff' });
        }
        if (e.a2 <= 0) {
          e.a2 = 7;
          for (let i = 0; i < 4; i++) this.hazard(P.x + (i ? rr(-130, 130) : 0), P.y + (i ? rr(-130, 130) : 0), 84, 1.1 + i * 0.12, 26, '#8aff5a');
        }
        if (e.a3 <= 0) {
          e.a3 = 10;
          for (let i = 0; i < 4; i++) {
            const a = rand() * TAU;
            this.spawnEnemy(i % 2 ? 'shroom' : 'spider', e.x + Math.cos(a) * 85, e.y + Math.sin(a) * 85);
          }
        }
        break;
      }
      case 'icegiant': {
        if (e.a1 <= 0) {
          e.a1 = 2.6;
          for (let i = -2; i <= 2; i++) this.shootE(e.x, e.y, toP + i * 0.2, 210, 13, '#bfe8ff', 8);
        }
        if (e.a2 <= 0) {
          e.a2 = 6.5;
          for (let i = 0; i < 4; i++) this.hazard(P.x + (i ? rr(-120, 120) : 0), P.y + (i ? rr(-120, 120) : 0), 78, 1 + i * 0.12, 26, '#8adcff');
        }
        if (e.a3 <= 0) {
          e.a3 = 11;
          for (let i = 0; i < 6; i++) {
            const a = rand() * TAU;
            this.spawnEnemy(i % 2 ? 'iceslime' : 'snowbat', e.x + Math.cos(a) * 80, e.y + Math.sin(a) * 80);
          }
        }
        if (e.a4 <= 0) {
          e.a4 = 9;
          this.radial(e.x, e.y, 16, 175, 12, '#bfe8ff', rand() * TAU);
        }
        break;
      }
      case 'frostwraith': {
        if (e.a1 <= 0) {
          e.a1 = 2.4;
          for (let i = -3; i <= 3; i++) this.shootE(e.x, e.y, toP + i * 0.17, 215, 15, '#8adcff', 8);
        }
        if (e.a2 <= 0) {
          e.a2 = 5.5;
          for (let i = 0; i < 5; i++) this.hazard(P.x + (i ? rr(-150, 150) : 0), P.y + (i ? rr(-150, 150) : 0), 72, 0.9 + i * 0.1, 28, '#bfe9ff');
        }
        if (e.a3 <= 0) {
          e.a3 = 9;
          for (let i = 0; i < 8; i++) {
            const a = rand() * TAU;
            this.spawnEnemy('frostshade', e.x + Math.cos(a) * 90, e.y + Math.sin(a) * 90);
          }
        }
        if (e.a4 <= 0) {
          e.a4 = 8;
          this.burst(e.x, e.y, 24, '#bfe8ff', { speed: 200, life: 0.6, size: 6 });
          const a = rand() * TAU;
          e.x = P.x + Math.cos(a) * 195;
          e.y = P.y + Math.sin(a) * 195;
          this.burst(e.x, e.y, 24, '#bfe8ff', { speed: 200, life: 0.6, size: 6 });
          this.addFx('ring', e.x, e.y, 0.5, { size: 110, c1: '#bfe8ff', c2: '#fff' });
        }
        if (dist < 120) sp *= 0.55;
        break;
      }
      case 'magmatitan': {
        if (e.st === 1) {
          e.stT -= dt;
          sp = 0;
          if (e.stT <= 0) { e.st = 2; e.stT = 0.65; }
        } else if (e.st === 2) {
          e.stT -= dt;
          sp = 500;
          if (rand() < dt * 50) this.p({ x: e.x, y: e.y, life: 0.5, s0: 18, s1: 0, color: '#ff8a3a' });
          if (e.stT <= 0) e.st = 0;
          return [e.sx * sp, e.sy * sp];
        } else {
          if (e.a1 <= 0) {
            e.a1 = 2.2;
            for (let i = -1; i <= 1; i++) this.shootE(e.x, e.y, toP + i * 0.22, 240, 16, '#ff9a3a', 9);
          }
          if (e.a2 <= 0) {
            e.a2 = 6;
            for (let i = 0; i < 5; i++) this.hazard(P.x + rr(-150, 150), P.y + rr(-150, 150), 74, 1.0 + i * 0.12, 28, '#ff7a2a');
          }
          if (e.a3 <= 0) {
            e.a3 = 8;
            e.st = 1; e.stT = 0.8; e.sx = nx; e.sy = ny;
            this.addFx('aim', e.x, e.y, 0.8, { ang: Math.atan2(ny, nx), size: 520, c1: '#ff3a3a', c2: '#fff' });
          }
          if (e.a4 <= 0) {
            e.a4 = 10;
            this.radial(e.x, e.y, 18, 185, 13, '#ff8a3a', rand() * TAU);
          }
        }
        break;
      }
    }
    return [nx * sp, ny * sp];
  }

  // ------------------------------------------------------------ weapons
  private updateWeapons(dt: number) {
    this.orbs.length = 0;
    for (const w of this.weapons) {
      if (w.def.kind === 'Orbit') {
        this.updateOrbit(w, dt);
        continue;
      }
      w.timer -= dt;
      if (w.timer <= 0) {
        if (this.fire(w)) w.timer = this.cdOf(w);
        else w.timer = 0.2;
      }
    }
  }

  private updateOrbit(w: WeaponState, dt: number) {
    const P = this.player;
    const def = w.def;
    w.phase += dt;
    if (w.active) {
      w.angle += def.speed * w.speedMult * dt * (this.stats.projSpeed > 1 ? Math.sqrt(this.stats.projSpeed) : 1);
      if (w.phase >= this.durOf(w)) { w.active = false; w.phase = 0; }
    } else if (w.phase >= this.cdOf(w)) {
      w.active = true;
      w.phase = 0;
      this.burst(P.x, P.y - 16, 10, def.color, { speed: 120, life: 0.4, size: 3.5 });
      sfx('holy');
    }
    if (!w.active) return;
    const dur = this.durOf(w);
    const sIn = Math.min(1, w.phase / 0.3);
    const sOut = Math.min(1, (dur - w.phase) / 0.3);
    const s = Math.max(0, Math.min(sIn, sOut));
    const n = this.amountOf(w);
    const R = this.areaOf(w) * (0.3 + 0.7 * s);
    const dmg = this.dmgOf(w);
    const orbR = def.id === 'halo' ? 26 : def.id === 'shield' ? 17 : 15;
    for (let i = 0; i < n; i++) {
      const a = w.angle + (i / n) * TAU;
      const ox = P.x + Math.cos(a) * R, oy = P.y - 14 + Math.sin(a) * R * 0.9;
      this.orbs.push({ x: ox, y: oy, ang: a, wid: w.id, s, color: def.color, color2: def.color2 });
      if (rand() < dt * 18) this.p({ x: ox, y: oy, vx: rr(-10, 10), vy: rr(-10, 10), life: 0.4, s0: 3.5, s1: 0, color: def.color2 });
      for (const e of this.enemies) {
        if (e.dead) continue;
        const dx = e.x - ox, dy = e.y - oy;
        const rad = orbR + e.r;
        if (dx * dx + dy * dy < rad * rad && this.canHit(e, w.id + i, 0.55)) {
          const d = Math.hypot(dx, dy) || 1;
          const { d: dd, crit } = this.roll(w, dmg);
          this.hitEnemy(e, dd, { crit, kx: dx / d, ky: dy / d, kb: 210, src: 'weapon', color: def.color });
          this.burst(e.x, e.y, 4, def.color, { speed: 120, life: 0.3, size: 2.6, shape: 1 });
        }
      }
    }
  }

  canHit(e: Enemy, key: string, interval: number): boolean {
    if ((e.cd[key] || 0) > this.time) return false;
    e.cd[key] = this.time + interval;
    return true;
  }

  // ------------------------------------------------------------ pets (Summoner)
  private fSummon(w: WeaponState): boolean {
    const want = Math.min(4, this.amountOf(w));
    const types: Pet['type'][] = ['wolf', 'fox', 'golem', 'griffin'];
    while (this.pets.length < want) {
      const type = types[this.pets.length % types.length];
      const a = rand() * TAU;
      this.pets.push({
        type,
        x: this.player.x + Math.cos(a) * 46,
        y: this.player.y + Math.sin(a) * 34,
        ang: a, hop: rand() * TAU, atkT: rr(0.2, 0.9), fade: 0,
      });
      const growClip = type === 'golem' ? 'r25' : type === 'griffin' ? 'r24' : 'r23';
      const growN = type === 'golem' ? 5 : 4;
      this.addFx('anim', this.player.x + Math.cos(a) * 46, this.player.y + Math.sin(a) * 34, 0.55, {
        size: 130, d: { clip: growClip, frames: growN, add: true },
      });
      this.addFx('ringimg', this.player.x + Math.cos(a) * 46, this.player.y + Math.sin(a) * 34, 0.6, {
        size: 150, d: { clip: 'r26', frame: 0, add: true },
      });
      this.burst(this.player.x, this.player.y - 10, 10, w.def.color2, { speed: 130, life: 0.45, size: 3, shape: 1 });
    }
    while (this.pets.length > want) this.pets.pop();
    return true;
  }

  private updatePets(dt: number) {
    const P = this.player;
    const w = this.weapons.find((x) => x.id === 'summon');
    if (this.petFrenzy > 0) this.petFrenzy = Math.max(0, this.petFrenzy - dt);
    const frenzy = this.petFrenzy > 0 ? 1.6 : 1;
    for (let i = 0; i < this.pets.length; i++) {
      const pet = this.pets[i];
      pet.hop += dt * 6.5;
      const target = this.nearest(pet.x, pet.y, 480);
      const melee = pet.type === 'wolf' || pet.type === 'golem';
      const keep = melee ? 26 : 210;
      let tx: number, ty: number;
      if (target) {
        tx = target.x; ty = target.y;
        pet.atkT -= dt * frenzy;
        const dist = Math.hypot(target.x - pet.x, target.y - pet.y);
        if (pet.atkT <= 0 && dist < keep + 60 && w) {
          pet.atkT = melee ? 1.15 : 1.55;
          this.petAttack(pet, w);
        }
      } else {
        const slot = (i / Math.max(1, this.pets.length)) * TAU + this.time * 0.35;
        tx = P.x + Math.cos(slot) * 54; ty = P.y + Math.sin(slot) * 40;
      }
      const dx = tx - pet.x, dy = ty - pet.y;
      const dist = Math.hypot(dx, dy) || 1;
      const minD = target ? keep * 0.72 : 20;
      if (dist > minD) {
        const sp = (melee ? 215 : 185) * frenzy;
        pet.x += (dx / dist) * sp * dt;
        pet.y += (dy / dist) * sp * dt;
      }
      pet.ang = Math.atan2(dy, dx);
    }
  }

  private petAttack(pet: Pet, w: WeaponState) {
    const near = this.nearest(pet.x, pet.y, 340);
    if (!near) return;
    const frenzy = this.petFrenzy > 0 ? 1.5 : 1;
    const { d, crit } = this.roll(w, this.dmgOf(w) * frenzy);
    const ang = Math.atan2(near.y - pet.y, near.x - pet.x);
    switch (pet.type) {
      case 'wolf': {
        const x = pet.x + Math.cos(ang) * 24, y = pet.y + Math.sin(ang) * 24;
        this.aoe(x, y, 42, d, { kb: 150, src: 'weapon', color: '#cfd6ff', quiet: true, crit });
        this.burst(x, y, 3, '#eef2ff', { speed: 110, life: 0.18, size: 2.6, shape: 1, ang, spread: 1 });
        this.addFx('anim', x, y, 0.3, { size: 72, ang, d: { clip: 'r4', frames: 6, add: true } });
        break;
      }
      case 'fox': {
        this.projs.push(this.mkProj({
          x: pet.x, y: pet.y - 12, vx: Math.cos(ang) * 380, vy: Math.sin(ang) * 380,
          r: 7, dmg: d, crit, pierce: 1, life: 1.15, style: 'fireball',
          c1: '#bfe9ff', c2: '#4f9dff', wid: w.id, kb: 95, size: 0.85,
        }));
        break;
      }
      case 'golem': {
        this.aoe(pet.x, pet.y, 72 * this.sizeOf(w), d * 1.25, { kb: 280, src: 'weapon', color: '#bfe0ff', crit });
        this.shake = Math.max(this.shake, 3.5);
        this.burst(pet.x, pet.y, 6, '#9fd8ff', { speed: 120, life: 0.3, size: 3.2, shape: 1 });
        this.addFx('ringimg', pet.x, pet.y, 0.55, { size: 190, d: { clip: 'r26', frame: 3, add: true } });
        break;
      }
      case 'griffin': {
        for (let k = -1; k <= 1; k++) {
          const a = ang + k * 0.24;
          this.projs.push(this.mkProj({
            x: pet.x, y: pet.y - 16, vx: Math.cos(a) * 430, vy: Math.sin(a) * 430,
            r: 6, dmg: d * 0.8, crit, pierce: 1, life: 0.95, style: 'arrow',
            c1: '#fff3c4', c2: '#ffb02e', wid: w.id, kb: 85, size: 0.85,
          }));
        }
        break;
      }
    }
  }

  private fire(w: WeaponState): boolean {
    const P = this.player;
    switch (w.id) {
      case 'slash': return this.fSlash(w);
      case 'slam': return this.fSlam(w);
      case 'hammer': return this.fHammer(w);
      case 'whirl': return this.fWhirl(w);
      case 'fireball': return this.fFireball(w);
      case 'lightning': return this.fLightning(w);
      case 'frost': return this.fFrost(w);
      case 'meteor': return this.fMeteor(w);
      case 'thunder': return this.fThunder(w);
      case 'dagger': return this.fFan(w, 'dagger', 0.9, 6, 0.14);
      case 'arrow': return this.fFan(w, 'arrow', 1.1, 6, 0.1);
      case 'shuriken': return this.fShuriken(w);
      case 'poison': return this.fPoison(w);
      case 'phantom': return this.fPhantom(w);
      case 'smoke': return this.fSmoke(w);
      case 'rain': return this.fRain(w);
      case 'summon': return this.fSummon(w);
      case 'trap': return this.fTrap(w);
      case 'hawk': return this.fHawk(w);
      case 'snipe': return this.fSnipe(w);
      case 'smite': return this.fSmite(w);
      case 'aura': return this.fAura(w);
      case 'sanctuary': return this.fSanctuary(w);
      case 'cross': return this.fCross(w);
      case 'lance': return this.fLance(w);
      case 'banner': return this.fBanner(w);
      case 'arcane': return this.fArcane(w);
      case 'blackhole': return this.fBlackhole(w);
      case 'chakram': return this.fChakram(w);
      case 'knifestorm': return this.fKnifeStorm(w);
      case 'exparrow': return this.fExArrow(w);
      case 'roots': return this.fRoots(w);
      case 'lightwave': return this.fLightwave(w);
      case 'wolf': return this.fWolf(w);
      case 'phoenix': return this.fPhoenix(w);
      case 'spirit': return this.fSpirit(w);
      case 'spore': return this.fSpore(w);
      default: P.cast = 0; return true;
    }
  }

  private needTarget(range = 460): boolean {
    const P = this.player;
    return !!this.nearest(P.x, P.y, range);
  }

  private fSlash(w: WeaponState): boolean {
    if (!this.needTarget(330)) return false;
    const P = this.player;
    const { ang } = this.aim(330);
    const n = this.amountOf(w);
    const R = this.areaOf(w);
    const { d, crit } = this.roll(w, this.dmgOf(w));
    for (let i = 0; i < n; i++) {
      const a = ang + (i % 2 ? Math.PI : 0) + (i >= 2 ? (i % 4 < 2 ? 0.55 : -0.55) : 0);
      this.schedule(i * 0.17, () => {
        this.faceAng(a);
        this.addFx('slash', P.x, P.y - 14, 0.3, { ang: a, size: R, c1: w.def.color, c2: w.def.color2, follow: true, d: { flip: i % 2, lvl: w.level } });
        sfx('slash');
        this.schedule(0.07, () => {
          for (const e of this.enemies) {
            if (e.dead) continue;
            const dx = e.x - P.x, dy = e.y - P.y;
            const dist = Math.hypot(dx, dy);
            if (dist > R + e.r) continue;
            if (Math.abs(angDiff(Math.atan2(dy, dx), a)) > 1.25 && dist > e.r + 20) continue;
            this.hitEnemy(e, d, { crit, kx: dx / (dist || 1), ky: dy / (dist || 1), kb: 230, src: 'weapon', color: w.def.color2 });
            this.burst(e.x, e.y, 5, w.def.color, { speed: 200, life: 0.3, size: 2.6, shape: 1, ang: a, spread: 1.2 });
          }
        });
      });
    }
    return true;
  }

  private fSlam(w: WeaponState): boolean {
    if (!this.needTarget(300)) return false;
    const P = this.player;
    const n = this.amountOf(w);
    const { d, crit } = this.roll(w, this.dmgOf(w));
    for (let i = 0; i < n; i++) {
      this.schedule(i * 0.3, () => {
        const R = this.areaOf(w) * (1 + 0.16 * i);
        const x = P.x, y = P.y;
        this.addFx('slam', x, y, 0.6, { size: R, c1: w.def.color, c2: w.def.color2, z: 0, d: { seed: rand() * 100, lvl: w.level } });
        this.addFx('ringimg', x, y, 0.55, { size: R * 1.5, d: { clip: 'r26', frame: 0, add: true } });
        this.shake = Math.max(this.shake, 6);
        this.faceAng(P.aim);
        sfx('thud');
        this.burst(x, y, 14, '#b89060', { speed: 160, life: 0.6, size: 6, shape: 3, add: false, grav: 40 });
        this.schedule(0.1, () => this.aoe(x, y, R, d, { crit, kb: 440, stun: 0.7, src: 'weapon', color: w.def.color }));
      });
    }
    return true;
  }

  private fHammer(w: WeaponState): boolean {
    if (!this.needTarget(420)) return false;
    const P = this.player;
    const { ang } = this.aim(420);
    const n = this.amountOf(w);
    const { d, crit } = this.roll(w, this.dmgOf(w));
    const sp = this.speedOf(w);
    this.faceAng(ang);
    for (let i = 0; i < n; i++) {
      const a = ang + (i - (n - 1) / 2) * 0.55;
      this.schedule(i * 0.12, () => {
        this.projs.push(this.mkProj({
          x: P.x, y: P.y - 14, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 17 * this.sizeOf(w), dmg: d, crit, pierce: 999, life: 4,
          style: 'hammer', c1: w.def.color, c2: w.def.color2, size: this.sizeOf(w), boom: 0.55 + 0.08 * (w.level / 2), rehit: 0.4, wid: w.id, speed: sp, kb: 260,
        }));
        sfx('slash');
      });
    }
    return true;
  }

  private fWhirl(w: WeaponState): boolean {
    if (!this.needTarget(260)) return false;
    const P = this.player;
    const dur = this.durOf(w);
    const R = this.areaOf(w);
    const { d, crit } = this.roll(w, this.dmgOf(w));
    const blades = this.amountOf(w);
    P.boost = Math.max(P.boost, dur);
    sfx('slash');
    const f = this.addFx('whirl', P.x, P.y, dur, { size: R, c1: w.def.color, c2: w.def.color2, follow: true, d: { blades, tick: 0, lvl: w.level } });
    f.update = (dt, fx) => {
      fx.d.tick -= dt;
      if (fx.d.tick <= 0) {
        fx.d.tick = 0.2;
        this.aoe(P.x, P.y, R, d, { crit, kb: 160, src: 'weapon', color: w.def.color, quiet: true });
        sfx('slash');
      }
      if (rand() < dt * 30) {
        const a = rand() * TAU;
        this.p({ x: P.x + Math.cos(a) * R * 0.9, y: P.y + Math.sin(a) * R * 0.9, vx: -Math.sin(a) * 140, vy: Math.cos(a) * 140, life: 0.4, s0: 4, s1: 0, color: w.def.color2 });
      }
    };
    return true;
  }

  private mkProj(o: Partial<Proj> & { x: number; y: number; vx: number; vy: number; style: string }): Proj {
    return {
      id: this.nextId++, x: o.x, y: o.y, vx: o.vx, vy: o.vy, r: o.r ?? 8, dmg: o.dmg ?? 1, crit: o.crit ?? false, pierce: o.pierce ?? 0,
      life: o.life ?? 1.5, maxLife: o.life ?? 1.5, style: o.style, c1: o.c1 ?? '#fff', c2: o.c2 ?? '#fff', rot: o.rot ?? Math.atan2(o.vy, o.vx), size: o.size ?? 1,
      hit: new Set(), explode: o.explode ?? 0, homing: o.homing ?? 0, bounce: o.bounce ?? 0, boom: o.boom ?? 0, returning: false, rehit: o.rehit ?? 0,
      hitAt: new Map(), trailT: 0, wid: o.wid ?? '', speed: o.speed ?? Math.hypot(o.vx, o.vy), burn: o.burn ?? 0, kb: o.kb ?? 80,
    };
  }

  private fFireball(w: WeaponState): boolean {
    if (!this.needTarget(480)) return false;
    const P = this.player;
    const n = this.amountOf(w);
    const sp = this.speedOf(w);
    const list = this.enemiesNear(P.x, P.y, 480).sort((a, b) => (a.x - P.x) ** 2 + (a.y - P.y) ** 2 - ((b.x - P.x) ** 2 + (b.y - P.y) ** 2));
    for (let i = 0; i < n; i++) {
      const t = list[Math.min(i, list.length - 1)];
      const base = Math.atan2(t.y - P.y, t.x - P.x);
      const a = base + (n > list.length ? (i - (n - 1) / 2) * 0.2 : 0);
      if (i === 0) this.faceAng(a);
      this.schedule(i * 0.1, () => {
        const { d, crit } = this.roll(w, this.dmgOf(w));
        const R = this.areaOf(w);
        this.projs.push(this.mkProj({
          x: P.x + Math.cos(a) * 14, y: P.y - 22, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 11, dmg: d, crit, pierce: 0, life: 1.7,
          style: 'fireball', c1: w.def.color, c2: w.def.color2, explode: R, wid: w.id, size: 1 + w.level * 0.05, burn: this.perk === 'ignite' ? 1 : 0,
        }));
        this.burst(P.x + Math.cos(a) * 16, P.y - 22, 6, w.def.color, { speed: 140, life: 0.3, size: 3.5 });
        sfx('fire');
      });
    }
    return true;
  }

  private fFan(w: WeaponState, style: string, life: number, r: number, spread: number): boolean {
    if (!this.needTarget(style === 'arrow' ? 560 : 440)) return false;
    const P = this.player;
    const { ang } = this.aim(560);
    const n = this.amountOf(w);
    const sp = this.speedOf(w);
    this.faceAng(ang);
    const pr = this.pierceOf(w);
    for (let i = 0; i < n; i++) {
      const a = ang + (i - (n - 1) / 2) * spread;
      const { d, crit } = this.roll(w, this.dmgOf(w));
      this.projs.push(this.mkProj({
        x: P.x + Math.cos(a) * 12, y: P.y - 18, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: r * this.sizeOf(w), dmg: d, crit, pierce: pr, life,
        style, c1: w.def.color, c2: w.def.color2, wid: w.id, kb: 90, size: this.sizeOf(w),
      }));
    }
    sfx(style === 'arrow' ? 'arrow' : 'dagger');
    this.burst(P.x + Math.cos(ang) * 14, P.y - 18, 3, w.def.color, { speed: 90, life: 0.2, size: 2.4, shape: 1, ang, spread: 0.6 });
    return true;
  }

  private fShuriken(w: WeaponState): boolean {
    if (!this.needTarget(420)) return false;
    const P = this.player;
    const n = this.amountOf(w);
    const sp = this.speedOf(w);
    const list = this.enemiesNear(P.x, P.y, 420);
    for (let i = 0; i < n; i++) {
      const t = list[Math.floor(rand() * list.length)];
      const a = Math.atan2(t.y - P.y, t.x - P.x);
      if (i === 0) this.faceAng(a);
      const { d, crit } = this.roll(w, this.dmgOf(w));
      this.projs.push(this.mkProj({
        x: P.x, y: P.y - 18, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 10 * this.sizeOf(w), dmg: d, crit, pierce: 0, life: 3,
        style: 'shuriken', c1: w.def.color, c2: w.def.color2, bounce: this.pierceOf(w), wid: w.id, size: this.sizeOf(w), kb: 60,
      }));
    }
    sfx('dagger');
    return true;
  }

  private fHawk(w: WeaponState): boolean {
    if (!this.needTarget(520)) return false;
    const P = this.player;
    const n = this.amountOf(w);
    const sp = this.speedOf(w);
    for (let i = 0; i < n; i++) {
      this.schedule(i * 0.15, () => {
        const a = rand() * TAU;
        const { d, crit } = this.roll(w, this.dmgOf(w));
        this.projs.push(this.mkProj({
          x: P.x, y: P.y - 30, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 12, dmg: d, crit, pierce: this.pierceOf(w), life: this.durOf(w),
          style: 'hawk', c1: w.def.color, c2: w.def.color2, homing: 7, wid: w.id, speed: sp, kb: 120, size: this.sizeOf(w),
        }));
        this.burst(P.x, P.y - 30, 8, w.def.color, { speed: 120, life: 0.4, size: 3.5 });
      });
    }
    sfx('holy');
    return true;
  }

  private fWolf(w: WeaponState): boolean {
    if (!this.needTarget(520)) return false;
    const P = this.player;
    const n = this.amountOf(w);
    const sp = this.speedOf(w);
    for (let i = 0; i < n; i++) {
      this.schedule(i * 0.18, () => {
        const a = rand() * TAU;
        const { d, crit } = this.roll(w, this.dmgOf(w));
        this.projs.push(this.mkProj({
          x: P.x, y: P.y - 18, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 13, dmg: d, crit, pierce: this.pierceOf(w), life: this.durOf(w),
          style: 'wolf', c1: w.def.color, c2: w.def.color2, homing: 9, wid: w.id, speed: sp, kb: 170, size: this.sizeOf(w),
        }));
        this.burst(P.x, P.y - 18, 7, w.def.color, { speed: 130, life: 0.35, size: 3.5 });
      });
    }
    sfx('holy');
    return true;
  }

  private fPhoenix(w: WeaponState): boolean {
    if (!this.needTarget(520)) return false;
    const P = this.player;
    const n = this.amountOf(w);
    const sp = this.speedOf(w);
    for (let i = 0; i < n; i++) {
      this.schedule(i * 0.22, () => {
        const a = rand() * TAU;
        const { d, crit } = this.roll(w, this.dmgOf(w));
        this.projs.push(this.mkProj({
          x: P.x, y: P.y - 34, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 15, dmg: d, crit, pierce: this.pierceOf(w), life: this.durOf(w),
          style: 'phoenix', c1: w.def.color, c2: w.def.color2, homing: 6, wid: w.id, speed: sp, kb: 150, size: this.sizeOf(w),
        }));
        this.burst(P.x, P.y - 34, 10, '#ffb02e', { speed: 150, life: 0.45, size: 4 });
      });
    }
    sfx('holy');
    return true;
  }

  private fSpirit(w: WeaponState): boolean {
    if (!this.needTarget(440)) return false;
    const P = this.player;
    const { ang } = this.aim(440);
    const n = this.amountOf(w);
    const sp = this.speedOf(w);
    this.faceAng(ang);
    for (let i = 0; i < n; i++) {
      const a = ang + (i - (n - 1) / 2) * 0.16;
      const { d, crit } = this.roll(w, this.dmgOf(w));
      this.projs.push(this.mkProj({
        x: P.x + Math.cos(a) * 12, y: P.y - 18, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 8 * this.sizeOf(w), dmg: d, crit, pierce: this.pierceOf(w), life: 1.1,
        style: 'bolt', c1: w.def.color, c2: w.def.color2, wid: w.id, kb: 90, size: this.sizeOf(w),
      }));
    }
    sfx('holy');
    return true;
  }

  private fSpore(w: WeaponState): boolean {
    if (!this.needTarget(400)) return false;
    const P = this.player;
    const n = this.amountOf(w);
    const targets = this.randomTargets(n, 360);
    this.faceAng(P.aim);
    for (const t of targets) {
      const { d, crit } = this.roll(w, this.dmgOf(w));
      const x = t.x, y = t.y;
      this.addFx('flask', P.x, P.y - 24, 0.5, { c1: w.def.color, c2: w.def.color2, d: { tx: x, ty: y } });
      this.schedule(0.5, () => {
        this.addFx('ring', x, y, 0.5, { size: this.areaOf(w), c1: w.def.color, c2: w.def.color2, z: 0 });
        this.burst(x, y, 14, w.def.color, { speed: 140, life: 0.6, size: 5, grav: 90 });
        this.addZone({ kind: 'poison', x, y, r: this.areaOf(w), life: this.durOf(w), dmg: d, c1: w.def.color, c2: w.def.color2, slow: 0.35, crit });
        sfx('ice');
      });
    }
    return true;
  }

  private fCross(w: WeaponState): boolean {
    if (!this.needTarget(520)) return false;
    const P = this.player;
    const { ang } = this.aim(520);
    const n = this.amountOf(w);
    const sp = this.speedOf(w);
    this.faceAng(ang);
    for (let i = 0; i < n; i++) {
      const a = ang + (n > 1 ? (i - (n - 1) / 2) * 0.45 : 0);
      const { d, crit } = this.roll(w, this.dmgOf(w));
      this.schedule(i * 0.1, () => {
        this.projs.push(this.mkProj({
          x: P.x, y: P.y - 18, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 26 * this.sizeOf(w), dmg: d, crit, pierce: this.pierceOf(w), life: 2.6,
          style: 'cross', c1: w.def.color, c2: w.def.color2, wid: w.id, size: this.sizeOf(w), kb: 200, rehit: 0.5,
        }));
      });
    }
    sfx('holy');
    return true;
  }

  private fLightning(w: WeaponState): boolean {
    if (!this.needTarget(430)) return false;
    const P = this.player;
    const n = this.amountOf(w);
    const range = this.areaOf(w);
    const jumps = this.pierceOf(w);
    const near = this.enemiesNear(P.x, P.y, 430);
    this.faceAng(P.aim);
    for (let i = 0; i < n; i++) {
      const first = i === 0 ? this.nearest(P.x, P.y, 430) : near[Math.floor(rand() * near.length)];
      if (!first) break;
      const { d, crit } = this.roll(w, this.dmgOf(w));
      const hit = new Set<number>();
      const pts = [{ x: P.x + P.face * 14, y: P.y - 56 }];
      let cur: Enemy | null = first;
      for (let j = 0; j <= jumps && cur; j++) {
        pts.push({ x: cur.x, y: cur.y - 4 });
        hit.add(cur.id);
        this.hitEnemy(cur, d * Math.pow(0.9, j), { crit, stun: 0.35, kb: 30, kx: 0, ky: 0, src: 'weapon', color: w.def.color2 });
        this.burst(cur.x, cur.y, 5, w.def.color, { speed: 160, life: 0.3, size: 2.5, shape: 1 });
        cur = this.nearest(cur.x, cur.y, range, hit);
      }
      this.addFx('bolt', 0, 0, 0.34, { c1: w.def.color, c2: w.def.color2, d: { pts, seed: rand(), lvl: w.level } });
    }
    sfx('zap');
    return true;
  }

  private fFrost(w: WeaponState): boolean {
    if (!this.needTarget(260)) return false;
    const P = this.player;
    const R = this.areaOf(w);
    const { d, crit } = this.roll(w, this.dmgOf(w));
    const x = P.x, y = P.y;
    this.faceAng(P.aim);
    this.addFx('frost', x, y, 0.8, { size: R, c1: w.def.color, c2: w.def.color2, z: 0, d: { seed: rand() * 100, lvl: w.level } });
    this.addFx('ringimg', x, y, 0.7, { size: R * 1.6, d: { clip: 'r26', frame: 3, add: true } });
    sfx('ice');
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU;
      this.p({ x: x + Math.cos(a) * 10, y: y + Math.sin(a) * 10, vx: Math.cos(a) * R * 1.4, vy: Math.sin(a) * R * 1.4, life: 0.6, s0: 4, s1: 0, color: '#e8fbff', drag: 3, shape: 4, rot: a });
    }
    this.schedule(0.1, () => this.aoe(x, y, R, d, { crit, kb: 140, slow: 0.55, slowT: this.durOf(w), stun: w.level >= 5 ? 0.6 : 0, src: 'weapon', color: w.def.color }));
    return true;
  }

  private spawnMeteor(x: number, y: number, R: number, dmg: number, crit: boolean, c1: string, c2: string, delay = 0.8) {
    const f = this.addFx('meteor', x, y, delay + 0.15, { size: R, c1, c2, z: 1, d: { hitAt: delay, hit: false } });
    f.update = (_dt, fx) => {
      if (!fx.d.hit && fx.t >= fx.d.hitAt) {
        fx.d.hit = true;
        this.addFx('boom', x, y, 0.65, { size: R, c1, c2 });
        this.burst(x, y, 22, c1, { speed: 260, life: 0.7, size: 6, grav: 80 });
        this.burst(x, y, 10, '#40281a', { speed: 160, life: 0.9, size: 8, shape: 3, add: false, grav: -10 });
        this.aoe(x, y, R, dmg, { crit, kb: 300, burn: dmg * 0.25, burnT: 3, src: 'weapon', color: c1 });
        this.shake = Math.max(this.shake, 7);
        sfx('boom');
      }
    };
  }

  private fMeteor(w: WeaponState): boolean {
    if (!this.needTarget(480)) return false;
    const n = this.amountOf(w);
    const R = this.areaOf(w);
    const targets = this.randomTargets(n, 440);
    this.faceAng(this.player.aim);
    targets.forEach((t, i) => {
      this.schedule(i * 0.28, () => {
        const { d, crit } = this.roll(w, this.dmgOf(w));
        const tx = t.e && !t.e.dead ? t.e.x : t.x, ty = t.e && !t.e.dead ? t.e.y : t.y;
        this.spawnMeteor(tx, ty, R, d, crit, w.def.color, w.def.color2);
      });
    });
    sfx('fire');
    return true;
  }

  private fThunder(w: WeaponState): boolean {
    if (!this.needTarget(480)) return false;
    const n = this.amountOf(w);
    const R = this.areaOf(w);
    const targets = this.randomTargets(n, 460);
    this.faceAng(this.player.aim);
    targets.forEach((t, i) => {
      this.schedule(i * 0.12, () => {
        const { d, crit } = this.roll(w, this.dmgOf(w));
        const x = t.e && !t.e.dead ? t.e.x : t.x, y = t.e && !t.e.dead ? t.e.y : t.y;
        const f = this.addFx('thunder', x, y, 0.75, { size: R, c1: w.def.color, c2: w.def.color2, d: { hitAt: 0.4, hit: false, seed: rand() } });
        f.update = (_dt, fx) => {
          if (!fx.d.hit && fx.t >= fx.d.hitAt) {
            fx.d.hit = true;
            this.aoe(x, y, R, d, { crit, kb: 120, stun: 0.6, src: 'weapon', color: w.def.color });
            this.burst(x, y, 14, w.def.color, { speed: 240, life: 0.4, size: 3, shape: 1 });
            this.shake = Math.max(this.shake, 4);
            sfx('zap');
          }
        };
      });
    });
    return true;
  }

  private fSmite(w: WeaponState): boolean {
    if (!this.needTarget(480)) return false;
    const n = this.amountOf(w);
    const R = this.areaOf(w);
    const targets = this.randomTargets(n, 440);
    this.faceAng(this.player.aim);
    targets.forEach((t, i) => {
      this.schedule(i * 0.14, () => {
        const { d, crit } = this.roll(w, this.dmgOf(w));
        const x = t.e && !t.e.dead ? t.e.x : t.x, y = t.e && !t.e.dead ? t.e.y : t.y;
        const f = this.addFx('pillar', x, y, 1.0, { size: R, c1: w.def.color, c2: w.def.color2, d: { hitAt: 0.45, hit: false, lvl: w.level } });
        f.update = (_dt, fx) => {
          if (!fx.d.hit && fx.t >= fx.d.hitAt) {
            fx.d.hit = true;
            this.aoe(x, y, R, d, { crit, kb: 160, src: 'weapon', color: w.def.color });
            this.burst(x, y, 16, w.def.color, { speed: 90, life: 0.8, size: 4, grav: -60 });
            this.shake = Math.max(this.shake, 3);
            sfx('holy');
          }
        };
      });
    });
    return true;
  }

  private fAura(w: WeaponState): boolean {
    if (!this.needTarget(240) && this.player.hp >= this.player.maxHp) return false;
    const P = this.player;
    const R = this.areaOf(w);
    const { d, crit } = this.roll(w, this.dmgOf(w));
    this.faceAng(P.aim);
    this.addFx('pulse', P.x, P.y, 0.8, { size: R, c1: w.def.color, c2: w.def.color2, follow: true, d: { lvl: w.level } });
    this.aoe(P.x, P.y, R, d, { crit, kb: 90, src: 'weapon', color: w.def.color });
    const heal = 1 + w.level * 0.5;
    P.hp = Math.min(P.maxHp, P.hp + heal);
    this.text(P.x, P.y - 54, '+' + Math.round(heal), '#8dff9a', 13);
    sfx('pulse');
    return true;
  }

  private addZone(z: Partial<Zone> & { kind: Zone['kind']; x: number; y: number; r: number; life: number; dmg: number; c1: string; c2: string }) {
    this.zones.push({
      kind: z.kind, x: z.x, y: z.y, r: z.r, life: z.life, max: z.life, t: 0, tick: 0.1, interval: z.interval ?? 0.45, dmg: z.dmg, c1: z.c1, c2: z.c2,
      seed: rand() * 1000, slow: z.slow ?? 0, heal: z.heal ?? 0, armed: z.armed ?? 0, crit: z.crit ?? false,
    });
  }

  private fPoison(w: WeaponState): boolean {
    if (!this.needTarget(400)) return false;
    const P = this.player;
    const n = this.amountOf(w);
    const targets = this.randomTargets(n, 360);
    this.faceAng(P.aim);
    for (const t of targets) {
      const { d, crit } = this.roll(w, this.dmgOf(w));
      const x = t.x, y = t.y;
      this.addFx('flask', P.x, P.y - 24, 0.5, { c1: w.def.color, c2: w.def.color2, d: { tx: x, ty: y } });
      this.schedule(0.5, () => {
        this.addFx('ring', x, y, 0.5, { size: this.areaOf(w), c1: w.def.color, c2: w.def.color2, z: 0 });
        this.burst(x, y, 14, w.def.color, { speed: 140, life: 0.6, size: 5, grav: 90 });
        this.addZone({ kind: 'poison', x, y, r: this.areaOf(w), life: this.durOf(w), dmg: d, c1: w.def.color, c2: w.def.color2, slow: 0.35, crit });
        sfx('ice');
      });
    }
    return true;
  }

  private fSmoke(w: WeaponState): boolean {
    if (!this.needTarget(260)) return false;
    const P = this.player;
    const { d, crit } = this.roll(w, this.dmgOf(w));
    this.faceAng(P.aim);
    this.burst(P.x, P.y, 24, w.def.color2, { speed: 220, life: 0.8, size: 10, shape: 3, add: false, drag: 3 });
    this.addZone({ kind: 'smoke', x: P.x, y: P.y, r: this.areaOf(w), life: this.durOf(w), dmg: d, c1: w.def.color, c2: w.def.color2, slow: 0.6, crit });
    sfx('pulse');
    return true;
  }

  private fRain(w: WeaponState): boolean {
    if (!this.needTarget(480)) return false;
    const n = this.amountOf(w);
    const targets = this.randomTargets(n, 420);
    this.faceAng(this.player.aim);
    targets.forEach((t, i) => {
      this.schedule(i * 0.2, () => {
        const { d, crit } = this.roll(w, this.dmgOf(w));
        this.addZone({ kind: 'rain', x: t.x, y: t.y, r: this.areaOf(w), life: this.durOf(w), dmg: d, c1: w.def.color, c2: w.def.color2, interval: 0.22, crit });
        this.addFx('ring', t.x, t.y, 0.4, { size: this.areaOf(w), c1: w.def.color, c2: w.def.color2, z: 0 });
      });
    });
    sfx('arrow');
    return true;
  }

  private fTrap(w: WeaponState): boolean {
    if (!this.needTarget(520)) return false;
    const P = this.player;
    const n = this.amountOf(w);
    for (let i = 0; i < n; i++) {
      const { d, crit } = this.roll(w, this.dmgOf(w));
      const a = rand() * TAU, dd = rr(50, 130);
      const x = P.x + Math.cos(a) * dd, y = P.y + Math.sin(a) * dd;
      this.addZone({ kind: 'trap', x, y, r: this.areaOf(w), life: this.durOf(w), dmg: d, c1: w.def.color, c2: w.def.color2, armed: 0.6, crit });
      this.burst(x, y, 6, '#c9a060', { speed: 90, life: 0.4, size: 4, shape: 3, add: false });
    }
    this.faceAng(P.aim);
    sfx('thud');
    return true;
  }

  private fSanctuary(w: WeaponState): boolean {
    const P = this.player;
    const n = this.amountOf(w);
    const { d, crit } = this.roll(w, this.dmgOf(w));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rand(), dd = n > 1 ? 80 : 0;
      this.addZone({ kind: 'sanct', x: P.x + Math.cos(a) * dd, y: P.y + Math.sin(a) * dd, r: this.areaOf(w), life: this.durOf(w), dmg: d, c1: w.def.color, c2: w.def.color2, interval: 0.5, heal: 1.5 + w.level * 0.4, crit });
    }
    this.addFx('ring', P.x, P.y, 0.8, { size: this.areaOf(w), c1: w.def.color, c2: w.def.color2, z: 0 });
    this.faceAng(P.aim);
    sfx('holy');
    return true;
  }

  private fPhantom(w: WeaponState): boolean {
    if (!this.needTarget(420)) return false;
    const P = this.player;
    const n = this.amountOf(w);
    const R = this.areaOf(w);
    const targets = this.randomTargets(n, 400).filter((t) => t.e);
    targets.forEach((t, i) => {
      this.schedule(i * 0.1, () => {
        const e = t.e!;
        if (e.dead) return;
        const { d, crit } = this.roll(w, this.dmgOf(w), 0.2);
        const x = e.x, y = e.y;
        this.faceAng(Math.atan2(y - P.y, x - P.x));
        this.addFx('streak', P.x, P.y - 16, 0.3, { c1: w.def.color, c2: w.def.color2, d: { x2: x, y2: y } });
        this.addFx('xslash', x, y, 0.4, { size: R, c1: w.def.color, c2: w.def.color2, ang: rand() * 0.8 - 0.4 });
        this.aoe(x, y, R * 0.6, d, { crit, kb: 100, src: 'weapon', color: w.def.color });
        this.burst(x, y, 8, w.def.color2, { speed: 200, life: 0.4, size: 3, shape: 1 });
        sfx('slash');
      });
    });
    return true;
  }

  private fSnipe(w: WeaponState): boolean {
    const P = this.player;
    const near = this.enemiesNear(P.x, P.y, 600).sort((a, b) => b.hp - a.hp);
    if (!near.length) return false;
    const n = this.amountOf(w);
    const len = this.speedOf(w);
    const width = this.areaOf(w);
    for (let i = 0; i < n; i++) {
      const t = near[Math.min(i, near.length - 1)];
      this.schedule(i * 0.2, () => {
        const a = t.dead ? P.aim : Math.atan2(t.y - P.y, t.x - P.x);
        this.faceAng(a);
        const ox = P.x + Math.cos(a) * 16, oy = P.y - 20;
        this.addFx('aim', ox, oy, 0.28, { ang: a, size: len, c1: w.def.color2, c2: '#fff' });
        this.schedule(0.28, () => {
          const { d, crit } = this.roll(w, this.dmgOf(w), 0.2);
          const ex = ox + Math.cos(a) * len, ey = oy + Math.sin(a) * len;
          this.addFx('beam', ox, oy, 0.45, { ang: a, size: len, c1: w.def.color, c2: w.def.color2, d: { width, lvl: w.level } });
          for (const e of this.enemies) {
            if (e.dead) continue;
            const dist = distSeg(e.x, e.y, ox, oy, ex, ey);
            if (dist < width * 0.5 + e.r) this.hitEnemy(e, d, { crit, kb: 160, kx: Math.cos(a), ky: Math.sin(a), src: 'weapon', color: w.def.color2 });
          }
          this.burst(ox, oy, 8, w.def.color2, { speed: 220, life: 0.3, size: 3, shape: 1, ang: a, spread: 0.6 });
          this.shake = Math.max(this.shake, 3);
          sfx('arrow');
        });
      });
    }
    return true;
  }

    private fLance(w: WeaponState): boolean {
    if (!this.needTarget(300)) return false;
    const P = this.player;
    const { ang } = this.aim(300);
    const n = this.amountOf(w);
    const L = this.areaOf(w);
    const width = 34 * Math.sqrt(w.areaMult * this.stats.area);
    const { d, crit } = this.roll(w, this.dmgOf(w));
    for (let i = 0; i < n; i++) {
      const a = ang + (n > 1 ? (i - (n - 1) / 2) * 0.55 : 0);
      this.schedule(i * 0.15, () => {
        this.faceAng(a);
        this.addFx('lance', P.x, P.y, 0.42, { ang: a, size: L, c1: w.def.color, c2: w.def.color2, follow: true, d: { lvl: w.level } });
        sfx('slash');
        this.schedule(0.06, () => {
          const oy = P.y - 14;
          const x1 = P.x + Math.cos(a) * L, y1 = oy + Math.sin(a) * L;
          for (const e of this.enemies) {
            if (e.dead) continue;
            if (distSeg(e.x, e.y, P.x, oy, x1, y1) < width * 0.5 + e.r) this.hitEnemy(e, d, { crit, kb: 280, kx: Math.cos(a), ky: Math.sin(a), src: 'weapon', color: w.def.color2 });
          }
          this.burst(x1, y1, 8, w.def.color, { speed: 230, life: 0.3, size: 3, shape: 1, ang: a, spread: 0.9 });
          this.shake = Math.max(this.shake, 2);
        });
      });
    }
    return true;
  }

  private fBanner(w: WeaponState): boolean {
    if (!this.needTarget(320)) return false;
    const P = this.player;
    const n = this.amountOf(w);
    const { d, crit } = this.roll(w, this.dmgOf(w));
    for (let i = 0; i < n; i++) {
      const a = rand() * TAU, dd = i ? 90 : 0;
      const x = P.x + Math.cos(a) * dd, y = P.y + Math.sin(a) * dd;
      this.addZone({ kind: 'banner', x, y, r: this.areaOf(w), life: this.durOf(w), dmg: d, c1: w.def.color, c2: w.def.color2, interval: 0.6, crit });
      this.addFx('ring', x, y, 0.6, { size: this.areaOf(w), c1: w.def.color2, c2: w.def.color, z: 0 });
      this.burst(x, y, 12, w.def.color2, { speed: 140, life: 0.6, size: 4, grav: -40 });
    }
    this.faceAng(P.aim);
    sfx('thud');
    return true;
  }

  private fArcane(w: WeaponState): boolean {
    if (!this.needTarget(480)) return false;
    const P = this.player;
    const n = this.amountOf(w);
    const sp = this.speedOf(w);
    const { ang } = this.aim(480);
    this.faceAng(ang);
    for (let i = 0; i < n; i++) {
      this.schedule(i * 0.09, () => {
        const a = ang + (i - (n - 1) / 2) * 0.5 + rr(-0.25, 0.25);
        const { d, crit } = this.roll(w, this.dmgOf(w));
        this.projs.push(this.mkProj({
          x: P.x + Math.cos(a) * 10, y: P.y - 26, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 10 * this.sizeOf(w), dmg: d, crit, pierce: this.pierceOf(w),
          life: this.durOf(w), style: 'missile', c1: w.def.color, c2: w.def.color2, homing: 8, wid: w.id, speed: sp, kb: 70, size: this.sizeOf(w),
        }));
        this.burst(P.x + Math.cos(a) * 12, P.y - 26, 4, w.def.color2, { speed: 120, life: 0.3, size: 3 });
      });
    }
    sfx('zap');
    return true;
  }

  private fBlackhole(w: WeaponState): boolean {
    if (!this.needTarget(420)) return false;
    const n = this.amountOf(w);
    const targets = this.randomTargets(n, 360);
    this.faceAng(this.player.aim);
    for (const t of targets) {
      const { d, crit } = this.roll(w, this.dmgOf(w));
      this.addZone({ kind: 'void', x: t.x, y: t.y, r: this.areaOf(w), life: this.durOf(w), dmg: d, c1: w.def.color, c2: w.def.color2, interval: 0.3, slow: 0.4, crit });
      this.addFx('ring', t.x, t.y, 0.7, { size: this.areaOf(w) * 1.6, c1: w.def.color, c2: w.def.color2, z: 0 });
      this.burst(t.x, t.y, 16, w.def.color2, { speed: 160, life: 0.7, size: 6 });
    }
    sfx('pulse');
    return true;
  }

  private collapse(z: Zone) {
    this.addFx('boom', z.x, z.y, 0.75, { size: z.r * 1.35, c1: z.c1, c2: z.c2 });
    this.burst(z.x, z.y, 26, z.c1, { speed: 280, life: 0.7, size: 6 });
    this.aoe(z.x, z.y, z.r * 1.35, z.dmg * 5, { crit: z.crit, kb: 300, src: 'weapon', color: z.c1 });
    this.shake = Math.max(this.shake, 6);
    sfx('boom');
  }

  private fChakram(w: WeaponState): boolean {
    if (!this.needTarget(420)) return false;
    const P = this.player;
    const { ang } = this.aim(420);
    const n = this.amountOf(w);
    const sp = this.speedOf(w);
    this.faceAng(ang);
    for (let i = 0; i < n; i++) {
      const a = ang + (n > 1 ? (i - (n - 1) / 2) * 0.6 : 0);
      this.schedule(i * 0.12, () => {
        const { d, crit } = this.roll(w, this.dmgOf(w));
        this.projs.push(this.mkProj({
          x: P.x, y: P.y - 16, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 16 * this.sizeOf(w), dmg: d, crit, pierce: 999, life: 4,
          style: 'chakram', c1: w.def.color, c2: w.def.color2, size: this.sizeOf(w), boom: 0.55, rehit: 0.35, wid: w.id, speed: sp, kb: 140,
        }));
      });
    }
    sfx('dagger');
    return true;
  }

  private fKnifeStorm(w: WeaponState): boolean {
    if (!this.needTarget(300)) return false;
    const P = this.player;
    const n = this.amountOf(w);
    const sp = this.speedOf(w);
    const off = rand() * TAU;
    const pr = this.pierceOf(w);
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * TAU;
      const { d, crit } = this.roll(w, this.dmgOf(w));
      this.projs.push(this.mkProj({
        x: P.x + Math.cos(a) * 10, y: P.y - 18 + Math.sin(a) * 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 7 * this.sizeOf(w), dmg: d, crit, pierce: pr,
        life: 0.62, style: 'dagger', c1: w.def.color, c2: w.def.color2, wid: w.id, size: this.sizeOf(w), kb: 90,
      }));
    }
    this.addFx('ring', P.x, P.y - 16, 0.45, { size: 90, c1: w.def.color, c2: w.def.color2, follow: true });
    this.burst(P.x, P.y - 16, 12, w.def.color, { speed: 200, life: 0.3, size: 2.5, shape: 1 });
    this.faceAng(P.aim);
    sfx('dagger');
    return true;
  }

  private fExArrow(w: WeaponState): boolean {
    if (!this.needTarget(560)) return false;
    const P = this.player;
    const { ang } = this.aim(560);
    const n = this.amountOf(w);
    const sp = this.speedOf(w);
    this.faceAng(ang);
    for (let i = 0; i < n; i++) {
      const a = ang + (i - (n - 1) / 2) * 0.22;
      const { d, crit } = this.roll(w, this.dmgOf(w));
      this.projs.push(this.mkProj({
        x: P.x + Math.cos(a) * 12, y: P.y - 18, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 8, dmg: d, crit, pierce: 0, life: 1.1,
        style: 'arrow', c1: w.def.color, c2: w.def.color2, explode: this.areaOf(w), wid: w.id, size: 1.2, kb: 60,
      }));
    }
    sfx('arrow');
    return true;
  }

  private fRoots(w: WeaponState): boolean {
    if (!this.needTarget(380)) return false;
    const n = this.amountOf(w);
    const targets = this.randomTargets(n, 380);
    this.faceAng(this.player.aim);
    targets.forEach((t, i) => {
      this.schedule(i * 0.15, () => {
        const { d, crit } = this.roll(w, this.dmgOf(w));
        this.addZone({ kind: 'roots', x: t.x, y: t.y, r: this.areaOf(w), life: this.durOf(w), dmg: d, c1: w.def.color, c2: w.def.color2, interval: 0.5, slow: 0.9, crit });
        this.addFx('ring', t.x, t.y, 0.5, { size: this.areaOf(w), c1: w.def.color, c2: w.def.color2, z: 0 });
        this.burst(t.x, t.y, 14, w.def.color, { speed: 120, life: 0.7, size: 5, shape: 4, grav: -30 });
        sfx('thud');
      });
    });
    return true;
  }

  private fLightwave(w: WeaponState): boolean {
    if (!this.needTarget(480)) return false;
    const P = this.player;
    const { ang } = this.aim(480);
    const n = this.amountOf(w);
    const sp = this.speedOf(w);
    this.faceAng(ang);
    for (let i = 0; i < n; i++) {
      const a = ang + (n > 1 ? (i - (n - 1) / 2) * 0.5 : 0);
      this.schedule(i * 0.2, () => {
        const { d, crit } = this.roll(w, this.dmgOf(w));
        this.projs.push(this.mkProj({
          x: P.x, y: P.y - 16, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 30 * this.sizeOf(w), dmg: d, crit, pierce: 999, life: 1.5,
          style: 'wave', c1: w.def.color, c2: w.def.color2, size: this.sizeOf(w), kb: 180, wid: w.id, speed: sp,
        }));
        this.burst(P.x, P.y - 16, 8, w.def.color, { speed: 140, life: 0.4, size: 4 });
      });
    }
    sfx('holy');
    return true;
  }

  // ------------------------------------------------------------ ultimates
  castUlt() {
    const P = this.player;
    const form = this.form;
    const pal = form.palette;
    const pw = this.power;
    const might = this.stats.might * this.perkMul();
    const area = this.stats.area;
    this.ultCd = this.ultMax * (0.5 + 0.5 * this.stats.cooldown) * this.stats.ultCd;
    this.flashA = 0.35;
    this.flashColor = pal.glow;
    this.shake = 10;
    P.cast = 1;
    sfx('ult');
    this.banner(this.cls.ult.name.toUpperCase(), form.name, pal.glow);
    switch (this.cls.ult.id) {
      case 'stampede': {
        this.addFx('anim', P.x, P.y, 1.15, { size: 330, d: { clip: 'r21', frames: 1, alpha: 0.9 } });
        const ws = this.weapons.find((x) => x.id === 'summon');
        if (ws) this.fSummon(ws);
        this.petFrenzy = 9;
        for (const pet of this.pets) {
          pet.atkT = 0;
          this.burst(pet.x, pet.y - 12, 12, pal.glow, { speed: 180, life: 0.55, size: 3.2, shape: 1 });
        }
        this.aoe(P.x, P.y, 155 * area, 65 * might * pw, { kb: 320, src: 'weapon', color: pal.glow, crit: true });
        break;
      }
      case 'bladestorm': {
        const dur = 2.8;
        P.invuln = Math.max(P.invuln, dur);
        P.boost = dur;
        const R = 165 * area * (1 + 0.1 * (pw - 1) * 3);
        const f = this.addFx('bladestorm', P.x, P.y, dur, { size: R, c1: pal.accent, c2: pal.glow, follow: true, d: { tick: 0 } });
        f.update = (dt, fx) => {
          fx.d.tick -= dt;
          if (fx.d.tick <= 0) {
            fx.d.tick = 0.11;
            this.aoe(P.x, P.y, R, 20 * might * pw, { kb: 330, src: 'weapon', color: pal.accent, quiet: true });
            sfx('slash');
          }
          if (rand() < dt * 60) {
            const a = rand() * TAU;
            this.p({ x: P.x + Math.cos(a) * R, y: P.y + Math.sin(a) * R * 0.8, vx: -Math.sin(a) * 260, vy: Math.cos(a) * 260, life: 0.4, s0: 5, s1: 0, color: pal.glow, shape: 1 });
          }
        };
        break;
      }
      case 'meteorstorm': {
        const n = Math.round(14 * pw);
        for (let i = 0; i < n; i++) {
          this.schedule(i * 0.17, () => {
            const near = this.enemiesNear(P.x, P.y, 460);
            const t = near.length && rand() < 0.75 ? pick(near) : null;
            const a = rand() * TAU, d = rr(60, 380);
            const x = t ? t.x : P.x + Math.cos(a) * d, y = t ? t.y : P.y + Math.sin(a) * d;
            this.spawnMeteor(x, y, 95 * area, 95 * might * pw, rand() < 0.1, '#ffb060', '#c81e00', 0.7);
          });
        }
        break;
      }
      case 'shadowdance': {
        const dur = 0.17 * 13 + 0.3;
        P.invuln = Math.max(P.invuln, dur + 0.4);
        P.hidden = true;
        const hops = Math.round(12 * pw);
        for (let i = 0; i < hops; i++) {
          this.schedule(i * 0.16, () => {
            const near = this.enemiesNear(P.x, P.y, 520);
            const t = near.length ? pick(near) : null;
            const ox = P.x, oy = P.y;
            if (t) { P.x = t.x - 20; P.y = t.y; P.face = 1; }
            else { const a = rand() * TAU; P.x += Math.cos(a) * 90; P.y += Math.sin(a) * 90; }
            this.burst(ox, oy - 16, 10, pal.glow, { speed: 160, life: 0.5, size: 5, shape: 3, add: false });
            this.addFx('streak', ox, oy - 16, 0.3, { c1: pal.accent, c2: pal.glow, d: { x2: P.x, y2: P.y - 16 } });
            this.addFx('xslash', P.x + 20, P.y, 0.4, { size: 90 * area, c1: '#ffffff', c2: pal.glow, ang: rr(-0.5, 0.5) });
            this.aoe(P.x + 10, P.y, 85 * area, 62 * might * pw, { kb: 260, src: 'weapon', color: pal.accent, crit: true });
            this.shake = Math.max(this.shake, 5);
            sfx('slash');
          });
        }
        this.schedule(hops * 0.16 + 0.1, () => {
          P.hidden = false;
          this.burst(P.x, P.y - 16, 20, pal.glow, { speed: 200, life: 0.6, size: 5 });
        });
        break;
      }
      case 'barrage': {
        const per = Math.round(26 * pw);
        for (let wv = 0; wv < 3; wv++) {
          this.schedule(wv * 0.3, () => {
            this.addFx('ring', P.x, P.y, 0.5, { size: 140, c1: pal.glow, c2: '#fff', follow: true });
            for (let i = 0; i < per; i++) {
              const a = (i / per) * TAU + wv * 0.12;
              this.projs.push(this.mkProj({
                x: P.x, y: P.y - 18, vx: Math.cos(a) * 720, vy: Math.sin(a) * 720, r: 8, dmg: 42 * might * pw, crit: false, pierce: 8, life: 1.15,
                style: 'arrow', c1: '#ffffff', c2: pal.glow, wid: 'barrage', size: 1.3, kb: 140,
              }));
            }
            this.shake = Math.max(this.shake, 6);
            sfx('arrow');
          });
        }
        break;
      }
      case 'judgement': {
        this.addFx('anim', P.x, P.y, 1.0, { size: 300, d: { clip: 'r17', frames: 4, start: 0, add: true } });

        P.hp = Math.min(P.maxHp, P.hp + P.maxHp * 0.5);
        this.addFx('pulse', P.x, P.y, 1.1, { size: 440, c1: '#fff6c0', c2: '#ffc93c', follow: true, d: { lvl: 8 } });
        this.aoe(P.x, P.y, 440, 38 * might * pw, { kb: 520, stun: 1, src: 'weapon', color: '#fff6c0' });
        const n = Math.round(14 * pw);
        for (let i = 0; i < n; i++) {
          this.schedule(0.15 + i * 0.08, () => {
            const near = this.enemiesNear(P.x, P.y, 520);
            const t = near.length && rand() < 0.8 ? pick(near) : null;
            const a = rand() * TAU, d = rr(80, 420);
            const x = t ? t.x : P.x + Math.cos(a) * d, y = t ? t.y : P.y + Math.sin(a) * d;
            const R = 90 * area;
            const f = this.addFx('pillar', x, y, 0.95, { size: R, c1: '#fff6c0', c2: '#ffc93c', d: { hitAt: 0.4, hit: false, lvl: 8 } });
            f.update = (_dt, fx) => {
              if (!fx.d.hit && fx.t >= fx.d.hitAt) {
                fx.d.hit = true;
                this.aoe(x, y, R, 110 * might * pw, { kb: 220, src: 'weapon', color: '#fff6c0' });
                this.burst(x, y, 12, '#fff6c0', { speed: 120, life: 0.8, size: 4, grav: -70 });
                this.shake = Math.max(this.shake, 4);
              }
            };
          });
        }
        break;
      }
    }
  }

  // ------------------------------------------------------------ projectiles
  private updateProjs(dt: number) {
    const P = this.player;
    const out: Proj[] = [];
    for (const p of this.projs) {
      p.life -= dt;
      let dead = p.life <= 0;
      if (dead && p.explode > 0) {
        this.explodeProj(p);
        continue;
      }
      if (p.homing > 0) {
        const t = this.nearest(p.x, p.y, 520, p.hit);
        if (t) {
          const want = Math.atan2(t.y - p.y, t.x - p.x);
          const cur = Math.atan2(p.vy, p.vx);
          const d = angDiff(want, cur);
          const turn = Math.max(-p.homing * dt, Math.min(p.homing * dt, d));
          const na = cur + turn;
          p.vx = Math.cos(na) * p.speed; p.vy = Math.sin(na) * p.speed;
        }
      }
      if (p.boom > 0) {
        const age = p.maxLife - p.life;
        if (!p.returning && age >= p.boom) p.returning = true;
        if (p.returning) {
          const dx = P.x - p.x, dy = P.y - 14 - p.y;
          const d = Math.hypot(dx, dy) || 1;
          const sp = p.speed * 1.25;
          p.vx += (dx / d * sp - p.vx) * Math.min(1, dt * 8);
          p.vy += (dy / d * sp - p.vy) * Math.min(1, dt * 8);
          if (d < 22) dead = true;
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const spin = SPIN[p.style];
      if (spin) p.rot += spin * dt;
      else p.rot = Math.atan2(p.vy, p.vx);
      // trails
      p.trailT -= dt;
      if (p.trailT <= 0) {
        switch (p.style) {
          case 'fireball':
            p.trailT = 0.025;
            this.p({ x: p.x, y: p.y, vx: rr(-20, 20), vy: rr(-30, 0), life: 0.4, s0: 9 * p.size, s1: 0, color: rand() < 0.5 ? p.c2 : p.c1, drag: 2 });
            break;
          case 'hawk':
            p.trailT = 0.03;
            this.p({ x: p.x, y: p.y, life: 0.45, s0: 7, s1: 0, color: p.c1, drag: 2 });
            break;
          case 'cross':
            p.trailT = 0.04;
            this.p({ x: p.x + rr(-16, 16), y: p.y + rr(-16, 16), vx: 0, vy: -rr(10, 40), life: 0.6, s0: 4, s1: 0, color: p.c1 });
            break;
          case 'hammer':
            p.trailT = 0.03;
            this.p({ x: p.x, y: p.y, life: 0.4, s0: 9, s1: 0, color: p.c2, drag: 2 });
            break;
          case 'arrow':
            p.trailT = 0.04;
            this.p({ x: p.x, y: p.y, life: 0.25, s0: 2.5, s1: 0, color: p.c2, drag: 2 });
            break;
          case 'shuriken':
            p.trailT = 0.04;
            this.p({ x: p.x, y: p.y, life: 0.3, s0: 4, s1: 0, color: p.c2, drag: 2 });
            break;
          case 'missile':
            p.trailT = 0.03;
            this.p({ x: p.x, y: p.y, life: 0.4, s0: 6, s1: 0, color: p.c2, drag: 2 });
            break;
          case 'chakram':
            p.trailT = 0.035;
            this.p({ x: p.x, y: p.y, life: 0.35, s0: 7, s1: 0, color: p.c2, drag: 2 });
            break;
          case 'wave':
            p.trailT = 0.03;
            this.p({ x: p.x + rr(-22, 22), y: p.y + rr(-22, 22), vx: 0, vy: -rr(8, 30), life: 0.55, s0: 5, s1: 0, color: p.c1 });
            break;
          default:
            p.trailT = 0.05;
        }
      }
      // collisions
      for (const e of this.enemies) {
        if (e.dead) continue;
        const dx = e.x - p.x, dy = e.y - p.y;
        const rad = p.r + e.r * 0.8;
        if (dx * dx + dy * dy > rad * rad) continue;
        if (p.rehit > 0 || p.boom > 0) {
          const last = p.hitAt.get(e.id) ?? -9;
          if (this.time - last < (p.rehit || 0.4)) continue;
          p.hitAt.set(e.id, this.time);
        } else {
          if (p.hit.has(e.id)) continue;
          p.hit.add(e.id);
        }
        const d = Math.hypot(p.vx, p.vy) || 1;
        this.hitEnemy(e, p.dmg, { crit: p.crit, kx: p.vx / d, ky: p.vy / d, kb: p.kb, src: 'weapon', color: p.c1, burn: p.burn ? p.dmg * 0.4 : 0 });
        if (p.style === 'wave') this.heal(0.5);
        if (p.style !== 'fireball') this.burst(p.x, p.y, 3, p.c1, { speed: 120, life: 0.25, size: 2.4, shape: 1, ang: Math.atan2(-p.vy, -p.vx), spread: 1.4 });
        if (p.explode > 0) { this.explodeProj(p); dead = true; break; }
        if (p.bounce > 0) {
          p.bounce--;
          const nt = this.nearest(e.x, e.y, 280, p.hit);
          if (nt) {
            const a = Math.atan2(nt.y - e.y, nt.x - e.x);
            p.vx = Math.cos(a) * p.speed; p.vy = Math.sin(a) * p.speed;
            p.x = e.x; p.y = e.y;
          } else {
            p.hit.clear();
            const a = rand() * TAU;
            p.vx = Math.cos(a) * p.speed; p.vy = Math.sin(a) * p.speed;
          }
          break;
        }
        if (p.rehit > 0 || p.boom > 0) continue;
        p.pierce--;
        if (p.pierce < 0) { dead = true; break; }
      }
      if (!dead) out.push(p);
    }
    this.projs = out;
  }

  private explodeProj(p: Proj) {
    this.addFx('boom', p.x, p.y, 0.5, { size: p.explode, c1: p.c1, c2: p.c2 });
    const burstClip = p.style === 'fireball' ? 'r15' : p.style === 'frost' ? 'r11' : 'r4';
    const burstN = p.style === 'fireball' ? 5 : p.style === 'frost' ? 5 : 6;
    this.addFx('anim', p.x, p.y, 0.34, { size: p.explode * 1.6, d: { clip: burstClip, frames: burstN, add: true } });
    this.burst(p.x, p.y, 12, p.c1, { speed: 200, life: 0.5, size: 5, grav: 60 });
    this.aoe(p.x, p.y, p.explode, p.dmg * 0.8, { crit: p.crit, kb: 220, src: 'weapon', color: p.c1, burn: p.burn ? p.dmg * 0.4 : 0 });
    this.shake = Math.max(this.shake, 2.5);
    sfx('boom');
    p.life = 0;
  }

  private updateEProjs(dt: number) {
    const P = this.player;
    const out: EProj[] = [];
    for (const p of this.eprojs) {
      p.t += dt;
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const dx = P.x - p.x, dy = P.y - 14 - p.y;
      if (dx * dx + dy * dy < (p.r + 10) ** 2) {
        this.hurtPlayer(p.dmg);
        this.burst(p.x, p.y, 6, p.color, { speed: 100, life: 0.3, size: 3 });
        continue;
      }
      if (p.life > 0) out.push(p);
    }
    this.eprojs = out;
  }

  private updateHazards(dt: number) {
    const P = this.player;
    const out: Hazard[] = [];
    for (const h of this.hazards) {
      h.t += dt;
      if (h.t >= h.delay) {
        this.addFx('boom', h.x, h.y, 0.5, { size: h.r, c1: '#ffffff', c2: h.color });
        this.burst(h.x, h.y, 14, h.color, { speed: 180, life: 0.5, size: 5 });
        const dx = P.x - h.x, dy = P.y - h.y;
        if (dx * dx + dy * dy < (h.r + 8) ** 2) this.hurtPlayer(h.dmg);
        this.shake = Math.max(this.shake, 4);
        continue;
      }
      out.push(h);
    }
    this.hazards = out;
  }

  // ------------------------------------------------------------ zones
  private updateZones(dt: number) {
    const P = this.player;
    const out: Zone[] = [];
    this.buff = 1;
    for (const z of this.zones) {
      z.life -= dt;
      z.t += dt;
      if (z.life <= 0) {
        if (z.kind === 'void') this.collapse(z);
        continue;
      }
      let remove = false;
      if (z.kind === 'trap') {
        if (z.t > z.armed) {
          for (const e of this.enemies) {
            if (e.dead) continue;
            const dx = e.x - z.x, dy = e.y - z.y;
            if (dx * dx + dy * dy < (e.r + 30) ** 2) {
              this.addFx('boom', z.x, z.y, 0.55, { size: z.r, c1: z.c1, c2: z.c2 });
              this.burst(z.x, z.y, 18, z.c1, { speed: 240, life: 0.6, size: 5, grav: 60 });
              this.aoe(z.x, z.y, z.r, z.dmg, { crit: z.crit, kb: 280, stun: 0.9, src: 'weapon', color: z.c1 });
              this.shake = Math.max(this.shake, 5);
              sfx('boom');
              remove = true;
              break;
            }
          }
        }
      } else {
        if (z.kind === 'banner') {
          const bx = P.x - z.x, by = P.y - z.y;
          if (bx * bx + by * by < z.r * z.r) this.buff = 1.25;
        }
        if (z.kind === 'void') {
          for (const e of this.enemies) {
            if (e.dead) continue;
            const dx = z.x - e.x, dy = z.y - e.y;
            const d = Math.hypot(dx, dy);
            if (d < z.r * 2.1 && d > 6) {
              const pull = (e.boss ? 40 : 190) * (1 - d / (z.r * 2.4));
              e.x += (dx / d) * pull * dt;
              e.y += (dy / d) * pull * dt;
            }
          }
          if (rand() < dt * 50) {
            const a = rand() * TAU, d = z.r * rr(1.2, 2);
            this.p({ x: z.x + Math.cos(a) * d, y: z.y + Math.sin(a) * d * 0.8, vx: -Math.cos(a) * d * 1.6, vy: -Math.sin(a) * d * 1.3, life: 0.6, s0: 5, s1: 0, color: z.c1 });
          }
        }
        if (z.kind === 'roots' && rand() < dt * 14) {
          const a = rand() * TAU, d = Math.sqrt(rand()) * z.r;
          this.p({ x: z.x + Math.cos(a) * d, y: z.y + Math.sin(a) * d * 0.7, vy: -rr(20, 50), vx: rr(-15, 15), life: 0.8, s0: 4, s1: 0, color: z.c1, shape: 4, rot: rand() * TAU });
        }
        if (z.kind === 'banner' && rand() < dt * 12) {
          const a = rand() * TAU, d = Math.sqrt(rand()) * z.r;
          this.p({ x: z.x + Math.cos(a) * d, y: z.y + Math.sin(a) * d * 0.7, vy: -rr(30, 60), life: 0.9, s0: 3.5, s1: 0, color: '#ffb060' });
        }
        // continuous slow
        if (z.slow > 0) {
          for (const e of this.enemies) {
            if (e.dead) continue;
            const dx = e.x - z.x, dy = e.y - z.y;
            if (dx * dx + dy * dy < (z.r + e.r * 0.5) ** 2) { e.slowT = Math.max(e.slowT, 0.35); e.slowAmt = Math.max(e.slowAmt, e.boss ? z.slow * 0.5 : z.slow); }
          }
        }
        z.tick -= dt;
        if (z.tick <= 0) {
          z.tick = z.interval;
          for (const e of this.enemies) {
            if (e.dead) continue;
            const dx = e.x - z.x, dy = e.y - z.y;
            if (dx * dx + dy * dy < (z.r + e.r * 0.5) ** 2) {
              this.hitEnemy(e, z.dmg, {
                src: 'weapon', color: z.c1, quiet: z.kind === 'smoke' || z.kind === 'poison' || z.kind === 'banner' || z.kind === 'void' || z.kind === 'roots',
                poison: z.kind === 'poison' ? z.dmg * 0.8 : 0, poisonT: 2,
                stun: z.kind === 'roots' ? 0.4 : 0,
                kb: z.kind === 'rain' ? 30 : 0, kx: dx, ky: dy,
              });
            }
          }
          if (z.kind === 'sanct') {
            const dx = P.x - z.x, dy = P.y - z.y;
            if (dx * dx + dy * dy < z.r * z.r) {
              P.hp = Math.min(P.maxHp, P.hp + z.heal);
              this.p({ x: P.x + rr(-8, 8), y: P.y - 20, vy: -40, life: 0.6, s0: 4, s1: 0, color: '#8dff9a' });
            }
          }
        }
        if (z.kind === 'rain' && rand() < dt * 40) {
          const a = rand() * TAU, d = Math.sqrt(rand()) * z.r;
          this.p({ x: z.x + Math.cos(a) * d, y: z.y + Math.sin(a) * d, vy: -30, life: 0.3, s0: 3, s1: 0, color: z.c1, shape: 1, vx: 0 });
        }
        if (z.kind === 'poison' && rand() < dt * 10) {
          const a = rand() * TAU, d = Math.sqrt(rand()) * z.r;
          this.p({ x: z.x + Math.cos(a) * d, y: z.y + Math.sin(a) * d * 0.7, vy: -rr(20, 40), life: 0.7, s0: 4, s1: 1, color: z.c1, add: false, a: 0.7 });
        }
        if (z.kind === 'smoke' && rand() < dt * 12) {
          const a = rand() * TAU, d = Math.sqrt(rand()) * z.r;
          this.p({ x: z.x + Math.cos(a) * d, y: z.y + Math.sin(a) * d * 0.7, vy: -rr(5, 18), life: 1, s0: 14, s1: 22, color: z.c2, shape: 3, add: false, a: 0.35 });
        }
        if (z.kind === 'sanct' && rand() < dt * 14) {
          const a = rand() * TAU, d = Math.sqrt(rand()) * z.r;
          this.p({ x: z.x + Math.cos(a) * d, y: z.y + Math.sin(a) * d * 0.7, vy: -rr(30, 70), life: 1, s0: 4, s1: 0, color: z.c1 });
        }
      }
      if (!remove) out.push(z);
    }
    this.zones = out;
  }

  // ------------------------------------------------------------ pickups
  private updatePickups(dt: number) {
    const P = this.player;
    const out: Pickup[] = [];
    const mag = this.stats.magnet;
    for (const p of this.pickups) {
      p.t += dt;
      if (p.zv !== 0 || p.z > 0) {
        p.z += p.zv * dt;
        p.zv -= 520 * dt;
        if (p.z < 0) {
          p.z = 0;
          p.zv = p.zv < -90 ? -p.zv * 0.35 : 0;
        }
      }
      const dx = P.x - p.x, dy = P.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const canMag = p.kind === 'gem' || p.kind === 'coin';
      if (!p.pulled && canMag && d < mag) p.pulled = true;
      if (p.kind === 'heart' && d < mag * 0.6) p.pulled = true;
      if (p.kind === 'loot' && d < Math.max(70, mag * 0.7)) p.pulled = true;
      if (p.pulled) {
        p.speed = Math.min(760, p.speed + 1500 * dt);
        p.x += (dx / d) * p.speed * dt;
        p.y += (dy / d) * p.speed * dt;
      }
      if (d < 18) {
        this.collect(p);
        continue;
      }
      out.push(p);
    }
    this.pickups = out;
  }

  private collect(p: Pickup) {
    const P = this.player;
    switch (p.kind) {
      case 'gem':
        this.gainXp(p.v);
        sfx('gem');
        break;
      case 'coin': {
        const g = Math.round(p.v * this.map.rewardMul);
        this.gold += g;
        sfx('coin');
        this.text(P.x, P.y - 56, '+' + g + 'g', '#ffd54a', 12);
        break;
      }
      case 'heart':
        P.hp = Math.min(P.maxHp, P.hp + P.maxHp * 0.3);
        this.text(P.x, P.y - 56, '+HP', '#8dff9a', 14);
        this.burst(P.x, P.y - 20, 12, '#ff6a8a', { speed: 140, life: 0.6, size: 4 });
        sfx('pick');
        break;
      case 'magnet':
        for (const q of this.pickups) if (q.kind === 'gem' || q.kind === 'coin' || q.kind === 'loot') q.pulled = true;
        this.addFx('ring', P.x, P.y, 0.7, { size: 200, c1: '#ff8ad8', c2: '#fff', follow: true });
        this.text(P.x, P.y - 56, 'MAGNET!', '#ff8ad8', 14);
        sfx('pick');
        break;
      case 'bomb': {
        this.addFx('pulse', P.x, P.y, 0.9, { size: 520, c1: '#ffd9a0', c2: '#ff6a2a', follow: true, d: { lvl: 4 } });
        for (const e of this.enemies) {
          if (e.dead || e.boss) continue;
          const dx = e.x - P.x, dy = e.y - P.y;
          if (dx * dx + dy * dy < this.viewR * this.viewR) this.hitEnemy(e, 90 + this.level * 8, { src: 'misc', kb: 300, kx: dx, ky: dy, quiet: true });
        }
        this.shake = 12;
        this.flashA = 0.5;
        this.flashColor = '#ffd9a0';
        sfx('boom');
        break;
      }
      case 'loot':
        if (p.item) this.collectItem(p.item);
        break;
      case 'chest': {
        const n = p.v;
        this.pendingChoices += n;
        this.gold += Math.round(10 * n * this.map.rewardMul);
        this.addFx('pulse', P.x, P.y, 0.9, { size: 160, c1: '#ffe27a', c2: '#fff', follow: true, d: { lvl: 3 } });
        this.burst(P.x, P.y - 20, 24, '#ffd54a', { speed: 240, life: 0.8, size: 4, grav: 120 });
        this.text(P.x, P.y - 60, 'TREASURE!', '#ffd54a', 16);
        sfx('pick');
        break;
      }
    }
  }

  // ------------------------------------------------------------ fx / particles
  private updateFx(dt: number) {
    const P = this.player;
    const n = this.fx.length;
    for (let i = 0; i < n; i++) {
      const f = this.fx[i];
      f.t += dt;
      if (f.follow) { f.x = P.x; f.y = P.y; }
      if (f.update) f.update(dt, f);
    }
    this.fx = this.fx.filter((f) => f.t < f.dur);
  }

  private updateParticles(dt: number) {
    const out: Particle[] = [];
    for (const q of this.parts) {
      q.life -= dt;
      if (q.life <= 0) { this.freeParts.push(q); continue; }
      if (q.drag) {
        const k = Math.exp(-q.drag * dt);
        q.vx *= k; q.vy *= k;
      }
      q.vy += q.grav * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.rot += q.vr * dt;
      out.push(q);
    }
    this.parts = out;
  }

  private updateTexts(dt: number) {
    const out: FloatText[] = [];
    for (const t of this.texts) {
      t.life -= dt;
      t.y += t.vy * dt;
      t.vy *= Math.exp(-2.5 * dt);
      if (t.life > 0) out.push(t);
    }
    this.texts = out;
  }

  // ------------------------------------------------------------ level-up
  private openLevelUp() {
    this.state = 'levelup';
    this.choices = this.makeChoices();
    this.opts.onLevelUp?.(this.choices);
  }

  makeChoices(): Choice[] {
    const pool: { w: number; c: Choice }[] = [];
    const ownedW = new Map(this.weapons.map((w) => [w.id, w]));
    for (const w of this.weapons) {
      if (w.level < 8) {
        pool.push({
          w: 4,
          c: { kind: 'weapon', id: w.id, name: w.def.name, desc: weaponLevelText(w.def, w.level + 1), level: w.level + 1, isNew: false, icon: w.def.icon, color: w.def.color2, tag: w.def.kind },
        });
      }
    }
    if (this.weapons.length < 6) {
      for (const id of this.form.pool) {
        if (ownedW.has(id)) continue;
        const def = WEAPONS[id];
        pool.push({ w: 6, c: { kind: 'weapon', id, name: def.name, desc: def.desc, level: 1, isNew: true, icon: def.icon, color: def.color2, tag: def.kind } });
      }
    }
    for (const id of Object.keys(this.passives)) {
      const def = PASSIVES[id];
      if (this.passives[id] < def.max) {
        pool.push({ w: 2.5, c: { kind: 'passive', id, name: def.name, desc: def.desc, level: this.passives[id] + 1, isNew: false, icon: def.icon, color: def.color, tag: 'Passive' } });
      }
    }
    if (Object.keys(this.passives).length < 8) {
      for (const id of Object.keys(PASSIVES)) {
        if (this.passives[id]) continue;
        const def = PASSIVES[id];
        pool.push({ w: 0.8, c: { kind: 'passive', id, name: def.name, desc: def.desc, level: 1, isNew: true, icon: def.icon, color: def.color, tag: 'Passive' } });
      }
    }
    const res: Choice[] = [];
    for (let i = 0; i < 3 && pool.length; i++) {
      const tot = pool.reduce((s, p) => s + p.w, 0);
      let r = rand() * tot;
      let idx = 0;
      for (let j = 0; j < pool.length; j++) {
        r -= pool[j].w;
        if (r <= 0) { idx = j; break; }
      }
      res.push(pool[idx].c);
      pool.splice(idx, 1);
    }
    while (res.length < 3) {
      if (res.length % 2 === 0) res.push({ kind: 'heal', id: 'heal', name: 'Healing Draught', desc: 'Restore 40% of your health.', level: 0, isNew: false, icon: 'heart', color: '#ff5a7a', tag: 'Boon' });
      else res.push({ kind: 'gold', id: 'gold', name: 'Pouch of Gold', desc: `Gain ${Math.round(60 * this.map.rewardMul)} gold.`, level: 0, isNew: false, icon: 'coins', color: '#ffd54a', tag: 'Boon' });
    }
    return res;
  }

  choose(i: number) {
    if (this.state !== 'levelup') return;
    const c = this.choices[i];
    if (!c) return;
    const P = this.player;
    if (c.kind === 'weapon') {
      const ex = this.weapons.find((w) => w.id === c.id);
      if (ex) this.levelWeapon(ex);
      else this.addWeapon(c.id);
    } else if (c.kind === 'passive') {
      this.passives[c.id] = (this.passives[c.id] || 0) + 1;
      if (c.id === 'phoenix') this.revives++;
      this.recalc();
    } else if (c.kind === 'heal') {
      P.hp = Math.min(P.maxHp, P.hp + P.maxHp * 0.4);
    } else {
      this.gold += Math.round(60 * this.map.rewardMul);
    }
    if (this.perk === 'benediction') {
      P.hp = Math.min(P.maxHp, P.hp + P.maxHp * 0.3);
      this.addFx('pulse', P.x, P.y, 0.8, { size: 150, c1: '#ffe9a0', c2: '#fff', follow: true, d: { lvl: 2 } });
    }
    sfx('pick');
    this.pendingChoices = Math.max(0, this.pendingChoices - 1);
    this.state = 'play';
    this.choices = [];
    this.emitHud();
    if (this.pendingChoices > 0) this.openLevelUp();
  }

  reroll() {
    if (this.state !== 'levelup' || this.rerolls <= 0) return;
    this.rerolls--;
    this.choices = this.makeChoices();
    this.opts.onLevelUp?.(this.choices);
    this.emitHud();
  }
}

const SPIN: Record<string, number> = { hammer: 14, shuriken: 20, cross: 4, chakram: 18 };

function distSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const abx = bx - ax, aby = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / (abx * abx + aby * aby || 1)));
  const cx = ax + abx * t, cy = ay + aby * t;
  return Math.hypot(px - cx, py - cy);
}
