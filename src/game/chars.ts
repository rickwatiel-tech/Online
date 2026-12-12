// Procedural vector character renderer for all classes and rebirth forms.
// Origin = feet, facing +x (caller flips with scale(face,1)).
import { FormDef, Palette } from './data';
import { Ctx, OUT, circle, darken, drawGlow, ell, lg, lighten, rg, rgba, rr, shape } from './art';
import { art } from './art-assets';

export interface CharOpts {
  moving: boolean;
  face: number;
  cast?: number; // 0..1 attack pose strength
  alpha?: number;
  scale?: number;
  weapon?: CanvasImageSource | null; // held item sprite (equipped gear)
  weaponBase?: string | null; // base key for pose (sword/bow/...)
  gearTier?: number | null; // 0..4 — baked-in equipment tier armor (null = plain clothes)
  view?: 'front' | 'back'; // facing view (back = moving up)
}

// equipment tier look (reference: character graphics pack — steel/blue/purple/gold)
const TIER_ARMOR: Array<{ main: string; dark: string; trim: string; glow?: string }> = [
  { main: '#a9b2bd', dark: '#586069', trim: '#dce2e9' }, // common — steel
  { main: '#7f9fd8', dark: '#39527f', trim: '#d3e2ff' }, // rare — blue steel
  { main: '#8d63d8', dark: '#4c2c8f', trim: '#f2c24c' }, // epic — purple & gold
  { main: '#e8a63f', dark: '#96601a', trim: '#ffe9a0', glow: '#ffd45e' }, // legendary — gold
  { main: '#ffd45e', dark: '#c08422', trim: '#fff6d8', glow: '#ffe9a0' }, // unique — radiant gold
];

// paints the equipped-gear look directly onto the chibi body (cohesive armor,
// not stickers) — helmet, chestplate, tassets, boots, per the graphics pack
function drawTierArmor(g: Ctx, tier: number, t: number, o: CharOpts) {
  const A = TIER_ARMOR[Math.max(0, Math.min(4, Math.round(tier)))] ?? TIER_ARMOR[0];
  const bob = o.moving ? Math.abs(Math.sin(t * 14)) * 2.4 : Math.sin(t * 2.6) * 0.9 + 0.9;
  const sw = o.moving ? Math.sin(t * 14) : 0;
  const hy = -36.5 - bob;
  const back = o.view === 'back';
  g.save();
  if (o.alpha !== undefined) g.globalAlpha = o.alpha;
  if (o.scale) g.scale(o.scale, o.scale);
  g.scale(o.face, 1);
  if (A.glow) drawGlow(g, A.glow, 0, -22 - bob, 27, 0.16);
  // boots (follow the leg swing like legs())
  const legsDef: [number, number][] = [
    [-3.6 + sw * 3.4, Math.max(0, -sw) * 2.4],
    [3.6 - sw * 3.4, Math.max(0, sw) * 2.4],
  ];
  for (const [x, lift] of legsDef) {
    rr(g, x - 3.2, -7.6 - lift, 6.4, 8.2, 2.2);
    shape(g, lg(g, x - 3, -7.6 - lift, x + 3, 0.6 - lift, lighten(A.main, 0.12), A.dark), 1.4);
    rr(g, x - 3.5, -8 - lift, 7, 2.3, 1);
    shape(g, A.trim, 1.1);
  }
  // tassets / armored skirt
  g.beginPath();
  g.moveTo(-8, -13.8 - bob); g.lineTo(8, -13.8 - bob);
  g.lineTo(5.8, -6 - bob); g.lineTo(-5.8, -6 - bob); g.closePath();
  shape(g, lg(g, -8, -13.8 - bob, 8, -6 - bob, A.main, A.dark), 1.5);
  g.beginPath(); g.moveTo(-5.8, -6.1 - bob); g.lineTo(5.8, -6.1 - bob);
  g.strokeStyle = A.trim; g.lineWidth = 1.3; g.stroke();
  // chestplate
  rr(g, -8.4, -28.6 - bob, 16.8, 15.8, 5);
  shape(g, lg(g, -8, -28 - bob, 8, -13 - bob, lighten(A.main, 0.18), A.dark), 1.8);
  g.beginPath(); g.moveTo(-4.6, -28.4 - bob); g.quadraticCurveTo(0, -24.6 - bob, 4.6, -28.4 - bob);
  g.strokeStyle = A.trim; g.lineWidth = 1.5; g.stroke();
  g.beginPath(); g.moveTo(0, -25.6 - bob); g.lineTo(0, -15 - bob);
  g.strokeStyle = A.trim; g.lineWidth = 1; g.stroke();
  // belt + buckle
  rr(g, -8.4, -14.8 - bob, 16.8, 3, 1.2);
  shape(g, A.dark, 1.2);
  rr(g, -1.8, -15.5 - bob, 3.6, 4.4, 1);
  shape(g, A.trim, 1.1);
  // pauldrons
  for (const s of [-1, 1]) {
    g.beginPath(); g.ellipse(s * 8.8, -27 - bob, 5.2, 4.6, s * 0.5, 0, Math.PI * 2);
    shape(g, rg(g, s * 8.8, -27 - bob, 1, 5.2, lighten(A.main, 0.22), A.dark, -2, -2), 1.6);
    g.beginPath(); g.arc(s * 8.8, -27.2 - bob, 4.3, Math.PI * 1.05, Math.PI * 1.95);
    g.strokeStyle = A.trim; g.lineWidth = 1.2; g.stroke();
    if (tier >= 2) {
      g.beginPath();
      g.moveTo(s * 8.8 - 1.8, -31 - bob); g.lineTo(s * 8.8, -34.2 - bob); g.lineTo(s * 8.8 + 1.8, -31 - bob);
      g.closePath(); shape(g, A.trim, 1);
    }
  }
  // back of the head (covers the face when moving up)
  if (back) {
    circle(g, 0, hy, 10.8);
    shape(g, rg(g, 0, hy, 1, 11, lighten(A.main, 0.15), A.dark, -2, -2), 1.7);
  }
  // helm: dome + brow band; cheek guards / visor at higher tiers
  g.beginPath(); g.arc(0, hy + 3, 11.6, Math.PI, 0); g.closePath();
  shape(g, lg(g, 0, hy - 9, 0, hy + 3.4, lighten(A.main, 0.2), A.dark), 1.8);
  rr(g, -11.3, hy + 1.2, 22.6, 3.2, 1.2);
  shape(g, A.trim, 1.2);
  if (tier >= 1) {
    for (const s of [-1, 1]) {
      rr(g, s * 9.4 - 1.7, hy + 2, 3.4, 7, 1.4);
      shape(g, lg(g, s * 9.4 - 1.7, hy + 2, s * 9.4 + 1.7, hy + 9, A.main, A.dark), 1.2);
    }
  }
  if (tier >= 2 && !back) {
    rr(g, -5.6, hy - 0.4, 11.2, 2.4, 1);
    shape(g, '#1a1226', 0.9);
  }
  if (tier >= 2) {
    g.beginPath();
    g.moveTo(-2, hy - 8.6 - bob * 0); g.quadraticCurveTo(0, hy - 13.5, 2, hy - 8.6);
    g.closePath(); shape(g, lg(g, 0, hy - 13.5, 0, hy - 8.6, A.trim, A.main), 1.1);
  }
  g.restore();
}

