// World renderer: layered canvas drawing with glow, particles and skill animations
import { EProj, Enemy, Fx, Game, Hazard, Orb, Pet, Pickup, Proj, Zone } from './engine';
import { art } from './art-assets';
import {
  Ctx, TILE, buildPickups, buildProps, drawGlow, ell, getBgTile, getLootSprite, getProp, glowSprite, hash2, makeCanvas, pickupSprites, rgba,
} from './art';
import { MapAmbient } from './maps';
import { buildMobs, mobs } from './mobs';
import { RARITIES } from './gear';
import { drawCharacter } from './chars';

const TAU = Math.PI * 2;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

let shadowSpr: HTMLCanvasElement | null = null;
let ready = false;
export function initRenderer() {
  if (ready) return;
  buildProps();
  buildPickups();
  buildMobs();
  getBgTile();
  shadowSpr = makeCanvas(64, 32);
  const g = shadowSpr.getContext('2d')!;
  const gr = g.createRadialGradient(32, 16, 0, 32, 16, 30);
  gr.addColorStop(0, 'rgba(0,0,0,0.75)');
  gr.addColorStop(0.6, 'rgba(0,0,0,0.4)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.save();
  g.scale(1, 0.5);
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  g.restore();
  ready = true;
}

export interface JoyState {
  active: boolean;
  ox: number;
  oy: number;
  x: number;
  y: number;
}

interface DrawItem {
  y: number;
  k: number; // 0 prop 1 enemy 2 player
  o: unknown;
  x: number;
}

const CELL = 210;
function propAt(cx: number, cy: number, thresh: [number, string][]): { id: string; x: number; y: number } | null {
  if (hash2(cx, cy, 7) > 0.62) return null;
  const x = (cx + 0.15 + hash2(cx, cy, 1) * 0.7) * CELL;
  const y = (cy + 0.15 + hash2(cx, cy, 2) * 0.7) * CELL;
  if (x * x + y * y < 170 * 170) return null;
  const r = hash2(cx, cy, 3);
  for (const [t, id] of thresh) if (r < t) return { id, x, y };
  return null;
}

const ENEMY_FPS: Record<string, number> = {
  bat: 12, imp: 10, ghost: 5, slime: 4, skeleton: 5, cultist: 4, orc: 4, golem: 3, slimeking: 3, colossus: 2.5, demon: 4, reaper: 3.5,
  wolf: 8, shroom: 3, spider: 8, snowbat: 12, iceslime: 4, frostwolf: 8, frostshade: 5, yeti: 4,
  cinderhound: 8, magmagolem: 3, mummy: 4, gargoyle: 6, bonespider: 8,
  treant: 2.5, icegiant: 2.5, frostwraith: 4, magmatitan: 2.5,
};
const FLYERS = new Set(['bat', 'ghost', 'imp', 'demon', 'reaper', 'snowbat', 'frostshade', 'gargoyle', 'frostwraith']);

export function render(ctx: Ctx, g: Game, W: number, H: number, dpr: number, now: number, joy?: JoyState) {
  initRenderer();
  const zoom = Math.max(0.7, Math.min(1.45, Math.min(W / 880, H / 560)));
  g.zoom = zoom;
  g.viewR = Math.hypot(W / 2, H / 2) / zoom;
  const P = g.player;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = g.map.theme.base;
  ctx.fillRect(0, 0, W, H);

  const sx = (Math.random() - 0.5) * g.shake * 2;
  const sy = (Math.random() - 0.5) * g.shake * 2;
  ctx.translate(W / 2, H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-g.cam.x + sx, -g.cam.y + sy);

  const hw = W / 2 / zoom + 40, hh = H / 2 / zoom + 40;
  const left = g.cam.x - hw, right = g.cam.x + hw, top = g.cam.y - hh, bottom = g.cam.y + hh;

  // ---- ground
  const tile = getBgTile(g.map.id);
  for (let tx = Math.floor(left / TILE); tx <= Math.floor(right / TILE); tx++) {
    for (let ty = Math.floor(top / TILE); ty <= Math.floor(bottom / TILE); ty++) {
      ctx.drawImage(tile, tx * TILE, ty * TILE, TILE + 1, TILE + 1);
    }
  }

  // ground fx + zones + hazards
  for (const z of g.zones) if (inView(z.x, z.y, z.r + 40, left, right, top, bottom)) drawZone(ctx, z, now);
  for (const h of g.hazards) drawHazard(ctx, h, now);
  for (const f of g.fx) if (f.z === 0) drawFx(ctx, f, g, now);

  // pickups
  for (const p of g.pickups) if (inView(p.x, p.y, 40, left, right, top, bottom)) drawPickup(ctx, p, now);

  // ---- collect sorted drawables
  const items: DrawItem[] = [];
  const lights: { x: number; y: number; c: string; r: number; a: number }[] = [];
  for (let cx = Math.floor((left - 60) / CELL); cx <= Math.floor((right + 60) / CELL); cx++) {
    for (let cy = Math.floor((top - 20) / CELL); cy <= Math.floor((bottom + 140) / CELL); cy++) {
      const pr = propAt(cx, cy, g.map.props);
      if (pr) items.push({ y: pr.y, k: 0, o: pr.id, x: pr.x });
    }
  }
  for (const e of g.enemies) {
    if (e.dead || !inView(e.x, e.y, 90, left, right, top, bottom)) continue;
    items.push({ y: e.y, k: 1, o: e, x: e.x });
  }
  items.push({ y: P.y + 12, k: 2, o: P, x: P.x });
  // strict layers: props, then creatures, then player — y-sorted within each layer.
  // never let props chop monsters in half (body hidden behind a rock, legs sticking out)
  items.sort((a, b) => a.k - b.k || a.y - b.y);

  // shadows first
  if (shadowSpr) {
    ctx.globalAlpha = 0.9;
    for (const it of items) {
      if (it.k === 1) {
        const e = it.o as Enemy;
        const s = e.r * 2.3;
        ctx.drawImage(shadowSpr, e.x - s / 2, e.y + e.r * 0.45, s, s * 0.5);
      }
    }
    if (!P.hidden) ctx.drawImage(shadowSpr, P.x - 24, P.y + 6, 48, 18);
    ctx.globalAlpha = 1;
  }
  // elite / boss under-glow
  ctx.globalCompositeOperation = 'lighter';
  for (const it of items) {
    if (it.k !== 1) continue;
    const e = it.o as Enemy;
    if (e.elite) drawGlow(ctx, '#ffcf40', e.x, e.y, e.r * 2.6 + Math.sin(now * 5) * 4, 0.55);
    if (e.boss) drawGlow(ctx, e.type === 'reaper' ? '#8a6aff' : '#ff4a3a', e.x, e.y, e.r * 2.4, 0.35 + Math.sin(now * 3) * 0.08);
    if (e.slowT > 0 && !e.boss) drawGlow(ctx, '#5ac8ff', e.x, e.y + e.r * 0.4, e.r * 1.6, 0.4);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  for (const it of items) {
    if (it.k === 0) {
      const id = it.o as string;
      const s = getProp(id, g.map.id);
      ctx.drawImage(s.canvas, it.x - s.ax, it.y - s.ay, s.w, s.h);
      if (s.glowColor) lights.push({ x: it.x, y: it.y + (s.glowY ?? -20), c: s.glowColor, r: s.glowR ?? 80, a: 0.35 });
    }
  }

  for (const pet of g.pets) drawPet(ctx, g, pet, now);

  for (const it of items) {
    if (it.k === 1) drawEnemy(ctx, it.o as Enemy, now);
    else if (it.k === 2) drawPlayer(ctx, g, now);
  }

  // projectiles + orbs
  for (const p of g.projs) drawProj(ctx, p, now);
  for (const o of g.orbs) drawOrb(ctx, o, now);
  for (const p of g.eprojs) drawEProj(ctx, p, now);

  // top fx
  for (const f of g.fx) if (f.z === 1) drawFx(ctx, f, g, now);

  // particles
  drawParticles(ctx, g);

  // lights (additive)
  ctx.globalCompositeOperation = 'lighter';
  for (const l of lights) {
    const flick = 1 + Math.sin(now * 9 + l.x) * 0.08;
    drawGlow(ctx, l.c, l.x, l.y, l.r * flick, l.a);
  }
  drawGlow(ctx, g.form.palette.glow, P.x, P.y - 10, 130, 0.13 + (g.form.tier ? 0.06 : 0));
  // ambient motes
  for (let i = 0; i < 36; i++) {
    const bx = hash2(i, 1, 11) * 1400, by = hash2(i, 2, 11) * 900;
    const x = ((bx + now * (6 + (i % 5) * 3) + Math.sin(now * 0.6 + i) * 30) % 1400) - 700 + g.cam.x * 0.0;
    const y = ((by - now * (4 + (i % 4) * 2)) % 900 + 900) % 900 - 450;
    const tw = 0.35 + 0.35 * Math.sin(now * 2 + i * 3.1);
    drawGlow(ctx, i % 3 === 0 ? '#ffe9a0' : '#b6ff9a', g.cam.x + x, g.cam.y + y, 5 + (i % 3) * 2, tw * 0.5);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  // floating texts
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const t of g.texts) {
    const k = t.life / t.max;
    const pop = k > 0.85 ? 1 + (k - 0.85) * 4 : 1;
    ctx.globalAlpha = Math.min(1, k * 2);
    ctx.font = `800 ${Math.round(t.size * pop)}px "Trebuchet MS", "Segoe UI", sans-serif`;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(10,5,20,0.9)';
    ctx.strokeText(t.txt, t.x, t.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.txt, t.x, t.y);
  }
  ctx.globalAlpha = 1;

  // ---- screen-space post
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawAmbient(ctx, W, H, now, g.map.ambient);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = g.map.tint;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.hypot(W, H) * 0.62);
  vg.addColorStop(0, `rgba(${g.map.fog},0)`);
  vg.addColorStop(1, `rgba(${g.map.fog},0.72)`);
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  const lowHp = P.hp / P.maxHp < 0.3 ? (0.3 - P.hp / P.maxHp) / 0.3 : 0;
  const hf = Math.max(g.hurtFlash, lowHp * (0.35 + 0.2 * Math.sin(now * 6)));
  if (hf > 0.01) {
    const rg2 = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.hypot(W, H) * 0.6);
    rg2.addColorStop(0, 'rgba(200,0,0,0)');
    rg2.addColorStop(1, `rgba(220,10,20,${Math.min(0.75, hf)})`);
    ctx.fillStyle = rg2;
    ctx.fillRect(0, 0, W, H);
  }
  if (g.flashA > 0.01) {
    ctx.globalAlpha = Math.min(0.75, g.flashA);
    ctx.fillStyle = g.flashColor;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
  if (g.state === 'levelup') {
    ctx.fillStyle = 'rgba(6,3,16,0.35)';
    ctx.fillRect(0, 0, W, H);
  }

  // joystick
  if (joy && joy.active) {
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(joy.ox, joy.oy, 54, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath(); ctx.arc(joy.ox, joy.oy, 54, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath(); ctx.arc(joy.x, joy.y, 24, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function inView(x: number, y: number, m: number, l: number, r: number, t: number, b: number) {
  return x > l - m && x < r + m && y > t - m && y < b + m;
}

// screen-space weather/motes per map theme
function drawAmbient(ctx: Ctx, W: number, H: number, now: number, a: MapAmbient) {
  const n = a.kind === 'snow' ? 90 : a.kind === 'embers' ? 46 : a.kind === 'spores' ? 40 : 30;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const h1 = hash2(i, 7, 3), h2 = hash2(i, 8, 3), h3 = hash2(i, 9, 3);
    if (a.kind === 'snow') {
      const x = (((h1 * W + Math.sin(now * 0.7 + i * 2.3) * 26 + now * (14 + h3 * 26)) % W) + W) % W;
      const y = (((h2 * H + now * (26 + h3 * 46)) % H) + H) % H;
      const r = 1 + h3 * 2.2;
      ctx.globalAlpha = 0.3 + h3 * 0.5;
      ctx.fillStyle = i % 4 === 0 ? a.c2 : a.c1;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (a.kind === 'embers') {
      const x = (((h1 * W + Math.sin(now * 1.1 + i * 1.7) * 22) % W) + W) % W;
      const y = (((h2 * H - now * (22 + h3 * 42)) % H) + H) % H;
      const tw = 0.35 + 0.5 * Math.abs(Math.sin(now * 2.4 + i * 2.9));
      ctx.globalAlpha = tw * 0.75;
      ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createRadialGradient(x, y, 0, x, y, 5 + h3 * 7);
      gr.addColorStop(0, i % 3 === 0 ? a.c1 : a.c2);
      gr.addColorStop(1, 'rgba(255,120,30,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(x - 12, y - 12, 24, 24);
      ctx.globalCompositeOperation = 'source-over';
    } else if (a.kind === 'spores') {
      const x = ((h1 * W + Math.sin(now * 0.5 + i * 2.1) * 40 + now * 6) % W + W) % W;
      const y = ((h2 * H + Math.cos(now * 0.4 + i * 1.3) * 34 - now * 5) % H + H) % H;
      const tw = 0.25 + 0.4 * Math.abs(Math.sin(now * 1.3 + i * 3.7));
      ctx.globalAlpha = tw;
      ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createRadialGradient(x, y, 0, x, y, 6 + h3 * 8);
      gr.addColorStop(0, i % 2 === 0 ? a.c1 : a.c2);
      gr.addColorStop(1, 'rgba(120,80,255,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(x - 14, y - 14, 28, 28);
      ctx.globalCompositeOperation = 'source-over';
    } else {
      // fireflies
      const x = ((h1 * W + Math.sin(now * 0.6 + i * 2.2) * 50 + now * (4 + h3 * 8)) % W + W) % W;
      const y = ((h2 * H + Math.cos(now * 0.5 + i * 1.9) * 40 - now * (3 + h3 * 5)) % H + H) % H;
      const tw = Math.max(0, Math.sin(now * 1.6 + i * 2.6)) * 0.7 + 0.12;
      ctx.globalAlpha = tw;
      ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createRadialGradient(x, y, 0, x, y, 6 + h3 * 5);
      gr.addColorStop(0, i % 3 === 0 ? a.c1 : a.c2);
      gr.addColorStop(1, 'rgba(180,255,140,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(x - 12, y - 12, 24, 24);
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------ entities
function drawEnemy(ctx: Ctx, e: Enemy, now: number) {
  const m = mobs[e.type];
  if (!m) return;
  const fps = ENEMY_FPS[e.type] ?? 5;
  const f = Math.floor(e.t * fps) & 1;
  const img = e.flash > 0 ? m.flash[f] : m.frames[f];
  const sc = e.r / e.def.r;
  const size = m.size * sc;
  const fly = FLYERS.has(e.type);
  let lift = 0;
  if (fly) lift = e.r * 0.5 + Math.sin(e.t * 4 + e.phase) * 3;
  else lift = Math.abs(Math.sin(e.t * (fps * 1.6))) * 2;
  let sqx = 1, sqy = 1;
  if (e.flash > 0) { sqx = 1.12; sqy = 0.9; }
  const stunned = e.stunT > 0 && !e.boss;
  ctx.save();
  ctx.translate(e.x, e.y - lift);
  if (e.st === 1 && e.def.ai === 'charger') ctx.translate(Math.sin(now * 80) * 1.5, 0);
  if (e.face < 0 && e.type !== 'bat') ctx.scale(-1, 1);
  ctx.scale(sqx, sqy);
  ctx.globalAlpha = (e.type === 'ghost' ? 0.82 : 1) * Math.min(1, e.spawn * 1.2);
  ctx.drawImage(img, -size / 2, -size / 2, size, size);
  if (stunned) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.45;
    ctx.drawImage(m.flash[f], -size / 2, -size / 2, size, size);
  }
  ctx.restore();
  if (e.spawn < 1) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, '#b090ff', e.x, e.y, e.r * (2.4 - e.spawn), 0.5 * (1 - e.spawn));
    ctx.restore();
  }
}

function drawPet(ctx: Ctx, g: Game, pet: Pet, now: number) {
  const img = art('pet_' + pet.type);
  const bob = Math.sin(pet.hop) * 1.8;
  const y = pet.y + bob;
  ctx.fillStyle = 'rgba(20, 16, 48, 0.28)';
  ell(ctx, pet.x, pet.y + 2, 16, 5.5);
  ctx.fill();
  if (g.petFrenzy > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, g.form.palette.glow, pet.x, pet.y - 12, 27 + Math.sin(now * 10) * 4, 0.5);
    ctx.restore();
  }
  if (img) {
    const h = 48, w = (img.width / img.height) * h;
    ctx.save();
    ctx.translate(pet.x, y);
    if (Math.cos(pet.ang) < 0) ctx.scale(-1, 1);
    ctx.drawImage(img, -w / 2, -h, w, h);
    ctx.restore();
  } else {
    ctx.fillStyle = g.form.palette.accent;
    ell(ctx, pet.x, y - 12, 11, 9);
    ctx.fill();
    ctx.fillStyle = '#1a1233';
    ell(ctx, pet.x - 3, y - 14, 1.6, 2);
    ctx.fill();
    ell(ctx, pet.x + 3, y - 14, 1.6, 2);
    ctx.fill();
  }
}

// Glowing rebirth wings: white (R1), blue (R2), purple (R3).
function drawWings(ctx: Ctx, tier: number, t: number) {
  const pal = tier === 1
    ? { glow: '#eaf4ff', mid: '#ffffff', deep: '#cfe2f7' }
    : tier === 2
      ? { glow: '#5ab0ff', mid: '#3f8fff', deep: '#1f5fd0' }
      : { glow: '#b06aff', mid: '#8a3fff', deep: '#5a1fbf' };
  const flap = Math.sin(t * 3.2) * 0.12;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g1 = ctx.createRadialGradient(0, -26, 4, 0, -26, 46);
  g1.addColorStop(0, pal.glow);
  g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = g1;
  ctx.fillRect(-46, -72, 92, 92);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const a = side * (0.5 + i * 0.16 + flap);
      const L = 34 - i * 2.4;
      ctx.save();
      ctx.translate(side * 6, -26);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(side * 5, -L * 0.55, 0, -L);
      ctx.quadraticCurveTo(-side * 5, -L * 0.55, 0, 0);
      ctx.fillStyle = i % 2 ? pal.mid : pal.deep;
      ctx.globalAlpha = 0.8 - i * 0.07;
      ctx.fill();
      ctx.strokeStyle = pal.glow;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.5;
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawPlayer(ctx: Ctx, g: Game, now: number) {
  const P = g.player;
  if (P.hidden) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, g.form.palette.glow, P.x, P.y - 10, 40 + Math.sin(now * 30) * 6, 0.7);
    ctx.restore();
    return;
  }
  const flick = P.iframes > 0 && P.invuln <= 0 ? (Math.sin(now * 60) > 0 ? 0.35 : 1) : 1;
  ctx.save();
  ctx.translate(P.x, P.y + 12);
  if (g.state === 'ending' && !g.won) ctx.globalAlpha = 0.5;
  if (g.tier > 0) drawWings(ctx, g.tier, now);
  drawCharacter(ctx, g.form, P.walkT, {
    moving: P.moving, face: P.faceSm ?? P.face, cast: P.cast, alpha: flick, scale: 1.12,
    weapon: g.gearWeapon ? art('held_' + g.gearWeapon) : null, weaponBase: g.gearWeapon,
    worn: {
      helm: g.gearWorn.helm ? art(g.gearWorn.helm) : null,
      armor: g.gearWorn.armor ? art(g.gearWorn.armor) : null,
      boots: g.gearWorn.boots ? art(g.gearWorn.boots) : null,
      trinket: g.gearWorn.trinket ? art(g.gearWorn.trinket) : null,
    },
  });
  ctx.restore();
  if (P.invuln > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5 + Math.sin(now * 12) * 0.2;
    ctx.strokeStyle = g.form.palette.glow;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(P.x, P.y - 10, 30, 0, TAU); ctx.stroke();
    drawGlow(ctx, g.form.palette.glow, P.x, P.y - 10, 44, 0.4);
    ctx.restore();
  }
}

function drawPickup(ctx: Ctx, p: Pickup, now: number) {
  const bob = Math.sin(now * 4 + p.x * 0.1) * 1.8;
  const y = p.y - p.z - 6 + bob;
  ctx.save();
  if (p.kind === 'gem') {
    const key = p.v < 3 ? 'gem1' : p.v < 8 ? 'gem2' : p.v < 20 ? 'gem3' : 'gem4';
    const s = pickupSprites[key];
    const col = key === 'gem1' ? '#4cc9ff' : key === 'gem2' ? '#4cff8a' : key === 'gem3' ? '#ff5a8a' : '#c07cff';
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, col, p.x, y, s.size * 0.9, 0.45 + Math.sin(now * 6 + p.x) * 0.1);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(s.canvas, p.x - s.size / 2, y - s.size / 2, s.size, s.size);
  } else if (p.kind === 'coin') {
    const s = pickupSprites.coin;
    const sxs = Math.abs(Math.cos(now * 5 + p.x));
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, '#ffd54a', p.x, y, 14, 0.35);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(s.canvas, p.x - (s.size / 2) * Math.max(0.2, sxs), y - s.size / 2, s.size * Math.max(0.2, sxs), s.size);
  } else if (p.kind === 'loot' && p.item) {
    const it = p.item;
    const col = RARITIES[it.rarity].color;
    const spr = getLootSprite(it.slot, it.rarity, col);
    const pulse = 1 + Math.sin(now * 5 + p.x) * 0.06;
    ctx.globalCompositeOperation = 'lighter';
    if (it.rarity >= 2) {
      const bw = 8 + it.rarity * 4;
      const gr = ctx.createLinearGradient(0, y - 150, 0, y);
      gr.addColorStop(0, rgba(col, 0));
      gr.addColorStop(1, rgba(col, 0.55));
      ctx.fillStyle = gr;
      ctx.fillRect(p.x - bw / 2, y - 150, bw, 150);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(p.x - 1.2, y - 110, 2.4, 110);
    }
    drawGlow(ctx, col, p.x, y, 26 + it.rarity * 7, 0.6 + Math.sin(now * 4) * 0.1);
    if (it.rarity >= 4) {
      // Uniques radiate glowing gold
      drawGlow(ctx, '#fff6d8', p.x, y, 38 + Math.sin(now * 6) * 8, 0.32 + Math.sin(now * 6) * 0.08);
    }
    if (it.rarity >= 3) {
      for (let i = 0; i < 4; i++) {
        const a = now * 1.8 + i * 1.57;
        drawGlow(ctx, '#ffffff', p.x + Math.cos(a) * 20, y - 4 + Math.sin(a) * 9 - ((now * 22 + i * 9) % 26), 4, 0.8);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.translate(p.x, y);
    ctx.scale(pulse, pulse);
    ctx.drawImage(spr.canvas, -spr.size / 2, -spr.size / 2, spr.size, spr.size);
  } else {
    const s = pickupSprites[p.kind];
    const pulse = 1 + Math.sin(now * 6) * 0.08;
    const col = p.kind === 'heart' ? '#ff5a7a' : p.kind === 'magnet' ? '#ff8ad8' : p.kind === 'bomb' ? '#ffa24a' : '#ffd54a';
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, col, p.x, y, s.size * (p.kind === 'chest' ? 1.6 : 1.1), 0.5);
    if (p.kind === 'chest') {
      drawGlow(ctx, '#fff3a0', p.x, y - 10, 36 + Math.sin(now * 4) * 6, 0.35);
      for (let i = 0; i < 4; i++) {
        const a = now * 1.5 + i * 1.57;
        drawGlow(ctx, '#fff3a0', p.x + Math.cos(a) * 20, y - 6 + Math.sin(a) * 10 - ((now * 20 + i * 8) % 22), 4, 0.8);
      }
    }
    if (p.kind === 'bomb') drawGlow(ctx, '#ffe14a', p.x + 10 * pulse, y - 10, 5 + Math.random() * 3, 0.9);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.translate(p.x, y);
    ctx.scale(pulse, pulse);
    ctx.drawImage(s.canvas, -s.size / 2, -s.size / 2, s.size, s.size);
  }
  ctx.restore();
}

function drawEProj(ctx: Ctx, p: EProj, now: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const pulse = 1 + Math.sin(now * 20 + p.x) * 0.15;
  drawGlow(ctx, p.color, p.x, p.y, p.r * 3.2 * pulse, 0.85);
  drawGlow(ctx, '#ffffff', p.x, p.y, p.r * 1.3, 0.95);
  const a = Math.atan2(p.vy, p.vx);
  for (let i = 1; i <= 3; i++) drawGlow(ctx, p.color, p.x - Math.cos(a) * i * 6, p.y - Math.sin(a) * i * 6, p.r * (2.2 - i * 0.4), 0.4);
  ctx.restore();
}

function drawHazard(ctx: Ctx, h: Hazard, now: number) {
  const k = clamp01(h.t / h.delay);
  ctx.save();
  ctx.globalAlpha = 0.18 + k * 0.3;
  ctx.fillStyle = h.color;
  ctx.beginPath(); ctx.arc(h.x, h.y, h.r * k, 0, TAU); ctx.fill();
  ctx.globalAlpha = 0.5 + 0.4 * Math.sin(now * 20);
  ctx.strokeStyle = h.color;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -now * 40;
  ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, TAU); ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ projectiles
// v2 skill-sheet clips used as projectile art (play once, hold last frame)
const PROJ_FX: Record<string, [string, number, number]> = {
  // style: [clip, frames, height in px at size 1]
  arrow: ['r3', 5, 22], dagger: ['r5', 5, 18], fireball: ['r15', 5, 30], shuriken: ['r4', 6, 24],
};

function drawProj(ctx: Ctx, p: Proj, now: number) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const s = p.size;
  // motion trail — smooths fast projectiles into streaks
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > 140) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 1; i <= 3; i++) {
      drawGlow(ctx, p.c2, -p.vx * 0.009 * i, -p.vy * 0.009 * i, (11 - i * 2.4) * s, 0.16 / i);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  const fx = PROJ_FX[p.style];
  if (fx) {
    const [clip, n, h0] = fx;
    const age = p.maxLife - p.life;
    const frame = Math.min(n - 1, Math.floor(age / 0.055));
    const img = art('fx_' + clip + '_' + frame);
    if (img) {
      ctx.rotate(p.rot);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, p.c2, 0, 0, 16 * s, 0.5);
      ctx.globalCompositeOperation = 'source-over';
      const h = h0 * s, w = (img.width / img.height) * h;
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
      ctx.restore();
      return;
    }
  }
  switch (p.style) {
    case 'fireball': {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, p.c2, 0, 0, 34 * s, 0.85);
      drawGlow(ctx, p.c1, 0, 0, 20 * s, 0.95);
      drawGlow(ctx, '#ffffff', 0, 0, 9 * s, 1);
      break;
    }
    case 'dagger': {
      ctx.rotate(p.rot);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, p.c2, 0, 0, 16 * s, 0.5);
      ctx.globalCompositeOperation = 'source-over';
      ctx.scale(s, s);
      ctx.beginPath();
      ctx.moveTo(14, 0); ctx.lineTo(2, -3.6); ctx.lineTo(-8, -2); ctx.lineTo(-8, 2); ctx.lineTo(2, 3.6);
      ctx.closePath();
      ctx.fillStyle = '#e8eefc'; ctx.fill();
      ctx.strokeStyle = '#1a1626'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = p.c2;
      ctx.fillRect(-11, -3, 3, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-2, -0.8, 12, 1.4);
      break;
    }
    case 'shuriken': {
      ctx.rotate(p.rot + now * 18);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, p.c2, 0, 0, 22 * s, 0.7);
      ctx.globalCompositeOperation = 'source-over';
      ctx.scale(s, s);
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 ? 4 : 13;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fillStyle = '#d8d8f0'; ctx.fill();
      ctx.strokeStyle = '#1a1626'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.fillStyle = p.c2; ctx.fill();
      break;
    }
    case 'arrow': {
      ctx.rotate(p.rot);
      ctx.globalCompositeOperation = 'lighter';
      const len = 34 * s;
      const gr = ctx.createLinearGradient(-len, 0, 0, 0);
      gr.addColorStop(0, rgba(p.c2, 0));
      gr.addColorStop(1, rgba(p.c2, 0.7));
      ctx.fillStyle = gr;
      ctx.fillRect(-len, -1.6, len, 3.2);
      drawGlow(ctx, p.c2, 6, 0, 16 * s, 0.7);
      ctx.globalCompositeOperation = 'source-over';
      ctx.scale(s, s);
      ctx.strokeStyle = '#1a1626'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(8, 0); ctx.stroke();
      ctx.strokeStyle = '#e7d5aa'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(8, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(6, -4); ctx.lineTo(6, 4); ctx.closePath();
      ctx.fillStyle = '#f4f8ff'; ctx.fill(); ctx.strokeStyle = '#1a1626'; ctx.lineWidth = 1.1; ctx.stroke();
      ctx.fillStyle = p.c2;
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-18, -4); ctx.lineTo(-10, -1.5); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-18, 4); ctx.lineTo(-10, 1.5); ctx.closePath(); ctx.fill();
      break;
    }
    case 'hawk': {
      const flap = Math.sin(now * 28 + p.id);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, p.c2, 0, 0, 38, 0.6);
      ctx.globalCompositeOperation = 'source-over';
      ctx.rotate(p.rot);
      ctx.scale(1.25, 1.25);
      for (const sd of [-1, 1]) {
        ctx.save();
        ctx.scale(1, sd);
        ctx.rotate(-0.3 - flap * 0.7);
        ctx.beginPath();
        ctx.moveTo(2, 0); ctx.quadraticCurveTo(-2, -14, -14, -17); ctx.quadraticCurveTo(-8, -9, -12, -4); ctx.quadraticCurveTo(-6, -4, -7, 1); ctx.closePath();
        ctx.fillStyle = p.c1; ctx.fill();
        ctx.strokeStyle = p.c2; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.restore();
      }
      ctx.beginPath(); ctx.ellipse(-1, 0, 9, 4.4, 0, 0, TAU);
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = p.c2; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.beginPath(); ctx.arc(8, 0, 3.6, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(11, -1); ctx.lineTo(16, 0.8); ctx.lineTo(11, 2); ctx.closePath(); ctx.fillStyle = '#ffc040'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(-17, -3); ctx.lineTo(-17, 3); ctx.closePath(); ctx.fillStyle = p.c2; ctx.fill();
      ctx.fillStyle = '#301000'; ctx.beginPath(); ctx.arc(9, -0.6, 0.9, 0, TAU); ctx.fill();
      break;
    }
    case 'hammer': {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, p.c2, 0, 0, 52 * s, 0.7);
      drawGlow(ctx, p.c1, 0, 0, 26 * s, 0.6);
      ctx.globalCompositeOperation = 'source-over';
      ctx.rotate(p.rot);
      ctx.scale(s, s);
      ctx.fillStyle = '#6a4220';
      ctx.fillRect(-2.6, -4, 5.2, 26);
      ctx.strokeStyle = '#1a1626'; ctx.lineWidth = 1.5; ctx.strokeRect(-2.6, -4, 5.2, 26);
      ctx.beginPath();
      ctx.rect(-15, -17, 30, 15);
      const gr = ctx.createLinearGradient(0, -17, 0, -2);
      gr.addColorStop(0, '#fff6c0'); gr.addColorStop(1, '#d8941a');
      ctx.fillStyle = gr; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillRect(-12, -15, 24, 2.4);
      break;
    }
    case 'cross': {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, p.c2, 0, 0, 80 * s, 0.7);
      drawGlow(ctx, '#ffffff', 0, 0, 36 * s, 0.5);
      ctx.globalCompositeOperation = 'source-over';
      ctx.rotate(p.rot);
      ctx.scale(s, s);
      const gr = ctx.createLinearGradient(0, -34, 0, 34);
      gr.addColorStop(0, '#fffbe0'); gr.addColorStop(1, '#e0a010');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(-7, -34); ctx.lineTo(7, -34); ctx.lineTo(7, -9); ctx.lineTo(24, -9); ctx.lineTo(24, 7); ctx.lineTo(7, 7); ctx.lineTo(7, 34); ctx.lineTo(-7, 34); ctx.lineTo(-7, 7); ctx.lineTo(-24, 7); ctx.lineTo(-24, -9); ctx.lineTo(-7, -9);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#6a4306'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fillRect(-3, -30, 3, 56);
      break;
    }
    case 'missile': {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, p.c2, 0, 0, 28 * s, 0.85);
      drawGlow(ctx, p.c1, 0, 0, 15 * s, 0.95);
      drawGlow(ctx, '#ffffff', 0, 0, 7 * s, 1);
      ctx.rotate(p.rot + now * 6);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.8;
      ctx.fillRect(-9 * s, -0.9, 18 * s, 1.8);
      ctx.fillRect(-0.9, -9 * s, 1.8, 18 * s);
      break;
    }
    case 'chakram': {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, p.c2, 0, 0, 46 * s, 0.6);
      ctx.globalCompositeOperation = 'source-over';
      ctx.rotate(p.rot);
      ctx.scale(s, s);
      const nb = 8;
      ctx.beginPath();
      for (let i = 0; i < nb; i++) {
        const a0 = (i / nb) * TAU, a1 = ((i + 0.5) / nb) * TAU;
        ctx.lineTo(Math.cos(a0) * 17, Math.sin(a0) * 17);
        ctx.lineTo(Math.cos(a0 + 0.12) * 17, Math.sin(a0 + 0.12) * 17);
        ctx.lineTo(Math.cos(a1) * 12, Math.sin(a1) * 12);
      }
      ctx.closePath();
      ctx.arc(0, 0, 7, 0, TAU, true);
      ctx.fillStyle = '#e8fff4'; ctx.fill('evenodd');
      ctx.strokeStyle = '#0e2a24'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.strokeStyle = p.c2; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.stroke();
      break;
    }
    case 'wave': {
      ctx.rotate(p.rot);
      ctx.globalCompositeOperation = 'lighter';
      const R = 30 * s;
      ctx.translate(-R * 0.5, 0);
      drawGlow(ctx, p.c2, R * 0.9, 0, R * 1.5, 0.45);
      ctx.fillStyle = p.c2; ctx.globalAlpha = 0.8;
      crescent(ctx, R * 1.06, -1.15, 1.15, R * 0.55);
      ctx.fill();
      ctx.fillStyle = p.c1; ctx.globalAlpha = 0.95;
      crescent(ctx, R, -1.1, 1.1, R * 0.3);
      ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 1;
      crescent(ctx, R * 0.98, -1.0, 1.0, R * 0.1);
      ctx.fill();
      break;
    }
    case 'wolf': {
      ctx.rotate(p.rot);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, p.c2, 0, 0, 24 * s, 0.85);
      ctx.globalCompositeOperation = 'source-over';
      ctx.scale(s, s);
      // three glowing claw streaks
      ctx.fillStyle = p.c1;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(13, k * 6 - 1.7);
        ctx.quadraticCurveTo(2, k * 6 - 3.8, -11, k * 6 - 1);
        ctx.quadraticCurveTo(2, k * 6 + 0.7, 13, k * 6 + 1.7);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let k = -1; k <= 1; k++) {
        ctx.fillRect(-6, k * 6 - 0.7, 13, 1.4);
      }
      break;
    }
    case 'phoenix': {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, p.c2, 0, 0, 32 * s, 0.9);
      drawGlow(ctx, '#fff2c0', 0, 0, 14 * s, 1);
      ctx.globalCompositeOperation = 'source-over';
      ctx.rotate(p.rot);
      ctx.scale(s, s);
      ctx.fillStyle = p.c1;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, 1);
        ctx.quadraticCurveTo(side * 13, -9, side * 21, -3);
        ctx.quadraticCurveTo(side * 11, -1, 0, 3.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#fff6d8';
      ctx.beginPath();
      ctx.ellipse(1, 0, 7, 3.2, 0, 0, TAU);
      ctx.fill();
      break;
    }
    case 'bolt': {
      ctx.rotate(p.rot);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, p.c2, 0, 0, 22 * s, 0.9);
      ctx.globalCompositeOperation = 'source-over';
      ctx.scale(s, s);
      const gb = ctx.createLinearGradient(-14, 0, 14, 0);
      gb.addColorStop(0, p.c2);
      gb.addColorStop(0.55, p.c1);
      gb.addColorStop(1, '#ffffff');
      ctx.fillStyle = gb;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 4.4, 0, 0, TAU);
      ctx.fill();
      break;
    }
    default: {
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, p.c2, 0, 0, 18 * s, 0.8);
      drawGlow(ctx, p.c1, 0, 0, 10 * s, 0.9);
    }
  }
  ctx.restore();
}