const HOLD_ROT: Record<string, number> = {
  sword: -0.55, dagger: -0.8, wand: -0.5, mace: -0.55, spear: -0.35, bow: -1.15,
};

// hand anchor per class in chibi space (sprite centered at x=0, feet ~y +2, H=60)
const WEAPON_ANCHOR: Record<string, { x: number; y: number }> = {
  squire: { x: 12, y: -25 },
  mage: { x: 11, y: -26 },
  thief: { x: 16, y: -24 },
  archer: { x: 12, y: -25 },
  priest: { x: 10, y: -26 },
  summoner: { x: 13, y: -25 },
};

// Draws the equipped weapon in the character's hand (chibi space: feet ~y 0, head ~y -52)
function drawHeld(g: Ctx, img: CanvasImageSource, base: string, t: number, o: CharOpts, anchor?: { x: number; y: number } | null) {
  const bob = o.moving ? Math.abs(Math.sin(t * 14)) * 2.2 : Math.sin(t * 2.6) * 0.9 + 0.9;
  const iw = (img as { width?: number }).width || 48;
  const ih = (img as { height?: number }).height || 48;
  g.save();
  if (o.alpha !== undefined) g.globalAlpha = o.alpha;
  if (o.scale) g.scale(o.scale, o.scale);
  g.scale(o.face, 1);
  const H = 28;
  const W = (iw / ih) * H;
  const grip = base === 'bow' ? 0.5 : 0.72; // where the hand holds along the weapon
  const swing = o.moving ? Math.sin(t * 14) * 0.07 : Math.sin(t * 2.2) * 0.035;
  const a = anchor ?? { x: 12, y: -25 };
  g.translate(a.x, a.y - bob);
  g.rotate((HOLD_ROT[base] ?? -0.55) + swing);
  g.drawImage(img, -W * 0.5, -H * grip, W, H);
  g.restore();
}

function legs(g: Ctx, sw: number, moving: boolean, boot: string, pants: string) {
  const a = moving ? sw : 0;
  const defs: [number, number][] = [
    [-3.6 + a * 3.4, Math.max(0, -a) * 2.4],
    [3.6 - a * 3.4, Math.max(0, a) * 2.4],
  ];
  for (const [x, lift] of defs) {
    rr(g, x - 2.7, -10.5 - lift, 5.4, 8, 2);
    shape(g, pants, 1.4);
    rr(g, x - 3, -4 - lift, 6.4, 4.6, 2);
    shape(g, boot, 1.4);
  }
}

function head(g: Ctx, p: Palette, y: number) {
  circle(g, 0, y, 10.5);
  shape(g, rg(g, 0, y, 1, 11, lighten(p.skin, 0.3), darken(p.skin, 0.14), -3, -3), 1.7);
  g.fillStyle = 'rgba(255,110,110,0.28)';
  ell(g, 6.8, y + 3.6, 2.4, 1.5);
  g.fill();
}

function eyes(g: Ctx, y: number, blink: boolean, color = '#1a1020') {
  if (blink) {
    g.strokeStyle = color;
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(0.8, y); g.lineTo(3.6, y);
    g.moveTo(6.2, y); g.lineTo(9, y);
    g.stroke();
    return;
  }
  for (const x of [2.3, 7.7]) {
    g.fillStyle = color;
    ell(g, x, y, 1.5, 2.3);
    g.fill();
    g.fillStyle = '#fff';
    circle(g, x + 0.5, y - 0.9, 0.6);
    g.fill();
  }
}

// ---------------------------------------------------------------- classes
function squire(g: Ctx, f: FormDef, t: number, bob: number, sw: number, moving: boolean, cast: number, blink: boolean) {
  const p = f.palette;
  const hy = -37 - bob;
  const wave = Math.sin(t * 6) * 2 + (moving ? 3 : 0);
  // cape
  g.beginPath();
  g.moveTo(-4, -27 - bob);
  g.quadraticCurveTo(-15 - wave, -18 - bob, -15 - wave * 1.5, -3);
  g.lineTo(-10, -2 + Math.sin(t * 7));
  g.lineTo(-2, -9);
  g.closePath();
  shape(g, lg(g, -4, -27, -14, -2, p.sub, darken(p.sub, 0.45)), 1.6);
  legs(g, sw, moving, darken(p.main, 0.55), darken(p.main, 0.35));
  // torso
  rr(g, -8, -27 - bob, 16, 18, 5);
  shape(g, lg(g, -8, -27, 8, -9, lighten(p.main, 0.4), darken(p.main, 0.28)), 1.7);
  g.fillStyle = 'rgba(255,255,255,0.3)';
  rr(g, -5.5, -25 - bob, 4.5, 9, 2.2);
  g.fill();
  g.fillStyle = p.accent;
  g.fillRect(-8, -14 - bob, 16, 3);
  rr(g, -2, -15.5 - bob, 4, 6, 1);
  shape(g, darken(p.accent, 0.2), 1.1);
  // pauldron
  circle(g, 7.5, -25 - bob, 4.8);
  shape(g, rg(g, 7.5, -25 - bob, 1, 5, lighten(p.accent, 0.5), darken(p.accent, 0.1), -1.5, -1.5), 1.5);
  // shield
  g.save();
  g.translate(-3, -bob * 0.8);
  g.beginPath();
  g.moveTo(-8, -25); g.lineTo(5, -25); g.lineTo(5, -17);
  g.quadraticCurveTo(5, -9, -1.5, -5);
  g.quadraticCurveTo(-8, -9, -8, -17);
  g.closePath();
  shape(g, lg(g, -8, -25, 5, -5, lighten(p.main, 0.5), darken(p.main, 0.2)), 1.8);
  g.fillStyle = p.sub;
  g.fillRect(-2.5, -23, 3.6, 16);
  g.fillRect(-7, -19, 12, 3.4);
  g.strokeStyle = p.accent;
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(-6.5, -23.5); g.lineTo(4, -23.5); g.lineTo(4, -17);
  g.quadraticCurveTo(4, -10, -1.5, -6.5);
  g.stroke();
  g.restore();
  // head
  head(g, p, hy);
  eyes(g, hy + 2.2, blink);
  // helmet
  g.beginPath();
  g.arc(0, hy - 2, 11.9, Math.PI, Math.PI * 2);
  g.lineTo(11.9, hy - 2);
  g.lineTo(-11.9, hy - 2);
  g.closePath();
  shape(g, lg(g, -12, hy - 14, 12, hy - 2, lighten(p.main, 0.45), darken(p.main, 0.25)), 1.8);
  g.fillStyle = p.accent;
  g.fillRect(-11.9, hy - 5, 23.8, 3);
  g.fillStyle = 'rgba(255,255,255,0.35)';
  ell(g, -3.5, hy - 10, 3.6, 1.6, -0.5);
  g.fill();
  // cheek + nose guard
  rr(g, -11.6, hy - 3, 3.6, 11, 1.8);
  shape(g, darken(p.main, 0.1), 1.3);
  rr(g, 8.2, hy - 3, 3.4, 8, 1.8);
  shape(g, darken(p.main, 0.1), 1.3);
  // plume
  const pw = Math.sin(t * 6) * 2 + (moving ? 2 : 0);
  g.beginPath();
  g.moveTo(-1, hy - 13);
  g.quadraticCurveTo(-9 - pw, hy - 21, -17 - pw * 1.3, hy - 11 + pw * 0.4);
  g.quadraticCurveTo(-9 - pw, hy - 12, -5, hy - 9);
  g.closePath();
  shape(g, lg(g, 0, hy - 20, -16, hy - 8, lighten(p.sub, 0.25), darken(p.sub, 0.3)), 1.5);
  // sword (right hand)
  const hand = { x: 10.5, y: -17 - bob + sw * 0.8 };
  g.save();
  g.translate(hand.x, hand.y);
  g.rotate(-0.55 + cast * 2.1);
  g.beginPath();
  g.moveTo(-2.1, -1); g.lineTo(-2.1, -19); g.lineTo(0, -25); g.lineTo(2.1, -19); g.lineTo(2.1, -1);
  g.closePath();
  shape(g, lg(g, -2, 0, 2, 0, '#f4f8ff', '#8fa0b8'), 1.5);
  g.strokeStyle = 'rgba(255,255,255,0.7)';
  g.lineWidth = 0.9;
  g.beginPath(); g.moveTo(0, -3); g.lineTo(0, -20); g.stroke();
  rr(g, -5.5, -2, 11, 2.8, 1.2);
  shape(g, p.accent, 1.3);
  rr(g, -1.4, 0.5, 2.8, 5, 1);
  shape(g, '#5a3a22', 1.2);
  circle(g, 0, 6, 1.7);
  shape(g, p.accent, 1.1);
  g.restore();
  circle(g, hand.x, hand.y + 1, 2.6);
  shape(g, p.skin, 1.3);
}