function drawOrb(ctx: Ctx, o: Orb, now: number) {
  ctx.save();
  ctx.translate(o.x, o.y);
  const s = Math.max(0.05, o.s);
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, o.color2, 0, 0, 38 * s, 0.7);
  ctx.globalCompositeOperation = 'source-over';
  ctx.scale(s, s);
  ctx.rotate(o.ang + Math.PI / 2);
  if (o.wid === 'halo') {
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, o.color, 0, 0, 40, 0.5);
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = '#4a2c00'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, TAU); ctx.stroke();
    ctx.strokeStyle = o.color2; ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, TAU); ctx.stroke();
    ctx.strokeStyle = o.color; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const a = now * 3 + i * 2.094;
      drawGlow(ctx, '#ffffff', Math.cos(a) * 17, Math.sin(a) * 17, 6, 0.9);
    }
  } else if (o.wid === 'shield') {
    ctx.beginPath();
    ctx.moveTo(-13, -15); ctx.lineTo(13, -15); ctx.lineTo(13, 0);
    ctx.quadraticCurveTo(13, 12, 0, 18);
    ctx.quadraticCurveTo(-13, 12, -13, 0);
    ctx.closePath();
    const gr = ctx.createLinearGradient(-13, -15, 13, 18);
    gr.addColorStop(0, '#eaf6ff'); gr.addColorStop(1, o.color2);
    ctx.fillStyle = gr; ctx.fill();
    ctx.strokeStyle = '#14203e'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-10, -12); ctx.lineTo(10, -12); ctx.lineTo(10, 0); ctx.quadraticCurveTo(10, 9, 0, 14); ctx.stroke();
    ctx.fillStyle = '#ffd54a';
    ctx.fillRect(-2, -10, 4, 20); ctx.fillRect(-8, -3, 16, 4);
  } else {
    // spell tome
    ctx.fillStyle = '#4a2a8a';
    ctx.fillRect(-12, -15, 24, 30);
    ctx.strokeStyle = '#1a0e3a'; ctx.lineWidth = 2; ctx.strokeRect(-12, -15, 24, 30);
    ctx.fillStyle = '#f4ecd8';
    ctx.fillRect(-9, -12, 19, 24);
    ctx.fillStyle = '#b9a98a';
    ctx.fillRect(-9, -12, 3, 24);
    ctx.strokeStyle = o.color2; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(2, 0, 5, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(2, -7); ctx.lineTo(2, 7); ctx.moveTo(-4, 0); ctx.lineTo(8, 0); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, o.color, 2, 0, 12 + Math.sin(now * 6) * 2, 0.7);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ zones
function drawZone(ctx: Ctx, z: Zone, now: number) {
  const fadeIn = clamp01(z.t / 0.25);
  const fadeOut = clamp01(z.life / 0.5);
  const a = fadeIn * fadeOut;
  ctx.save();
  switch (z.kind) {
    case 'poison': {
      ctx.globalAlpha = 0.42 * a;
      ctx.fillStyle = z.c2;
      ctx.beginPath();
      for (let i = 0; i <= 28; i++) {
        const an = (i / 28) * TAU;
        const rr2 = z.r * (0.92 + 0.07 * Math.sin(an * 5 + now * 3 + z.seed));
        ctx.lineTo(z.x + Math.cos(an) * rr2, z.y + Math.sin(an) * rr2);
      }
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.3 * a;
      ctx.fillStyle = z.c1;
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r * 0.6, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.8 * a;
      ctx.strokeStyle = z.c1; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, z.c1, z.x, z.y, z.r * 1.2, 0.25 * a);
      break;
    }
    case 'smoke': {
      ctx.globalAlpha = 0.32 * a;
      ctx.fillStyle = z.c2;
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.5 * a;
      ctx.strokeStyle = z.c1; ctx.lineWidth = 2;
      ctx.setLineDash([12, 10]); ctx.lineDashOffset = -now * 18;
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.stroke();
      break;
    }
    case 'rain': {
      ctx.globalAlpha = 0.18 * a;
      ctx.fillStyle = z.c2;
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.7 * a;
      ctx.strokeStyle = z.c1; ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]); ctx.lineDashOffset = now * 20;
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      const n = Math.max(8, Math.floor(z.r / 5));
      for (let k = 0; k < n; k++) {
        const ph = (now * 2.6 + hash2(k, 5, Math.floor(z.seed)) * 3) % 1;
        const idx = Math.floor(now * 2.6 + hash2(k, 5, Math.floor(z.seed)) * 3);
        const ang = hash2(k, idx, 21) * TAU, d = Math.sqrt(hash2(k, idx, 22)) * z.r;
        const x = z.x + Math.cos(ang) * d, y = z.y + Math.sin(ang) * d;
        const hgt = (1 - ph) * 170;
        ctx.globalAlpha = a;
        ctx.strokeStyle = z.c1; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x - hgt * 0.12 - 2, y - hgt - 24); ctx.lineTo(x - hgt * 0.12, y - hgt); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.moveTo(x - hgt * 0.12 + 1, y - hgt + 5); ctx.lineTo(x - hgt * 0.12 - 3, y - hgt - 2); ctx.lineTo(x - hgt * 0.12 + 3, y - hgt - 2); ctx.closePath(); ctx.fill();
        if (ph > 0.9) {
          ctx.globalCompositeOperation = 'lighter';
          drawGlow(ctx, z.c1, x, y, 10, 0.8);
          ctx.globalCompositeOperation = 'source-over';
        }
      }
      break;
    }
    case 'sanct': {
      ctx.globalAlpha = 0.2 * a;
      ctx.fillStyle = z.c2;
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, z.c1, z.x, z.y, z.r * 1.15, 0.28 * a);
      ctx.globalAlpha = 0.9 * a;
      ctx.strokeStyle = z.c1; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r * 0.82, 0, TAU); ctx.stroke();
      // rotating hexagram
      ctx.save();
      ctx.translate(z.x, z.y);
      ctx.rotate(now * 0.5);
      for (let t = 0; t < 2; t++) {
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const an = (i / 3) * TAU + t * Math.PI / 3 * 1 + (t ? Math.PI / 3 : 0);
          ctx.lineTo(Math.cos(an) * z.r * 0.78, Math.sin(an) * z.r * 0.78);
        }
        ctx.closePath(); ctx.stroke();
      }
      ctx.restore();
      ctx.save();
      ctx.translate(z.x, z.y);
      ctx.rotate(-now * 0.8);
      for (let i = 0; i < 12; i++) {
        const an = (i / 12) * TAU;
        drawGlow(ctx, '#ffffff', Math.cos(an) * z.r * 0.91, Math.sin(an) * z.r * 0.91, 4, 0.8 * a);
      }
      ctx.restore();
      break;
    }
    case 'void': {
      const k = fadeIn * clamp01(z.life / 0.4);
      const R = z.r;
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, z.c2, z.x, z.y, R * 2.1, 0.45 * k);
      ctx.globalCompositeOperation = 'source-over';
      const gr = ctx.createRadialGradient(z.x, z.y, 0, z.x, z.y, R * 0.8);
      gr.addColorStop(0, `rgba(2,0,8,${0.98 * k})`);
      gr.addColorStop(0.7, `rgba(20,4,48,${0.85 * k})`);
      gr.addColorStop(1, 'rgba(40,10,90,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.ellipse(z.x, z.y, R * 0.8, R * 0.62, 0, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let arm = 0; arm < 4; arm++) {
        ctx.strokeStyle = arm % 2 ? z.c1 : z.c2;
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.8 * k;
        ctx.beginPath();
        for (let i = 0; i <= 26; i++) {
          const u = i / 26;
          const ang = now * 3.2 + arm * (TAU / 4) + u * 5.2;
          const rad = R * (1.15 - u * 1.05);
          const px = z.x + Math.cos(ang) * rad, py = z.y + Math.sin(ang) * rad * 0.78;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 0.9 * k;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(z.x, z.y, R * 0.34, R * 0.26, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = z.c1; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(z.x, z.y, R * 1.0, R * 0.78, 0, 0, TAU); ctx.stroke();
      break;
    }
    case 'roots': {
      ctx.globalAlpha = 0.3 * a;
      ctx.fillStyle = z.c2;
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.8 * a;
      ctx.strokeStyle = z.c1; ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]); ctx.lineDashOffset = now * 14;
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineCap = 'round';
      const nv = 11;
      for (let v = 0; v < nv; v++) {
        const ang = hash2(v, Math.floor(z.seed), 41) * TAU;
        const rad = Math.sqrt(hash2(v, Math.floor(z.seed), 42)) * z.r * 0.92;
        const bx = z.x + Math.cos(ang) * rad, by = z.y + Math.sin(ang) * rad * 0.8;
        const grow = easeOut((z.t - v * 0.04) / 0.45);
        const h = (34 + hash2(v, 1, 43) * 34) * grow * clamp01(z.life / 0.5);
        const sway = Math.sin(now * 3 + v) * 7;
        ctx.globalAlpha = a;
        for (const [w2, col] of [[6.5, '#0f2a12'], [3.6, '#3fa03a']] as [number, string][]) {
          ctx.strokeStyle = col; ctx.lineWidth = w2;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.quadraticCurveTo(bx + sway * 0.5 + 8, by - h * 0.55, bx + sway, by - h);
          ctx.stroke();
        }
        ctx.fillStyle = '#d8ffb0';
        const tx = bx + sway, ty = by - h;
        ctx.beginPath(); ctx.moveTo(tx - 3, ty + 3); ctx.lineTo(tx, ty - 8); ctx.lineTo(tx + 3, ty + 3); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#0f2a12'; ctx.lineWidth = 1; ctx.stroke();
      }
      break;
    }
    case 'banner': {
      ctx.globalAlpha = 0.14 * a;
      ctx.fillStyle = z.c2;
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.7 * a;
      ctx.strokeStyle = z.c1; ctx.lineWidth = 2.4;
      ctx.setLineDash([12, 9]); ctx.lineDashOffset = -now * 16;
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, z.c2, z.x, z.y - 30, z.r * 0.8, 0.22 * a);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = a;
      const rise = easeOut(z.t / 0.35);
      const top = z.y - 78 * rise;
      ctx.fillStyle = '#5a5a66';
      ell(ctx, z.x, z.y + 1, 13, 5); ctx.fill();
      ctx.strokeStyle = '#1a1626'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(z.x, z.y); ctx.lineTo(z.x, top); ctx.stroke();
      ctx.strokeStyle = '#b08a4a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(z.x, z.y); ctx.lineTo(z.x, top); ctx.stroke();
      ctx.fillStyle = '#ffd54a';
      ctx.beginPath(); ctx.arc(z.x, top - 2, 4, 0, TAU); ctx.fill();
      ctx.beginPath();
      const cw = 36, ch = 34;
      ctx.moveTo(z.x, top + 2);
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        ctx.lineTo(z.x + u * cw, top + 2 + Math.sin(now * 5 - u * 4) * 4 * u);
      }
      for (let i = 8; i >= 0; i--) {
        const u = i / 8;
        ctx.lineTo(z.x + u * cw * (u > 0.85 ? 0.85 : 1), top + 2 + ch * (1 - u * 0.2) + Math.sin(now * 5 - u * 4) * 4 * u);
      }
      ctx.closePath();
      const cg = ctx.createLinearGradient(z.x, top, z.x + cw, top + ch);
      cg.addColorStop(0, '#ff5a5a'); cg.addColorStop(1, '#8a0e1e');
      ctx.fillStyle = cg; ctx.fill();
      ctx.strokeStyle = '#2a0610'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.fillStyle = '#ffd54a';
      ctx.beginPath(); ctx.moveTo(z.x + 14, top + 12); ctx.lineTo(z.x + 18, top + 20); ctx.lineTo(z.x + 26, top + 21); ctx.lineTo(z.x + 20, top + 26); ctx.lineTo(z.x + 22, top + 33); ctx.lineTo(z.x + 14, top + 28); ctx.lineTo(z.x + 8, top + 33); ctx.lineTo(z.x + 10, top + 26); ctx.lineTo(z.x + 4, top + 21); ctx.lineTo(z.x + 11, top + 20); ctx.closePath();
      ctx.globalAlpha = 0.9 * a;
      ctx.fill();
      break;
    }
    case 'trap': {
      const armed = z.t > z.armed;
      ctx.globalAlpha = armed ? 0.2 + 0.1 * Math.sin(now * 5) : 0.1;
      ctx.strokeStyle = z.c1; ctx.lineWidth = 2;
      ctx.setLineDash([6, 8]);
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      // trap body
      ctx.fillStyle = '#2a2530';
      ell(ctx, z.x, z.y + 2, 15, 7); ctx.fill();
      ctx.strokeStyle = '#8a8a96'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(z.x, z.y, 14, 7, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#c8c8d4';
      for (let i = 0; i < 7; i++) {
        const an = (i / 7) * TAU;
        const tx = z.x + Math.cos(an) * 14, ty = z.y + Math.sin(an) * 7;
        ctx.beginPath(); ctx.moveTo(tx - 2, ty); ctx.lineTo(tx, ty - 6); ctx.lineTo(tx + 2, ty); ctx.closePath(); ctx.fill();
      }
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, armed ? '#ff5a3a' : '#ffd88a', z.x, z.y - 2, 8, armed ? 0.6 + 0.4 * Math.sin(now * 10) : 0.3);
      break;
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------ particles
function drawParticles(ctx: Ctx, g: Game) {
  ctx.save();
  for (let pass = 0; pass < 2; pass++) {
    const additive = pass === 1;
    ctx.globalCompositeOperation = additive ? 'lighter' : 'source-over';
    for (const q of g.parts) {
      if (q.add !== additive) continue;
      const k = q.life / q.max;
      const s = q.s1 + (q.s0 - q.s1) * k;
      if (s <= 0.1) continue;
      const a = q.a * Math.pow(k, 0.7);
      switch (q.shape) {
        case 0:
        case 3:
          ctx.globalAlpha = a;
          ctx.drawImage(glowSprite(q.color), q.x - s, q.y - s, s * 2, s * 2);
          break;
        case 1:
          ctx.globalAlpha = a;
          ctx.strokeStyle = q.color;
          ctx.lineWidth = Math.max(1, s * 0.5);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(q.x, q.y);
          ctx.lineTo(q.x - q.vx * 0.05, q.y - q.vy * 0.05);
          ctx.stroke();
          break;
        case 2:
          ctx.globalAlpha = a;
          ctx.strokeStyle = q.color;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(q.x, q.y, s, 0, TAU); ctx.stroke();
          break;
        case 4:
          ctx.globalAlpha = a;
          ctx.save();
          ctx.translate(q.x, q.y);
          ctx.rotate(q.rot);
          ctx.fillStyle = q.color;
          ctx.beginPath(); ctx.moveTo(0, -s * 1.4); ctx.lineTo(s * 0.6, 0); ctx.lineTo(0, s * 1.4); ctx.lineTo(-s * 0.6, 0); ctx.closePath(); ctx.fill();
          ctx.restore();
          break;
        default:
          ctx.globalAlpha = a;
          ctx.fillStyle = q.color;
          ctx.fillRect(q.x - s / 2, q.y - s / 2, s, s);
      }
    }
  }
  ctx.restore();
}

// ------------------------------------------------------------------ fx
function crescent(ctx: Ctx, R: number, a0: number, a1: number, thick: number) {
  const N = 18;
  const ox: number[] = [], oy: number[] = [], ix: number[] = [], iy: number[] = [];
  for (let k = 0; k <= N; k++) {
    const u = k / N;
    const a = a0 + (a1 - a0) * u;
    const w = thick * Math.pow(Math.sin(Math.PI * u), 0.75);
    ox.push(Math.cos(a) * R); oy.push(Math.sin(a) * R);
    ix.push(Math.cos(a) * (R - w)); iy.push(Math.sin(a) * (R - w));
  }
  ctx.beginPath();
  for (let k = 0; k <= N; k++) ctx.lineTo(ox[k], oy[k]);
  for (let k = N; k >= 0; k--) ctx.lineTo(ix[k], iy[k]);
  ctx.closePath();
}

function jagged(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, seed: number, segs: number, amp: number, first = true) {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  if (first) ctx.moveTo(x0, y0);
  for (let i = 1; i < segs; i++) {
    const u = i / segs;
    const o = (hash2(i, Math.floor(seed * 1000), 31) - 0.5) * 2 * amp;
    ctx.lineTo(x0 + dx * u + nx * o, y0 + dy * u + ny * o);
  }
  ctx.lineTo(x1, y1);
}

function drawFx(ctx: Ctx, f: Fx, g: Game, now: number) {
  const p = clamp01(f.t / f.dur);
  ctx.save();
  switch (f.kind) {
    case 'anim': {
      // sprite-sheet animation from the v2 skill pack
      const clip = f.d.clip as string;
      const cnt = (f.d.frames as number) || 1;
      const start = (f.d.start as number) || 0;
      const fi = Math.min(cnt - 1, Math.floor(p * cnt));
      const img = art('fx_' + clip + '_' + (start + fi));
      if (img) {
        ctx.translate(f.x, f.y);
        if (f.ang) ctx.rotate(f.ang);
        const scale = (f.size || 64) / 64;
        const w = img.width * scale, h = img.height * scale;
        ctx.globalAlpha = clamp01(Math.min(p * 6, (1 - p) * 2.4)) * ((f.d.alpha as number) || 1);
        if (f.d.add) ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
      }
      break;
    }
    case 'ringimg': {
      // a single ring frame that expands and fades
      const img = art('fx_' + (f.d.clip as string) + '_' + ((f.d.frame as number) || 0));
      if (img) {
        ctx.translate(f.x, f.y);
        const e = 0.5 + 0.8 * easeOut(p);
        const scale = ((f.size || 64) / 64) * e;
        const w = img.width * scale, h = img.height * scale;
        ctx.globalAlpha = (1 - p) * 0.95;
        if (f.d.add) ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
      }
      break;
    }
    case 'slash': {
      ctx.translate(f.x, f.y);
      const lvl = (f.d.lvl as number) || 1;
      const span = 2.7 + (lvl >= 8 ? 0.5 : 0);
      const dir = f.d.flip ? -1 : 1;
      const head = easeOut(f.t / 0.15);
      const late = f.t > 0.15 ? (f.t - 0.15) / 0.15 : 0;
      const u0 = Math.min(head, Math.max(0, head - 0.8) + late * 0.85);
      const fade = 1 - clamp01((f.t - 0.1) / 0.2);
      const aOf = (u: number) => f.ang + dir * (u - 0.5) * span;
      const a0 = aOf(u0), a1 = aOf(head);
      const R = f.size, th = R * (0.36 + (lvl >= 8 ? 0.08 : 0));
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.75 * fade;
      ctx.fillStyle = f.c2;
      crescent(ctx, R * 1.04, a0, a1, th * 1.15);
      ctx.fill();
      ctx.globalAlpha = 0.95 * fade;
      ctx.fillStyle = f.c1;
      crescent(ctx, R * 0.98, a0, a1, th * 0.55);
      ctx.fill();
      ctx.globalAlpha = fade;
      ctx.fillStyle = '#ffffff';
      crescent(ctx, R * 0.97, a0, a1, th * 0.2);
      ctx.fill();
      if (f.t < 0.2) drawGlow(ctx, f.c1, Math.cos(a1) * R, Math.sin(a1) * R, 26, fade);
      // speed lines
      ctx.strokeStyle = f.c1;
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.5 * fade;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.arc(0, 0, R * (0.6 + i * 0.1), a0, a1); ctx.stroke();
      }
      break;
    }
    case 'slam': {
      ctx.translate(f.x, f.y);
      const R = f.size;
      const e = easeOut(p * 1.5);
      ctx.globalAlpha = (1 - p) * 0.35;
      ctx.fillStyle = '#1a0e08';
      ctx.beginPath(); ctx.arc(0, 0, R * e * 0.95, 0, TAU); ctx.fill();
      // cracks
      ctx.strokeStyle = '#2a170c'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.globalAlpha = Math.min(1, (1 - p) * 1.6);
      const seed = Math.floor((f.d.seed as number) || 0);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU + hash2(i, seed, 3) * 0.4;
        const L = R * e * (0.7 + hash2(i, seed, 4) * 0.4);
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
        let x = Math.cos(a) * 12, y = Math.sin(a) * 12;
        for (let s = 1; s <= 4; s++) {
          const aa = a + (hash2(i, s, seed) - 0.5) * 0.6;
          x += Math.cos(aa) * L / 4; y += Math.sin(aa) * L / 4;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = f.c1; ctx.lineWidth = 14 * (1 - p) + 2; ctx.globalAlpha = (1 - p) * 0.9;
      ctx.beginPath(); ctx.arc(0, 0, R * e, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 4 * (1 - p);
      ctx.beginPath(); ctx.arc(0, 0, R * e * 0.97, 0, TAU); ctx.stroke();
      drawGlow(ctx, f.c2, 0, 0, R * e * 1.1, (1 - p) * 0.5);
      break;
    }
    case 'whirl':
    case 'bladestorm': {
      ctx.translate(f.x, f.y);
      const ult = f.kind === 'bladestorm';
      const R = f.size;
      const inn = clamp01(f.t / 0.2), out = clamp01((f.dur - f.t) / 0.25);
      const k = Math.min(inn, out);
      const n = ult ? 8 : (f.d.blades as number) || 3;
      const spin = f.t * (ult ? 15 : 12);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, f.c2, 0, 0, R * 1.25, 0.35 * k);
      ctx.strokeStyle = f.c1; ctx.lineWidth = 2; ctx.globalAlpha = 0.5 * k;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.98, 0, TAU); ctx.stroke();
      for (let layer = 0; layer < (ult ? 2 : 1); layer++) {
        const nn = layer ? Math.max(3, n - 3) : n;
        const rad = R * (layer ? 0.62 : 0.88) * (0.5 + 0.5 * k);
        const sgn = layer ? -1 : 1;
        for (let i = 0; i < nn; i++) {
          const a = sgn * spin * (layer ? 1.2 : 1) + (i / nn) * TAU;
          ctx.globalAlpha = 0.8 * k;
          ctx.fillStyle = f.c2;
          crescent(ctx, rad * 1.04, a - sgn * 1.15, a, R * 0.2);
          if (sgn < 0) { ctx.save(); ctx.scale(1, 1); }
          ctx.fill();
          if (sgn < 0) ctx.restore();
          ctx.globalAlpha = 0.95 * k;
          ctx.fillStyle = f.c1;
          crescent(ctx, rad, a - sgn * 1.0, a, R * 0.09);
          ctx.fill();
          drawGlow(ctx, '#ffffff', Math.cos(a) * rad, Math.sin(a) * rad, 12, 0.8 * k);
        }
      }
      break;
    }
    case 'boom': {
      ctx.translate(f.x, f.y);
      const R = f.size;
      const e = easeOut(p);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, f.c2, 0, 0, R * (0.8 + e * 1.3), (1 - p) * 0.9);
      drawGlow(ctx, f.c1, 0, 0, R * (0.5 + e * 0.9), (1 - p) * 0.95);
      if (p < 0.35) drawGlow(ctx, '#ffffff', 0, 0, R * (0.6 + p * 1.2), (1 - p / 0.35) * 0.95);
      ctx.strokeStyle = f.c1; ctx.lineWidth = 5 * (1 - p) + 1; ctx.globalAlpha = (1 - p);
      ctx.beginPath(); ctx.arc(0, 0, R * easeOut(p * 1.3), 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2 * (1 - p);
      ctx.beginPath(); ctx.arc(0, 0, R * easeOut(p * 1.3) * 0.96, 0, TAU); ctx.stroke();
      break;
    }
    case 'bolt': {
      const pts = f.d.pts as { x: number; y: number }[];
      const seed = (f.d.seed as number) + Math.floor(f.t * 28) * 0.137;
      ctx.globalCompositeOperation = 'lighter';
      const fade = 1 - p * p;
      const passes: [string, number, number][] = [[f.c2, 9, 0.35], [f.c1, 4, 0.8], ['#ffffff', 1.6, 1]];
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const [c, w, al] of passes) {
        ctx.strokeStyle = c; ctx.lineWidth = w; ctx.globalAlpha = al * fade;
        ctx.beginPath();
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1];
          jagged(ctx, a.x, a.y, b.x, b.y, seed + i * 0.31, 7, 9, i === 0);
        }
        ctx.stroke();
      }
      for (let i = 1; i < pts.length; i++) drawGlow(ctx, f.c1, pts[i].x, pts[i].y, 26, 0.8 * fade);
      break;
    }
    case 'frost': {
      ctx.translate(f.x, f.y);
      const R = f.size;
      const e = easeOut(p * 2.2);
      const seed = Math.floor((f.d.seed as number) || 0);
      ctx.globalAlpha = (1 - p * p) * 0.4;
      ctx.fillStyle = f.c2;
      ctx.beginPath(); ctx.arc(0, 0, R * e, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, f.c1, 0, 0, R * e * 1.1, (1 - p) * 0.55);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4 * (1 - p) + 1; ctx.globalAlpha = 1 - p;
      ctx.beginPath(); ctx.arc(0, 0, R * e, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      // crystals along the rim
      const n = 18;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + hash2(i, seed, 8) * 0.2;
        const h = (10 + hash2(i, seed, 9) * 14) * (1 - p * 0.6) * clamp01(e * 1.5);
        const rx = Math.cos(a) * R * e, ry = Math.sin(a) * R * e;
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(a);
        ctx.globalAlpha = 1 - p * p;
        ctx.beginPath(); ctx.moveTo(h, 0); ctx.lineTo(0, -h * 0.28); ctx.lineTo(-h * 0.3, 0); ctx.lineTo(0, h * 0.28); ctx.closePath();
        ctx.fillStyle = '#e8fbff'; ctx.fill();
        ctx.strokeStyle = f.c2; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case 'meteor': {
      const hitAt = f.d.hitAt as number;
      const R = f.size;
      if (f.t < hitAt) {
        const u = f.t / hitAt;
        // telegraph
        ctx.globalAlpha = 0.25 + 0.2 * u;
        ctx.fillStyle = f.c2;
        ctx.beginPath(); ctx.arc(f.x, f.y, R * (0.4 + 0.6 * u), 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = f.c1; ctx.lineWidth = 3;
        ctx.setLineDash([10, 8]); ctx.lineDashOffset = -now * 50;
        ctx.beginPath(); ctx.arc(f.x, f.y, R, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        // falling rock
        const e = Math.pow(u, 1.7);
        const mx = f.x + 280 * (1 - e), my = f.y - 760 * (1 - e);
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 7; i >= 1; i--) {
          const ee = Math.max(0, e - i * 0.03);
          const tx = f.x + 280 * (1 - ee), ty = f.y - 760 * (1 - ee);
          drawGlow(ctx, i % 2 ? f.c2 : f.c1, tx, ty, 34 - i * 3, 0.5);
        }
        drawGlow(ctx, f.c2, mx, my, 70, 0.8);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(mx, my, 20, 0, TAU);
        const gr = ctx.createRadialGradient(mx - 6, my - 6, 2, mx, my, 22);
        gr.addColorStop(0, '#ffe9a0'); gr.addColorStop(0.4, '#c8501a'); gr.addColorStop(1, '#2a0e08');
        ctx.fillStyle = gr; ctx.fill();
        ctx.strokeStyle = '#ffb060'; ctx.lineWidth = 2; ctx.stroke();
      } else {
        // scorch
        ctx.globalAlpha = (1 - p) * 0.6;
        ctx.fillStyle = '#140804';
        ctx.beginPath(); ctx.arc(f.x, f.y, R * 0.7, 0, TAU); ctx.fill();
      }
      break;
    }
    case 'thunder': {
      const hitAt = f.d.hitAt as number;
      const R = f.size;
      if (f.t < hitAt) {
        const u = f.t / hitAt;
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(now * 40);
        ctx.strokeStyle = f.c1; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(f.x, f.y, R * (1.2 - 0.2 * u), 0, TAU); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, f.c2, f.x, f.y, R * 1.3, 0.5 * u);
      } else {
        const u = (f.t - hitAt) / (f.dur - hitAt);
        const seed = (f.d.seed as number) + Math.floor(f.t * 40) * 0.17;
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const passes: [string, number, number][] = [[f.c2, 16, 0.4], [f.c1, 7, 0.85], ['#ffffff', 2.6, 1]];
        for (const [c, w, al] of passes) {
          ctx.strokeStyle = c; ctx.lineWidth = w * (1 - u * 0.5); ctx.globalAlpha = al * (1 - u);
          ctx.beginPath();
          jagged(ctx, f.x + 20, f.y - 700, f.x, f.y, seed, 14, 26);
          ctx.stroke();
        }
        drawGlow(ctx, f.c1, f.x, f.y, R * 3, (1 - u) * 0.95);
        drawGlow(ctx, '#ffffff', f.x, f.y, R * 1.4, (1 - u));
        ctx.globalAlpha = (1 - u);
        ctx.strokeStyle = f.c1; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(f.x, f.y, R * (0.6 + u * 1.2), 0, TAU); ctx.stroke();
      }
      break;
    }
    case 'pillar': {
      const hitAt = f.d.hitAt as number;
      const R = f.size;
      if (f.t < hitAt) {
        const u = f.t / hitAt;
        ctx.translate(f.x, f.y);
        ctx.globalAlpha = 0.15 + 0.25 * u;
        ctx.fillStyle = f.c2;
        ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = f.c1; ctx.lineWidth = 2.5;
        ctx.setLineDash([9, 7]); ctx.lineDashOffset = -now * 40;
        ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        ctx.save();
        ctx.rotate(now * 2);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; ctx.lineTo(Math.cos(a) * R * 0.75, Math.sin(a) * R * 0.75); }
        ctx.closePath(); ctx.stroke();
        ctx.restore();
        drawGlow(ctx, f.c1, 0, 0, R * 1.2, 0.5 * u);
        // faint light from above
        const gr = ctx.createLinearGradient(0, -400, 0, 0);
        gr.addColorStop(0, rgba(f.c1, 0)); gr.addColorStop(1, rgba(f.c1, 0.28 * u));
        ctx.fillStyle = gr;
        ctx.fillRect(-R * 0.5 * u, -400, R * u, 400);
      } else {
        const u = (f.t - hitAt) / (f.dur - hitAt);
        const w = R * 1.0 * Math.pow(1 - u, 0.6);
        ctx.globalCompositeOperation = 'lighter';
        const gr = ctx.createLinearGradient(f.x - w, 0, f.x + w, 0);
        gr.addColorStop(0, rgba(f.c2, 0));
        gr.addColorStop(0.3, rgba(f.c1, 0.9));
        gr.addColorStop(0.5, 'rgba(255,255,255,1)');
        gr.addColorStop(0.7, rgba(f.c1, 0.9));
        gr.addColorStop(1, rgba(f.c2, 0));
        ctx.globalAlpha = 1 - u * u;
        ctx.fillStyle = gr;
        ctx.fillRect(f.x - w, f.y - 900, w * 2, 900);
        drawGlow(ctx, f.c1, f.x, f.y, R * (1.6 + u), (1 - u) * 0.95);
        drawGlow(ctx, '#ffffff', f.x, f.y, R * 0.9, 1 - u);
        ctx.strokeStyle = f.c1; ctx.lineWidth = 4 * (1 - u); ctx.globalAlpha = 1 - u;
        ctx.beginPath(); ctx.arc(f.x, f.y, R * (0.5 + u * 1.1), 0, TAU); ctx.stroke();
        const wings = (f.d.lvl as number) >= 8 ? 3 : 1;
        for (let i = 0; i < wings; i++) drawGlow(ctx, '#ffffff', f.x, f.y - 60 - i * 70, 22, (1 - u) * 0.6);
      }
      break;
    }
    case 'lance': {
      ctx.translate(f.x, f.y - 14);
      ctx.rotate(f.ang);
      const L = f.size;
      const ext = easeOut(f.t / 0.1);
      const len = L * ext;
      const fade = 1 - clamp01((f.t - 0.12) / 0.28);
      const lvl = (f.d.lvl as number) || 1;
      ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createLinearGradient(0, 0, len, 0);
      gr.addColorStop(0, rgba(f.c2, 0));
      gr.addColorStop(0.7, rgba(f.c2, 0.7));
      gr.addColorStop(1, rgba(f.c1, 1));
      const w = 16 + (lvl >= 8 ? 6 : 0);
      ctx.globalAlpha = fade;
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.7, -w, len, 0); ctx.quadraticCurveTo(len * 0.7, w, 0, 0); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(len * 0.1, 0); ctx.quadraticCurveTo(len * 0.7, -w * 0.28, len, 0); ctx.quadraticCurveTo(len * 0.7, w * 0.28, len * 0.1, 0); ctx.fill();
      drawGlow(ctx, f.c1, len, 0, 38, fade);
      ctx.strokeStyle = f.c1; ctx.lineWidth = 2; ctx.globalAlpha = 0.6 * fade;
      for (let i = -2; i <= 2; i++) {
        if (!i) continue;
        ctx.beginPath(); ctx.moveTo(len * 0.15, i * 7); ctx.lineTo(len * 0.75 * ext, i * 11); ctx.stroke();
      }
      // spear body
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = fade;
      const hx = len;
      ctx.strokeStyle = '#1a1626'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(hx - 16, 0); ctx.stroke();
      ctx.strokeStyle = '#a0713a'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(hx - 16, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx + 12, 0); ctx.lineTo(hx - 18, -9); ctx.lineTo(hx - 12, 0); ctx.lineTo(hx - 18, 9); ctx.closePath();
      ctx.fillStyle = '#f4f8ff'; ctx.fill();
      ctx.strokeStyle = '#1a1626'; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.fillStyle = f.c2;
      ctx.beginPath(); ctx.moveTo(hx - 12, 0); ctx.lineTo(hx - 20, -4); ctx.lineTo(hx - 20, 4); ctx.closePath(); ctx.fill();
      break;
    }
    case 'xslash': {
      ctx.translate(f.x, f.y);
      const R = f.size;
      const e = easeOut(p * 4);
      const fade = 1 - clamp01((p - 0.35) / 0.65);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, f.c2, 0, 0, R * 1.6, 0.6 * fade);
      for (let i = 0; i < 2; i++) {
        ctx.save();
        ctx.rotate(f.ang + (i ? 0.8 : -0.8) + (i ? 0 : 0));
        const L = R * 1.5 * e;
        const w = 9 * fade;
        ctx.globalAlpha = 0.9 * fade;
        ctx.fillStyle = f.c2;
        ctx.beginPath(); ctx.moveTo(-L, 0); ctx.quadraticCurveTo(0, -w * 1.6, L, 0); ctx.quadraticCurveTo(0, w * 1.6, -L, 0); ctx.fill();
        ctx.fillStyle = f.c1;
        ctx.beginPath(); ctx.moveTo(-L, 0); ctx.quadraticCurveTo(0, -w * 0.7, L, 0); ctx.quadraticCurveTo(0, w * 0.7, -L, 0); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.moveTo(-L * 0.9, 0); ctx.quadraticCurveTo(0, -w * 0.25, L * 0.9, 0); ctx.quadraticCurveTo(0, w * 0.25, -L * 0.9, 0); ctx.fill();
        ctx.restore();
      }
      break;
    }
    case 'streak': {
      const x2 = f.d.x2 as number, y2 = f.d.y2 as number;
      ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createLinearGradient(f.x, f.y, x2, y2);
      gr.addColorStop(0, rgba(f.c2, 0));
      gr.addColorStop(1, rgba(f.c1, 1));
      ctx.strokeStyle = gr;
      ctx.lineWidth = 8 * (1 - p) + 1;
      ctx.globalAlpha = 1 - p;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * (1 - p);
      ctx.stroke();
      break;
    }
    case 'beam': {
      ctx.translate(f.x, f.y);
      ctx.rotate(f.ang);
      const w = (f.d.width as number) * Math.pow(1 - p, 0.5);
      const L = f.size;
      ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createLinearGradient(0, -w, 0, w);
      gr.addColorStop(0, rgba(f.c2, 0));
      gr.addColorStop(0.3, rgba(f.c2, 0.8));
      gr.addColorStop(0.5, 'rgba(255,255,255,1)');
      gr.addColorStop(0.7, rgba(f.c2, 0.8));
      gr.addColorStop(1, rgba(f.c2, 0));
      ctx.globalAlpha = 1 - p * p;
      ctx.fillStyle = gr;
      ctx.fillRect(0, -w, L, w * 2);
      drawGlow(ctx, f.c2, 0, 0, w * 3, 0.9 * (1 - p));
      drawGlow(ctx, f.c1, L, 0, w * 2, 0.7 * (1 - p));
      for (let i = 1; i < 8; i++) drawGlow(ctx, '#ffffff', (L / 8) * i, 0, w * 0.8, (1 - p) * 0.6);
      ctx.strokeStyle = f.c2; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 10 + p * 40, -0.6, 0.6); ctx.stroke();
      break;
    }
    case 'aim': {
      ctx.translate(f.x, f.y);
      ctx.rotate(f.ang);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (0.35 + 0.5 * p) * (0.6 + 0.4 * Math.sin(now * 40));
      ctx.strokeStyle = f.c1; ctx.lineWidth = 1.5 + p * 2;
      ctx.setLineDash([14, 10]);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(f.size, 0); ctx.stroke();
      drawGlow(ctx, f.c1, 14, 0, 14 * p + 6, 0.8);
      break;
    }
    case 'pulse': {
      ctx.translate(f.x, f.y);
      const R = f.size;
      const e = easeOut(p * 1.2);
      const lvl = (f.d.lvl as number) || 1;
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, f.c1, 0, 0, R * e * 1.15, (1 - p) * 0.55);
      ctx.strokeStyle = f.c1; ctx.lineWidth = 7 * (1 - p) + 1; ctx.globalAlpha = 1 - p;
      ctx.beginPath(); ctx.arc(0, 0, R * e, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5 * (1 - p);
      ctx.beginPath(); ctx.arc(0, 0, R * e * 0.96, 0, TAU); ctx.stroke();
      if (p > 0.12) {
        const e2 = easeOut((p - 0.12) * 1.3);
        ctx.strokeStyle = f.c2; ctx.lineWidth = 4 * (1 - p); ctx.globalAlpha = (1 - p) * 0.8;
        ctx.beginPath(); ctx.arc(0, 0, R * e2 * 0.8, 0, TAU); ctx.stroke();
      }
      // rays
      const rays = 8 + Math.min(8, lvl * 2);
      ctx.globalAlpha = (1 - p) * 0.7;
      ctx.strokeStyle = f.c1; ctx.lineWidth = 2;
      ctx.rotate(p * 1.2);
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * TAU;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * R * e * 0.35, Math.sin(a) * R * e * 0.35);
        ctx.lineTo(Math.cos(a) * R * e * 0.9, Math.sin(a) * R * e * 0.9);
        ctx.stroke();
      }
      break;
    }
    case 'flask': {
      const tx = f.d.tx as number, ty = f.d.ty as number;
      const x = f.x + (tx - f.x) * p, y = f.y + (ty - f.y) * p - Math.sin(p * Math.PI) * 70;
      ctx.translate(x, y);
      ctx.rotate(p * 12);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, f.c1, 0, 0, 22, 0.6);
      ctx.globalCompositeOperation = 'source-over';
      ctx.beginPath(); ctx.arc(0, 3, 7, 0, TAU);
      ctx.fillStyle = f.c2; ctx.fill();
      ctx.strokeStyle = '#14301a'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = f.c1;
      ctx.fillRect(-2.2, -8, 4.4, 6);
      ctx.strokeRect(-2.2, -8, 4.4, 6);
      ctx.fillStyle = '#c9a060';
      ctx.fillRect(-3, -10, 6, 3);
      break;
    }
    case 'ring': {
      const e = easeOut(p);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = f.c1; ctx.lineWidth = 5 * (1 - p) + 1; ctx.globalAlpha = 1 - p;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.size * e, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5 * (1 - p);
      ctx.beginPath(); ctx.arc(f.x, f.y, f.size * e * 0.96, 0, TAU); ctx.stroke();
      drawGlow(ctx, f.c1, f.x, f.y, f.size * e, (1 - p) * 0.25);
      break;
    }
    case 'ghost': {
      ctx.translate(f.x, f.y + 12);
      drawCharacter(ctx, g.form, (f.d.t as number) || 0, { moving: !!f.d.moving, face: (f.d.face as number) || 1, alpha: 0.55 * (1 - p), scale: 1.12 });
      break;
    }
    default:
      break;
  }
  ctx.restore();
}