function mage(g: Ctx, f: FormDef, t: number, bob: number, sw: number, moving: boolean, cast: number, blink: boolean) {
  const p = f.palette;
  const hy = -36 - bob;
  // robe
  g.beginPath();
  g.moveTo(-8, -27 - bob);
  g.lineTo(8, -27 - bob);
  g.quadraticCurveTo(11, -14, 13.5, -1);
  g.quadraticCurveTo(0, 3 + Math.sin(t * 5) * 0.7, -13.5, -1);
  g.quadraticCurveTo(-11, -14, -8, -27 - bob);
  g.closePath();
  shape(g, lg(g, -10, -27, 12, 0, lighten(p.main, 0.3), darken(p.sub, 0.1)), 1.7);
  g.strokeStyle = p.accent;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(-13, -1.5); g.quadraticCurveTo(0, 2.5 + Math.sin(t * 5) * 0.7, 13, -1.5);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.beginPath(); g.moveTo(-6, -25 - bob); g.lineTo(-2, -25 - bob); g.lineTo(-5, -4); g.lineTo(-9, -4); g.closePath(); g.fill();
  // sash
  rr(g, -8.6, -16 - bob, 17.2, 3.6, 1.6);
  shape(g, p.accent, 1.3);
  // boots peek
  const a = moving ? sw : 0;
  for (const x of [-4 + a * 2.6, 5 - a * 2.6]) {
    ell(g, x, 0.4, 3.8, 2.2);
    shape(g, darken(p.sub, 0.5), 1.3);
  }
  // head
  head(g, p, hy);
  eyes(g, hy + 2, blink);
  g.fillStyle = '#7b4a2b';
  ell(g, -8.5, hy - 1, 3.6, 5);
  g.fill();
  ell(g, 0, hy - 6.5, 9.5, 3.2);
  g.fill();
  // hat
  ell(g, 0, hy - 6.6, 15, 4.4);
  shape(g, lg(g, -15, hy - 8, 15, hy - 4, lighten(p.main, 0.15), darken(p.sub, 0.2)), 1.7);
  g.beginPath();
  g.moveTo(-9.5, hy - 8);
  g.lineTo(9.5, hy - 8);
  g.quadraticCurveTo(4, hy - 24, -13 - Math.sin(t * 3) * 1.5, hy - 30);
  g.quadraticCurveTo(-10, hy - 17, -9.5, hy - 8);
  g.closePath();
  shape(g, lg(g, -12, hy - 30, 10, hy - 8, lighten(p.main, 0.3), darken(p.sub, 0.05)), 1.8);
  g.strokeStyle = p.accent;
  g.lineWidth = 2.6;
  g.beginPath(); g.moveTo(-9.3, hy - 10); g.lineTo(9.3, hy - 10); g.stroke();
  g.fillStyle = p.accent;
  drawStar(g, 0.5, hy - 18, 3);
  g.fill();
  // staff
  const hx = 11.5, hyy = -18 - bob + sw * 0.7;
  const sx = 14;
  g.strokeStyle = OUT;
  g.lineWidth = 4.6;
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(sx, 1); g.lineTo(sx, -57); g.stroke();
  g.strokeStyle = '#8a5d38';
  g.lineWidth = 2.8;
  g.beginPath(); g.moveTo(sx, 1); g.lineTo(sx, -57); g.stroke();
  const orb = 4.6 + Math.sin(t * 4) * 0.5 + cast * 3;
  g.strokeStyle = OUT;
  g.lineWidth = 3;
  g.beginPath(); g.arc(sx, -61, orb + 2, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
  g.strokeStyle = p.accent;
  g.lineWidth = 1.5;
  g.beginPath(); g.arc(sx, -61, orb + 2, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
  circle(g, sx, -61, orb);
  shape(g, rg(g, sx, -61, 0.5, orb, '#ffffff', p.glow, -1, -1), 1.3, darken(p.glow, 0.6));
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, p.glow, sx, -61, 14 + cast * 10, 0.75);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  circle(g, hx, hyy, 2.6);
  shape(g, p.skin, 1.3);
}

function thief(g: Ctx, f: FormDef, t: number, bob: number, sw: number, moving: boolean, cast: number, blink: boolean) {
  const p = f.palette;
  const hy = -36 - bob;
  const wave = Math.sin(t * 6) * 2 + (moving ? 4 : 0);
  // scarf tail
  g.beginPath();
  g.moveTo(-5, -29 - bob);
  g.quadraticCurveTo(-14 - wave, -33 + Math.sin(t * 9) * 3 - bob, -26 - wave * 1.6, -28 + Math.sin(t * 8 + 1) * 4);
  g.lineTo(-25 - wave * 1.6, -22 + Math.sin(t * 8 + 1) * 4);
  g.quadraticCurveTo(-13 - wave, -26 + Math.sin(t * 9 + 2) * 2 - bob, -3, -25 - bob);
  g.closePath();
  shape(g, lg(g, -4, -28, -26, -26, p.sub, lighten(p.sub, 0.25)), 1.5);
  legs(g, sw, moving, darken(p.main, 0.6), darken(p.main, 0.3));
  // torso
  rr(g, -7.5, -27 - bob, 15, 17, 5);
  shape(g, lg(g, -8, -27, 8, -10, lighten(p.main, 0.3), darken(p.main, 0.3)), 1.7);
  g.strokeStyle = p.accent;
  g.lineWidth = 1.8;
  g.beginPath(); g.moveTo(-6.5, -26 - bob); g.lineTo(6.5, -12 - bob); g.stroke();
  g.fillStyle = p.sub;
  g.fillRect(-7.5, -14 - bob, 15, 3);
  rr(g, 3.5, -14.5 - bob, 4, 4, 1);
  shape(g, p.accent, 1.1);
  // back dagger (far hand)
  g.save();
  g.translate(-8.5, -16 - bob - sw * 0.6);
  g.rotate(2.3 - cast * 0.6);
  drawDagger(g, p, 0.85);
  g.restore();
  // head / hood
  head(g, p, hy);
  g.beginPath();
  g.arc(0, hy, 11.7, 0, Math.PI * 2);
  g.moveTo(-9, hy - 5);
  g.quadraticCurveTo(-18, hy - 4, -18 - Math.sin(t * 4) * 1.2, hy + 3);
  g.quadraticCurveTo(-12, hy + 6, -8, hy + 6);
  g.closePath();
  shape(g, lg(g, -14, hy - 12, 12, hy + 10, lighten(p.main, 0.25), darken(p.main, 0.3)), 1.8);
  // face opening
  g.save();
  ell(g, 4, hy + 1.6, 7.4, 6.2);
  g.clip();
  g.fillStyle = lighten(p.skin, 0.05);
  g.fillRect(-4, hy - 6, 20, 20);
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fillRect(-4, hy - 6, 20, 3.6);
  // mask
  g.fillStyle = p.sub;
  g.beginPath();
  g.moveTo(-4, hy + 3.6); g.quadraticCurveTo(6, hy + 1.2, 16, hy + 3.6); g.lineTo(16, hy + 14); g.lineTo(-4, hy + 14);
  g.closePath();
  g.fill();
  g.restore();
  ell(g, 4, hy + 1.6, 7.4, 6.2);
  g.strokeStyle = OUT;
  g.lineWidth = 1.4;
  g.stroke();
  // eyes (narrow, glinting)
  if (blink) {
    g.strokeStyle = '#111';
    g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(1.3, hy); g.lineTo(4, hy); g.moveTo(5.8, hy); g.lineTo(8.5, hy); g.stroke();
  } else {
    g.fillStyle = '#fff';
    ell(g, 2.7, hy, 1.9, 1.4, 0.2); g.fill();
    ell(g, 7.3, hy, 1.9, 1.4, -0.2); g.fill();
    g.fillStyle = f.tier ? p.accent : '#2a1a3a';
    circle(g, 3.2, hy, 0.95); g.fill();
    circle(g, 7.8, hy, 0.95); g.fill();
  }
  // front dagger
  const hand = { x: 10, y: -16.5 - bob + sw * 0.7 };
  g.save();
  g.translate(hand.x, hand.y);
  g.rotate(1.1 - cast * 2.4);
  drawDagger(g, p, 1);
  g.restore();
  circle(g, hand.x, hand.y + 0.5, 2.5);
  shape(g, p.skin, 1.3);
}

function drawDagger(g: Ctx, p: Palette, s: number) {
  g.save();
  g.scale(s, s);
  g.beginPath();
  g.moveTo(-1.8, 0); g.lineTo(-1.6, -11); g.lineTo(0, -16); g.lineTo(1.6, -11); g.lineTo(1.8, 0);
  g.closePath();
  shape(g, lg(g, -2, 0, 2, 0, '#ffffff', '#8aa0c0'), 1.3);
  rr(g, -4.2, -0.6, 8.4, 2.4, 1);
  shape(g, p.accent, 1.1);
  rr(g, -1.2, 1.5, 2.4, 4.5, 1);
  shape(g, '#3a2a40', 1.1);
  g.restore();
}

function archer(g: Ctx, f: FormDef, t: number, bob: number, sw: number, moving: boolean, cast: number, blink: boolean) {
  const p = f.palette;
  const hy = -36.5 - bob;
  const wave = Math.sin(t * 6) * 1.6 + (moving ? 2.5 : 0);
  // quiver
  g.save();
  g.translate(-7, -22 - bob);
  g.rotate(-0.4);
  for (const [x, c] of [[-1.5, p.accent], [1.5, '#fff'], [0, p.accent]] as [number, string][]) {
    g.fillStyle = c;
    g.beginPath(); g.moveTo(x - 1.4, -9); g.lineTo(x + 1.4, -9); g.lineTo(x, -14); g.closePath();
    g.fill();
    g.strokeStyle = OUT; g.lineWidth = 0.8; g.stroke();
  }
  rr(g, -4, -9, 8, 18, 2);
  shape(g, lg(g, -4, 0, 4, 0, lighten(p.sub, 0.2), darken(p.sub, 0.35)), 1.6);
  g.fillStyle = p.accent;
  g.fillRect(-4, -3, 8, 1.8);
  g.restore();
  // cloak
  g.beginPath();
  g.moveTo(-3, -27 - bob);
  g.quadraticCurveTo(-12 - wave, -17 - bob, -11 - wave * 1.3, -5);
  g.lineTo(-4, -8);
  g.closePath();
  shape(g, lg(g, -3, -27, -12, -5, darken(p.main, 0.1), darken(p.main, 0.5)), 1.5);
  legs(g, sw, moving, p.sub, darken(p.main, 0.4));
  // torso
  rr(g, -7.5, -27 - bob, 15, 17, 5);
  shape(g, lg(g, -8, -27, 8, -10, lighten(p.main, 0.35), darken(p.main, 0.25)), 1.7);
  g.fillStyle = 'rgba(255,255,255,0.25)';
  rr(g, -5, -25 - bob, 4, 8, 2);
  g.fill();
  g.fillStyle = p.sub;
  g.fillRect(-7.5, -14 - bob, 15, 3.2);
  g.strokeStyle = p.sub;
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(-6, -26 - bob); g.lineTo(5, -11 - bob); g.stroke();
  rr(g, -1.8, -14.8 - bob, 3.6, 4.4, 1);
  shape(g, p.accent, 1.1);
  // head
  head(g, p, hy);
  eyes(g, hy + 2.2, blink);
  g.fillStyle = '#8a5a2a';
  ell(g, -8.8, hy + 1, 3, 4.6);
  g.fill();
  // cap
  g.beginPath();
  g.arc(0, hy - 1.5, 11.8, Math.PI, Math.PI * 2);
  g.lineTo(16, hy - 1);
  g.quadraticCurveTo(10, hy - 4.5, 2, hy - 3);
  g.lineTo(-11.8, hy - 1.5);
  g.closePath();
  shape(g, lg(g, -12, hy - 14, 12, hy - 2, lighten(p.main, 0.3), darken(p.main, 0.25)), 1.8);
  g.fillStyle = p.sub;
  g.fillRect(-11.6, hy - 5, 23, 2.4);
  // feather
  const fw = Math.sin(t * 5) * 1.5 + (moving ? 2 : 0);
  g.beginPath();
  g.moveTo(-3, hy - 10);
  g.quadraticCurveTo(-11 - fw, hy - 22, -20 - fw * 1.4, hy - 15);
  g.quadraticCurveTo(-12 - fw, hy - 13, -3, hy - 10);
  g.closePath();
  shape(g, lg(g, -3, hy - 10, -20, hy - 16, lighten(p.accent, 0.3), darken(p.accent, 0.2)), 1.4);
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  g.lineWidth = 0.9;
  g.beginPath(); g.moveTo(-3, hy - 10); g.quadraticCurveTo(-11 - fw, hy - 17, -19 - fw * 1.4, hy - 15.5); g.stroke();
  // bow
  const hx = 11, hyy = -21 - bob + sw * 0.5;
  const pull = cast * 5;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(9, -41 - bob); g.quadraticCurveTo(26, -22 - bob, 9, -3 - bob);
  g.strokeStyle = OUT; g.lineWidth = 4.6; g.stroke();
  g.strokeStyle = '#a56a30'; g.lineWidth = 2.8; g.stroke();
  g.strokeStyle = p.accent; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(16.5, -26 - bob); g.lineTo(16.5, -18 - bob); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.lineWidth = 0.9;
  g.beginPath(); g.moveTo(9, -41 - bob); g.lineTo(9 - pull, -22 - bob); g.lineTo(9, -3 - bob); g.stroke();
  // arrow
  g.strokeStyle = '#d8c8a0';
  g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(9 - pull, -22 - bob); g.lineTo(25, -22 - bob); g.stroke();
  g.fillStyle = p.accent;
  g.beginPath(); g.moveTo(24, -24.4 - bob); g.lineTo(29, -22 - bob); g.lineTo(24, -19.6 - bob); g.closePath(); g.fill();
  circle(g, hx - pull * 0.6, hyy, 2.5);
  shape(g, p.skin, 1.3);
}

function priest(g: Ctx, f: FormDef, t: number, bob: number, sw: number, moving: boolean, cast: number, blink: boolean) {
  const p = f.palette;
  const hy = -36 - bob;
  // robe
  g.beginPath();
  g.moveTo(-8, -27 - bob);
  g.lineTo(8, -27 - bob);
  g.quadraticCurveTo(11.5, -13, 14.5, -1);
  g.quadraticCurveTo(0, 3.4 + Math.sin(t * 5) * 0.7, -14.5, -1);
  g.quadraticCurveTo(-11.5, -13, -8, -27 - bob);
  g.closePath();
  shape(g, lg(g, -10, -27, 12, 0, lighten(p.main, 0.4), darken(p.main, 0.2)), 1.7);
  g.fillStyle = rgba(p.sub, 0.9);
  rr(g, -2, -26 - bob, 4, 25 + bob, 1.5);
  g.fill();
  g.strokeStyle = p.sub;
  g.lineWidth = 2.2;
  g.beginPath();
  g.moveTo(-14.3, -1.5); g.quadraticCurveTo(0, 2.8 + Math.sin(t * 5) * 0.7, 14.3, -1.5);
  g.stroke();
  // cross emblem
  g.fillStyle = p.accent;
  g.fillRect(-1.2, -24 - bob, 2.4, 8);
  g.fillRect(-3.6, -22 - bob, 7.2, 2.4);
  // collar
  g.beginPath();
  g.moveTo(-7, -27 - bob); g.lineTo(7, -27 - bob); g.lineTo(0, -21 - bob);
  g.closePath();
  shape(g, p.sub, 1.3);
  const a = moving ? sw : 0;
  for (const x of [-4 + a * 2.4, 5 - a * 2.4]) {
    ell(g, x, 0.4, 3.6, 2.1);
    shape(g, darken(p.sub, 0.4), 1.3);
  }
  // veil back
  g.beginPath();
  g.moveTo(-3, hy - 10);
  g.quadraticCurveTo(-16, hy - 6 - Math.sin(t * 4), -14 - Math.sin(t * 5) * 1.4, hy + 14);
  g.lineTo(-5, hy + 9);
  g.closePath();
  shape(g, lg(g, -10, hy - 10, -14, hy + 14, lighten(p.main, 0.3), darken(p.main, 0.25)), 1.5);
  // head
  head(g, p, hy);
  eyes(g, hy + 2.2, blink);
  g.fillStyle = '#c99a5a';
  ell(g, -8.6, hy + 1, 2.6, 4.5);
  g.fill();
  // hood / coif
  g.beginPath();
  g.arc(0, hy - 1, 12, Math.PI * 0.96, Math.PI * 2.04);
  g.quadraticCurveTo(12.5, hy + 3, 10.5, hy + 7);
  g.lineTo(9, hy - 2);
  g.quadraticCurveTo(0, hy - 6.5, -9, hy - 2);
  g.lineTo(-10.5, hy + 7);
  g.quadraticCurveTo(-12.6, hy + 3, -12, hy - 1);
  g.closePath();
  shape(g, lg(g, -12, hy - 13, 12, hy + 6, lighten(p.main, 0.45), darken(p.main, 0.18)), 1.8);
  g.strokeStyle = p.accent;
  g.lineWidth = 1.7;
  g.beginPath();
  g.moveTo(-9, hy - 2.4); g.quadraticCurveTo(0, hy - 7, 9, hy - 2.4);
  g.stroke();
  g.fillStyle = p.accent;
  g.beginPath(); g.moveTo(0, hy - 14); g.lineTo(1.1, hy - 11); g.lineTo(0, hy - 8.5); g.lineTo(-1.1, hy - 11); g.closePath(); g.fill();
  g.fillRect(-0.6, hy - 14.6, 1.2, 4);
  // staff
  const sx = 14.5;
  g.lineCap = 'round';
  g.strokeStyle = OUT; g.lineWidth = 4.4;
  g.beginPath(); g.moveTo(sx, 1); g.lineTo(sx, -50); g.stroke();
  g.strokeStyle = p.accent; g.lineWidth = 2.6;
  g.beginPath(); g.moveTo(sx, 1); g.lineTo(sx, -50); g.stroke();
  g.strokeStyle = OUT; g.lineWidth = 4;
  circle(g, sx, -56, 6.2); g.stroke();
  g.strokeStyle = p.accent; g.lineWidth = 2.2;
  circle(g, sx, -56, 6.2); g.stroke();
  g.fillStyle = '#fff';
  g.fillRect(sx - 0.9, -60, 1.8, 8);
  g.fillRect(sx - 3.6, -57.2, 7.2, 1.8);
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, p.glow, sx, -56, 15 + Math.sin(t * 4) * 2 + cast * 12, 0.7);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  // sleeve + hand
  const hx = 12.5, hyy = -17 - bob + sw * 0.6;
  g.beginPath();
  g.moveTo(6, -26 - bob);
  g.quadraticCurveTo(15, -24 - bob, 16.5, -12 - bob);
  g.lineTo(9, -12 - bob);
  g.quadraticCurveTo(8, -20 - bob, 5, -22 - bob);
  g.closePath();
  shape(g, lg(g, 6, -26, 16, -12, lighten(p.main, 0.4), darken(p.main, 0.15)), 1.6);
  g.strokeStyle = p.accent;
  g.lineWidth = 1.8;
  g.beginPath(); g.moveTo(9, -12.5 - bob); g.lineTo(16.3, -12.5 - bob); g.stroke();
  circle(g, hx + 1, hyy + 5, 2.5);
  shape(g, p.skin, 1.3);
}

function drawStar(g: Ctx, x: number, y: number, r: number) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr2 = i % 2 ? r * 0.45 : r;
    g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2);
  }
  g.closePath();
}

// ---------------------------------------------------------------- adornments
function feather(g: Ctx, len: number, w: number, c1: string, c2: string) {
  ell(g, len * 0.5, 0, len * 0.5, w);
  shape(g, lg(g, 0, 0, len, 0, c1, c2), 1.3, darken(c2, 0.6));
}

function wings(g: Ctx, f: FormDef, t: number, bob: number) {
  const dark = f.adorn === 'wings_dark';
  const c1 = dark ? '#6a1a2c' : '#ffffff';
  const c2 = dark ? '#1c0a16' : f.palette.accent;
  const flap = Math.sin(t * 3.2) * 0.14;
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, f.palette.glow, -8, -32 - bob, 34, dark ? 0.25 : 0.4);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  for (let k = 0; k < 2; k++) {
    g.save();
    g.translate(-4, -26 - bob);
    const base = k === 0 ? -2.45 : -1.95;
    g.rotate(base + flap * (k ? 0.6 : 1));
    const n = 6;
    for (let i = 0; i < n; i++) {
      g.save();
      g.rotate((i - 2.5) * 0.17 * (k === 0 ? 1 : 0.8));
      const len = (30 - Math.abs(i - 2) * 3) * (k === 0 ? 1 : 0.8);
      feather(g, len, dark ? 3 : 3.8, c1, c2);
      g.restore();
    }
    g.restore();
  }
}

function adornBack(g: Ctx, f: FormDef, t: number, bob: number) {
  switch (f.adorn) {
    case 'wings_gold':
    case 'wings_dark':
      wings(g, f, t, bob);
      break;
    case 'shadow': {
      for (let i = 0; i < 4; i++) {
        const x = -9 - i * 5 - Math.sin(t * 5 + i) * 1.5;
        const y = -20 - bob + Math.sin(t * 4 + i * 1.7) * 4;
        g.fillStyle = `rgba(20,8,30,${0.38 - i * 0.07})`;
        ell(g, x, y, 8 - i, 10 - i * 1.4);
        g.fill();
      }
      break;
    }
    default:
      break;
  }
}

function adornFront(g: Ctx, f: FormDef, t: number, bob: number) {
  const p = f.palette;
  const hy = -36.5 - bob;
  switch (f.adorn) {
    case 'halo': {
      g.globalCompositeOperation = 'lighter';
      drawGlow(g, p.glow, 0, hy - 17, 20, 0.5);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      g.strokeStyle = OUT; g.lineWidth = 4.2;
      ell(g, 0, hy - 17, 10, 3.2); g.stroke();
      g.strokeStyle = p.accent; g.lineWidth = 2.4;
      ell(g, 0, hy - 17, 10, 3.2); g.stroke();
      g.strokeStyle = '#fff'; g.lineWidth = 0.8;
      ell(g, 0, hy - 17.4, 9.6, 2.9); g.stroke();
      break;
    }
    case 'horns': {
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(s * 7, hy - 11);
        g.quadraticCurveTo(s * 15, hy - 12, s * 14.5, hy - 24);
        g.quadraticCurveTo(s * 10.5, hy - 17, s * 4, hy - 13);
        g.closePath();
        shape(g, lg(g, s * 4, hy - 12, s * 14, hy - 24, '#f4ead0', '#a8946a'), 1.6);
      }
      break;
    }
    case 'flames': {
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const bx = -10 + i * 5.2;
        const by = -27 - bob + (i % 2) * 2;
        const h = 9 + Math.sin(t * 11 + i * 1.9) * 3.5;
        const w = 3.1;
        g.beginPath();
        g.moveTo(bx - w, by);
        g.quadraticCurveTo(bx - w * 0.9, by - h * 0.6, bx + Math.sin(t * 9 + i) * 1.5, by - h);
        g.quadraticCurveTo(bx + w * 0.9, by - h * 0.6, bx + w, by);
        g.closePath();
        g.fillStyle = rgba(i % 2 ? '#ffb347' : '#ff6a1a', 0.75);
        g.fill();
        g.fillStyle = 'rgba(255,240,170,0.7)';
        g.beginPath();
        g.ellipse(bx, by - h * 0.28, w * 0.4, h * 0.25, 0, 0, Math.PI * 2);
        g.fill();
      }
      drawGlow(g, '#ff7a2f', 0, -26 - bob, 26, 0.35);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      break;
    }
    case 'runes':
    case 'feather': {
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const a = t * 2.1 + i * 2.094;
        const x = Math.cos(a) * 19;
        const y = -24 - bob + Math.sin(a) * 6.5 - 4;
        drawGlow(g, p.glow, x, y, 9, 0.7);
        g.globalAlpha = 1;
        g.save();
        g.translate(x, y);
        if (f.adorn === 'runes') {
          g.rotate(a);
          g.fillStyle = p.accent;
          g.beginPath(); g.moveTo(0, -3.4); g.lineTo(2.3, 0); g.lineTo(0, 3.4); g.lineTo(-2.3, 0); g.closePath(); g.fill();
          g.fillStyle = '#fff';
          g.fillRect(-0.5, -1.4, 1, 2.8);
        } else {
          g.rotate(a * 1.3);
          g.fillStyle = p.accent;
          g.beginPath(); g.ellipse(0, 0, 4.4, 1.9, 0, 0, Math.PI * 2); g.fill();
          g.strokeStyle = '#fff'; g.lineWidth = 0.7;
          g.beginPath(); g.moveTo(-4, 0); g.lineTo(4, 0); g.stroke();
        }
        g.restore();
      }
      g.globalCompositeOperation = 'source-over';
      break;
    }
    case 'wisps': {
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const a = t * 1.8 + i * 2.094;
        const x = Math.cos(a) * 20;
        const y = -26 - bob + Math.sin(a) * 7 - 4 + Math.sin(t * 3 + i) * 3;
        drawGlow(g, p.glow, x, y, 10, 0.85);
        drawGlow(g, '#ffffff', x, y, 4, 0.9);
        for (let k = 1; k <= 4; k++) {
          const a2 = a - k * 0.22;
          drawGlow(g, p.glow, Math.cos(a2) * 20, -26 - bob + Math.sin(a2) * 7 - 4, 6 - k, 0.4 - k * 0.07);
        }
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      break;
    }
    case 'shadow': {
      g.globalCompositeOperation = 'lighter';
      drawGlow(g, p.glow, 3.4, hy + 1, 6, 0.9);
      drawGlow(g, p.glow, 8, hy + 1, 6, 0.9);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      break;
    }
    default:
      break;
  }
}

function aura(g: Ctx, f: FormDef, t: number) {
  const p = f.palette;
  g.save();
  g.scale(1, 0.38);
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, p.glow, 0, 0, 46, 0.5);
  g.globalAlpha = 1;
  g.setLineDash([7, 6]);
  g.lineDashOffset = -t * 24;
  g.strokeStyle = rgba(p.glow, 0.85);
  g.lineWidth = 2.4;
  circle(g, 0, 0, 22); g.stroke();
  g.lineDashOffset = t * 30;
  g.strokeStyle = rgba(p.accent, 0.6);
  g.lineWidth = 1.8;
  circle(g, 0, 0, 29); g.stroke();
  g.restore();
}

// Bitmap hero sprite (art pack), anchored at the feet like the procedural figure.
function drawHeroBitmap(g: Ctx, img: HTMLImageElement, form: FormDef, t: number, o: CharOpts) {
  const moving = o.moving;
  const walk = t * 14;
  const bob = moving ? Math.abs(Math.sin(walk)) * 2.2 : Math.sin(t * 2.6) * 0.9 + 0.9;
  const cast = o.cast || 0;
  const H = 60;
  const W = (img.width / img.height) * H;
  g.save();
  if (o.alpha !== undefined) g.globalAlpha = o.alpha;
  if (o.scale) g.scale(o.scale, o.scale);
  g.scale(o.face, 1);
  if (form.tier === 1) aura(g, form, t);
  // idle breathing + run lean — keeps motion alive between frames
  if (moving) g.rotate(Math.sin(walk) * 0.03);
  else g.scale(1, 1 + Math.sin(t * 2.4) * 0.016);
  g.translate(cast * 3, -bob);
  if (cast > 0) g.rotate(-0.05 * cast);
  if ((o.gearTier ?? -1) >= 3) drawGlow(g, o.gearTier === 4 ? '#ffe9a0' : '#ffd45e', 0, -28, 25, 0.14);
  g.drawImage(img, -W / 2, -H + 2, W, H);
  g.restore();
}

export function drawCharacter(g: Ctx, form: FormDef, t: number, o: CharOpts) {
  // tiered sprite first (graphics-pack style: class x gear tier), then base art
  const bmp =
    (o.gearTier != null ? art(`form_${form.id}_t${Math.max(0, Math.min(4, Math.round(o.gearTier)))}`) : null) ||
    art('form_' + form.id) || art('hero_' + form.cls);
  if (bmp) {
    drawHeroBitmap(g, bmp, form, t, o);
  } else {
    const moving = o.moving;
    const walk = t * 14;
    const bob = moving ? Math.abs(Math.sin(walk)) * 2.4 : Math.sin(t * 2.6) * 0.9 + 0.9;
    const sw = moving ? Math.sin(walk) : 0;
    const blink = t % 3.6 > 3.48;
    const cast = o.cast || 0;
    g.save();
    if (o.alpha !== undefined) g.globalAlpha = o.alpha;
    if (o.scale) g.scale(o.scale, o.scale);
    g.scale(o.face, 1);
    if (form.tier === 1) aura(g, form, t);
    adornBack(g, form, t, bob);
    switch (form.cls) {
      case 'squire': squire(g, form, t, bob, sw, moving, cast, blink); break;
      case 'mage': mage(g, form, t, bob, sw, moving, cast, blink); break;
      case 'thief': thief(g, form, t, bob, sw, moving, cast, blink); break;
      case 'archer': archer(g, form, t, bob, sw, moving, cast, blink); break;
      case 'priest': priest(g, form, t, bob, sw, moving, cast, blink); break;
    }
    adornFront(g, form, t, bob);
    if (o.gearTier != null) drawTierArmor(g, o.gearTier, t, o);
    g.restore();
  }
  if (o.weapon) drawHeld(g, o.weapon, o.weaponBase ?? '', t, o, WEAPON_ANCHOR[form.cls] ?? null);
}
