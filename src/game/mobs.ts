// Pre-rendered enemy sprites (2 animation frames + white hit-flash variants)
import { Ctx, OUT, circle, darken, drawGlow, ell, lg, lighten, makeCanvas, rg, rgba, rr, shape } from './art';
import { art, onArt } from './art-assets';

export interface MobSprite {
  frames: HTMLCanvasElement[];
  flash: HTMLCanvasElement[];
  size: number;
}
export const mobs: Record<string, MobSprite> = {};

type Fn = (g: Ctx, r: number, f: number) => void;

function bat(g: Ctx, r: number, f: number, c1 = '#7a45b8', c2 = '#2e1450', c3 = '#8d57c9', eye = '#ff3a55') {
  const up = f === 0 ? 1 : -0.4;
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    g.beginPath();
    g.moveTo(r * 0.35, -r * 0.25);
    g.quadraticCurveTo(r * 1.2, -r * (0.9 + up * 0.9), r * 2.25, -r * (0.35 + up * 1.15));
    g.quadraticCurveTo(r * 2.0, -r * (0.05 + up * 0.45), r * 1.72, r * (0.2 - up * 0.1));
    g.quadraticCurveTo(r * 1.5, -r * (0.05 + up * 0.15), r * 1.2, r * (0.52 - up * 0.1));
    g.quadraticCurveTo(r * 0.95, r * 0.1, r * 0.6, r * 0.55);
    g.closePath();
    shape(g, lg(g, r * 0.4, -r * 1.5, r * 2, r * 0.5, c1, c2), Math.max(1.4, r * 0.12));
    g.strokeStyle = 'rgba(20,6,40,0.7)';
    g.lineWidth = Math.max(1, r * 0.08);
    g.beginPath();
    g.moveTo(r * 0.4, -r * 0.2); g.lineTo(r * 2.25, -r * (0.35 + up * 1.15));
    g.moveTo(r * 0.5, -r * 0.1); g.lineTo(r * 1.72, r * (0.2 - up * 0.1));
    g.moveTo(r * 0.55, 0); g.lineTo(r * 1.2, r * (0.52 - up * 0.1));
    g.stroke();
    g.restore();
  }
  // ears
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * r * 0.15, -r * 0.7); g.lineTo(s * r * 0.5, -r * 1.25); g.lineTo(s * r * 0.55, -r * 0.55);
    g.closePath();
    shape(g, darken(c2, 0.15), Math.max(1.2, r * 0.1));
  }
  ell(g, 0, 0, r * 0.62, r * 0.72);
  shape(g, rg(g, 0, 0, 1, r * 0.8, lighten(c3, 0.1), darken(c3, 0.45), -r * 0.2, -r * 0.3), Math.max(1.4, r * 0.12));
  g.fillStyle = eye;
  circle(g, -r * 0.24, -r * 0.14, r * 0.17); g.fill();
  circle(g, r * 0.24, -r * 0.14, r * 0.17); g.fill();
  g.fillStyle = '#fff';
  circle(g, -r * 0.22, -r * 0.17, r * 0.06); g.fill();
  circle(g, r * 0.26, -r * 0.17, r * 0.06); g.fill();
  g.fillStyle = '#fff';
  g.beginPath(); g.moveTo(-r * 0.2, r * 0.2); g.lineTo(-r * 0.1, r * 0.4); g.lineTo(0, r * 0.2); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(0, r * 0.2); g.lineTo(r * 0.1, r * 0.4); g.lineTo(r * 0.2, r * 0.2); g.closePath(); g.fill();
}

function slimeBody(g: Ctx, r: number, f: number, col: string, king: boolean) {
  const sq = f ? 0.88 : 1;
  const w = r * 1.12 * (2 - sq);
  const h = r * 0.98 * sq;
  const lw = Math.max(1.5, r * 0.09);
  g.beginPath();
  g.moveTo(-w, r * 0.7);
  g.bezierCurveTo(-w * 1.08, -h * 0.25, -w * 0.62, -h * 1.05, 0, -h);
  g.bezierCurveTo(w * 0.62, -h * 1.05, w * 1.08, -h * 0.25, w, r * 0.7);
  g.quadraticCurveTo(w * 0.5, r * 0.98, 0, r * 0.9);
  g.quadraticCurveTo(-w * 0.5, r * 0.98, -w, r * 0.7);
  g.closePath();
  shape(g, rg(g, 0, 0, 1, r * 1.5, lighten(col, 0.45), darken(col, 0.3), -r * 0.3, -r * 0.5), lw, darken(col, 0.7));
  g.fillStyle = rgba(lighten(col, 0.6), 0.3);
  ell(g, 0, r * 0.35, w * 0.7, h * 0.35); g.fill();
  // bubbles
  g.fillStyle = 'rgba(255,255,255,0.35)';
  circle(g, w * 0.4, r * 0.3, r * 0.1); g.fill();
  circle(g, -w * 0.15, r * 0.5, r * 0.07); g.fill();
  circle(g, w * 0.55, -h * 0.1, r * 0.06); g.fill();
  // eyes
  const ey = -h * 0.12;
  for (const s of [-1, 1]) {
    circle(g, s * w * 0.36, ey, r * 0.22);
    shape(g, '#fff', lw * 0.6, darken(col, 0.7));
    g.fillStyle = '#10201a';
    circle(g, s * w * 0.36 + r * 0.04, ey + r * 0.03, r * 0.11); g.fill();
    g.fillStyle = '#fff';
    circle(g, s * w * 0.36 + r * 0.07, ey - r * 0.02, r * 0.04); g.fill();
  }
  g.strokeStyle = darken(col, 0.7);
  g.lineWidth = lw * 0.7;
  g.beginPath(); g.arc(0, ey + r * 0.3, r * 0.17, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
  // gloss
  g.fillStyle = 'rgba(255,255,255,0.6)';
  ell(g, -w * 0.45, -h * 0.6, r * 0.24, r * 0.12, -0.7); g.fill();
  if (king) {
    // crown
    const cy = -h * 0.92;
    g.beginPath();
    g.moveTo(-r * 0.5, cy + r * 0.05);
    g.lineTo(-r * 0.55, cy - r * 0.5); g.lineTo(-r * 0.25, cy - r * 0.2); g.lineTo(0, cy - r * 0.62);
    g.lineTo(r * 0.25, cy - r * 0.2); g.lineTo(r * 0.55, cy - r * 0.5); g.lineTo(r * 0.5, cy + r * 0.05);
    g.closePath();
    shape(g, lg(g, 0, cy - r * 0.6, 0, cy + r * 0.05, '#fff3a0', '#d8940f'), lw, '#5a3a06');
    g.fillStyle = '#ff3a6a';
    circle(g, 0, cy - r * 0.18, r * 0.09); g.fill();
    g.fillStyle = '#4cc9ff';
    circle(g, -r * 0.3, cy - r * 0.1, r * 0.06); g.fill();
    circle(g, r * 0.3, cy - r * 0.1, r * 0.06); g.fill();
  }
}
const slime: Fn = (g, r, f) => slimeBody(g, r, f, '#4fd45c', false);
const slimeking: Fn = (g, r, f) => slimeBody(g, r, f, '#43c6a0', true);

function skeleton(g: Ctx, r: number, f: number) {
  const lw = Math.max(1.3, r * 0.1);
  const bone = '#ece6d2';
  g.lineCap = 'round';
  // legs
  for (const s of [-1, 1]) {
    const off = (f ? s : -s) * r * 0.2;
    g.strokeStyle = OUT; g.lineWidth = r * 0.3;
    g.beginPath(); g.moveTo(s * r * 0.22, r * 0.5); g.lineTo(s * r * 0.22 + off, r * 1.0); g.stroke();
    g.strokeStyle = bone; g.lineWidth = r * 0.16;
    g.beginPath(); g.moveTo(s * r * 0.22, r * 0.5); g.lineTo(s * r * 0.22 + off, r * 1.0); g.stroke();
  }
  // sword arm
  g.strokeStyle = OUT; g.lineWidth = r * 0.28;
  g.beginPath(); g.moveTo(r * 0.45, -r * 0.05); g.lineTo(r * 0.95, r * (0.2 + (f ? 0.15 : 0))); g.stroke();
  g.strokeStyle = bone; g.lineWidth = r * 0.14;
  g.beginPath(); g.moveTo(r * 0.45, -r * 0.05); g.lineTo(r * 0.95, r * (0.2 + (f ? 0.15 : 0))); g.stroke();
  g.save();
  g.translate(r * 0.95, r * (0.2 + (f ? 0.15 : 0)));
  g.rotate(-0.3);
  g.beginPath(); g.moveTo(-r * 0.1, 0); g.lineTo(-r * 0.1, -r * 1.0); g.lineTo(0, -r * 1.25); g.lineTo(r * 0.1, -r * 1.0); g.lineTo(r * 0.1, 0); g.closePath();
  shape(g, lg(g, -r * 0.1, 0, r * 0.1, 0, '#b9b2a8', '#6a625a'), lw);
  g.restore();
  // ribcage
  rr(g, -r * 0.5, -r * 0.2, r, r * 0.8, r * 0.28);
  shape(g, lg(g, 0, -r * 0.2, 0, r * 0.6, '#d8d2bd', '#8b856f'), lw);
  g.strokeStyle = '#2a2430'; g.lineWidth = Math.max(1, r * 0.09);
  for (let i = 0; i < 3; i++) {
    g.beginPath(); g.moveTo(-r * 0.4, r * (0.0 + i * 0.2)); g.lineTo(r * 0.4, r * (0.0 + i * 0.2)); g.stroke();
  }
  g.beginPath(); g.moveTo(0, -r * 0.2); g.lineTo(0, r * 0.6); g.stroke();
  // skull
  circle(g, 0, -r * 0.62, r * 0.58);
  shape(g, rg(g, 0, -r * 0.62, 1, r * 0.7, '#fffbe8', '#c9c2a6', -r * 0.2, -r * 0.2), lw);
  rr(g, -r * 0.3, -r * 0.2, r * 0.6, r * 0.28, r * 0.08);
  shape(g, '#e6dfc6', lw * 0.8);
  g.fillStyle = '#17101c';
  circle(g, -r * 0.22, -r * 0.64, r * 0.17); g.fill();
  circle(g, r * 0.22, -r * 0.64, r * 0.17); g.fill();
  g.fillStyle = '#ff7a2a';
  circle(g, -r * 0.2, -r * 0.62, r * 0.07); g.fill();
  circle(g, r * 0.24, -r * 0.62, r * 0.07); g.fill();
  g.strokeStyle = '#17101c'; g.lineWidth = lw * 0.6;
  for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(i * r * 0.14, -r * 0.2); g.lineTo(i * r * 0.14, -r * 0.1); g.stroke(); }
  g.fillStyle = '#17101c';
  g.beginPath(); g.moveTo(0, -r * 0.45); g.lineTo(-r * 0.06, -r * 0.34); g.lineTo(r * 0.06, -r * 0.34); g.closePath(); g.fill();
}

function ghost(g: Ctx, r: number, f: number) {
  const lw = Math.max(1.4, r * 0.1);
  g.beginPath();
  g.arc(0, -r * 0.1, r * 0.95, Math.PI, 0);
  g.lineTo(r * 0.95, r * 0.8);
  const n = 4;
  for (let i = 0; i < n; i++) {
    const x0 = r * 0.95 - (i * 2 * r * 0.95) / n;
    const x1 = r * 0.95 - ((i + 1) * 2 * r * 0.95) / n;
    const dip = (i + f) % 2 ? r * 1.25 : r * 0.82;
    g.quadraticCurveTo((x0 + x1) / 2, dip, x1, r * 0.8);
  }
  g.closePath();
  shape(g, lg(g, 0, -r, 0, r * 1.2, '#f6fdff', 'rgba(130,200,255,0.75)'), lw, '#4a6a99');
  // arms
  for (const s of [-1, 1]) {
    ell(g, s * r * 1.0, r * (0.25 + (f ? 0.1 : 0)), r * 0.22, r * 0.4, s * 0.4);
    shape(g, 'rgba(200,235,255,0.9)', lw * 0.8, '#4a6a99');
  }
  g.fillStyle = '#15233a';
  ell(g, -r * 0.35, -r * 0.2, r * 0.2, r * 0.3); g.fill();
  ell(g, r * 0.35, -r * 0.2, r * 0.2, r * 0.3); g.fill();
  g.fillStyle = '#9fe8ff';
  circle(g, -r * 0.33, -r * 0.28, r * 0.07); g.fill();
  circle(g, r * 0.37, -r * 0.28, r * 0.07); g.fill();
  g.fillStyle = '#15233a';
  ell(g, 0, r * 0.28, r * 0.15, r * 0.24); g.fill();
}

function cultist(g: Ctx, r: number, f: number) {
  const lw = Math.max(1.4, r * 0.1);
  g.beginPath();
  g.moveTo(-r * 0.5, -r * 0.2);
  g.quadraticCurveTo(-r * 0.9, r * 0.5, -r * 1.0, r * 0.95);
  const n = 3;
  for (let i = 0; i < n; i++) {
    const x0 = -r + (i * 2 * r) / n, x1 = -r + ((i + 1) * 2 * r) / n;
    g.quadraticCurveTo((x0 + x1) / 2, r * (1.12 + ((i + f) % 2 ? 0.08 : -0.08)), x1, r * 0.95);
  }
  g.quadraticCurveTo(r * 0.9, r * 0.5, r * 0.5, -r * 0.2);
  g.closePath();
  shape(g, lg(g, -r, -r * 0.3, r, r, '#6a3a9a', '#1f0e38'), lw);
  g.strokeStyle = '#d9a63a'; g.lineWidth = lw * 0.9;
  g.beginPath(); g.moveTo(0, -r * 0.1); g.lineTo(0, r * 0.95); g.stroke();
  // hood
  g.beginPath();
  g.moveTo(-r * 0.7, -r * 0.1);
  g.quadraticCurveTo(-r * 0.75, -r * 1.2, 0, -r * 1.45);
  g.quadraticCurveTo(r * 0.75, -r * 1.2, r * 0.7, -r * 0.1);
  g.quadraticCurveTo(0, r * 0.15, -r * 0.7, -r * 0.1);
  g.closePath();
  shape(g, lg(g, -r * 0.7, -r * 1.4, r * 0.7, 0, '#7a45ac', '#2a1250'), lw);
  g.fillStyle = '#0a0410';
  ell(g, 0, -r * 0.6, r * 0.42, r * 0.5); g.fill();
  g.fillStyle = '#ff3a3a';
  circle(g, -r * 0.18, -r * 0.62, r * 0.09); g.fill();
  circle(g, r * 0.18, -r * 0.62, r * 0.09); g.fill();
  // staff + orb
  g.strokeStyle = OUT; g.lineWidth = r * 0.22;
  g.beginPath(); g.moveTo(r * 0.95, r * 0.9); g.lineTo(r * 0.95, -r * 0.9); g.stroke();
  g.strokeStyle = '#6a4a2a'; g.lineWidth = r * 0.12;
  g.beginPath(); g.moveTo(r * 0.95, r * 0.9); g.lineTo(r * 0.95, -r * 0.9); g.stroke();
  circle(g, r * 0.95, -r * 1.05, r * 0.26);
  shape(g, rg(g, r * 0.95, -r * 1.05, 0.5, r * 0.28, '#ffd0d0', '#d01a3a', -2, -2), lw * 0.8, '#400010');
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, '#ff3a5a', r * 0.95, -r * 1.05, r * 0.9, 0.7);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  circle(g, r * 0.7, r * 0.1, r * 0.2);
  shape(g, '#d8b090', lw * 0.8);
}

function orc(g: Ctx, r: number, f: number) {
  const lw = Math.max(1.5, r * 0.08);
  const skin = '#6a9a46';
  for (const s of [-1, 1]) {
    const off = (f ? s : -s) * r * 0.12;
    rr(g, s * r * 0.38 - r * 0.22 + off, r * 0.4, r * 0.44, r * 0.6, r * 0.14);
    shape(g, darken(skin, 0.35), lw);
  }
  // club
  g.save();
  g.translate(r * 1.0, r * 0.15);
  g.rotate(-0.5 + (f ? 0.15 : 0));
  rr(g, -r * 0.14, -r * 1.2, r * 0.28, r * 1.5, r * 0.1);
  shape(g, lg(g, -r * 0.14, 0, r * 0.14, 0, '#9a6a3a', '#5a3a1e'), lw);
  g.beginPath(); g.ellipse(0, -r * 1.2, r * 0.3, r * 0.42, 0, 0, Math.PI * 2);
  shape(g, lg(g, -r * 0.3, -r * 1.5, r * 0.3, -r * 0.9, '#a8764a', '#5a3a1e'), lw);
  g.fillStyle = '#cfd4d8';
  for (const [x, y] of [[-0.3, -1.3], [0.3, -1.2], [0, -1.62], [0, -0.82]]) {
    g.beginPath(); g.moveTo(x * r - r * 0.07, y * r); g.lineTo(x * r + (x || 0.05) * r * 0.5, y * r + (y + 1.2) * r * 0.2); g.lineTo(x * r + r * 0.07, y * r); g.closePath(); g.fill();
  }
  g.restore();
  // body
  ell(g, 0, r * 0.1, r * 0.95, r * 0.85);
  shape(g, rg(g, 0, 0, 1, r * 1.2, lighten(skin, 0.3), darken(skin, 0.35), -r * 0.3, -r * 0.4), lw);
  // armor
  g.beginPath(); g.moveTo(-r * 0.85, -r * 0.1); g.lineTo(r * 0.85, -r * 0.1); g.lineTo(r * 0.7, r * 0.55); g.lineTo(-r * 0.7, r * 0.55); g.closePath();
  shape(g, lg(g, 0, -r * 0.1, 0, r * 0.55, '#8a5a34', '#4a2c18'), lw);
  g.strokeStyle = '#2a1a0e'; g.lineWidth = lw * 0.8;
  g.beginPath(); g.moveTo(-r * 0.4, -r * 0.1); g.lineTo(-r * 0.3, r * 0.55); g.moveTo(r * 0.4, -r * 0.1); g.lineTo(r * 0.3, r * 0.55); g.stroke();
  g.fillStyle = '#c9ccd2';
  circle(g, -r * 0.7, -r * 0.05, r * 0.1); g.fill();
  circle(g, r * 0.7, -r * 0.05, r * 0.1); g.fill();
  // head
  ell(g, 0, -r * 0.62, r * 0.6, r * 0.5);
  shape(g, rg(g, 0, -r * 0.6, 1, r * 0.7, lighten(skin, 0.35), darken(skin, 0.2), -r * 0.2, -r * 0.2), lw);
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(s * r * 0.55, -r * 0.7); g.lineTo(s * r * 0.95, -r * 0.95); g.lineTo(s * r * 0.6, -r * 0.45); g.closePath();
    shape(g, skin, lw * 0.8);
  }
  g.fillStyle = '#ffe14a';
  circle(g, -r * 0.24, -r * 0.7, r * 0.12); g.fill();
  circle(g, r * 0.24, -r * 0.7, r * 0.12); g.fill();
  g.fillStyle = '#b01020';
  circle(g, -r * 0.24, -r * 0.7, r * 0.06); g.fill();
  circle(g, r * 0.24, -r * 0.7, r * 0.06); g.fill();
  g.strokeStyle = '#1a2a0e'; g.lineWidth = lw * 1.2;
  g.beginPath(); g.moveTo(-r * 0.4, -r * 0.88); g.lineTo(-r * 0.1, -r * 0.78); g.moveTo(r * 0.4, -r * 0.88); g.lineTo(r * 0.1, -r * 0.78); g.stroke();
  g.fillStyle = '#2a1018';
  rr(g, -r * 0.3, -r * 0.42, r * 0.6, r * 0.2, r * 0.06); g.fill();
  g.fillStyle = '#fff6d8';
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(s * r * 0.22, -r * 0.4); g.lineTo(s * r * 0.3, -r * 0.82 + r * 0.3); g.lineTo(s * r * 0.12, -r * 0.4); g.closePath(); g.fill();
    g.strokeStyle = OUT; g.lineWidth = lw * 0.5; g.stroke();
  }
  circle(g, -r * 0.95, r * 0.2, r * 0.22);
  shape(g, skin, lw);
}

function imp(g: Ctx, r: number, f: number) {
  const lw = Math.max(1.3, r * 0.1);
  const red = '#d9342e';
  // wings
  for (const s of [-1, 1]) {
    g.save(); g.scale(s, 1);
    const up = f ? -0.3 : 0.7;
    g.beginPath();
    g.moveTo(r * 0.3, -r * 0.2);
    g.quadraticCurveTo(r * 1.3, -r * (1.1 + up), r * 1.9, -r * (0.5 + up * 0.9));
    g.quadraticCurveTo(r * 1.5, -r * (0.3 + up * 0.3), r * 1.5, r * 0.1);
    g.quadraticCurveTo(r * 1.0, -r * 0.05, r * 0.4, r * 0.4);
    g.closePath();
    shape(g, lg(g, r * 0.4, -r, r * 1.8, r * 0.3, '#ff7a3a', '#7a1010'), lw);
    g.restore();
  }
  // tail
  g.strokeStyle = OUT; g.lineWidth = r * 0.3;
  g.beginPath(); g.moveTo(-r * 0.3, r * 0.6); g.quadraticCurveTo(-r * 1.3, r * (0.9 + (f ? 0.2 : -0.1)), -r * 1.2, r * 0.1); g.stroke();
  g.strokeStyle = red; g.lineWidth = r * 0.16;
  g.beginPath(); g.moveTo(-r * 0.3, r * 0.6); g.quadraticCurveTo(-r * 1.3, r * (0.9 + (f ? 0.2 : -0.1)), -r * 1.2, r * 0.1); g.stroke();
  g.beginPath(); g.moveTo(-r * 1.2, -r * 0.1); g.lineTo(-r * 1.45, r * 0.3); g.lineTo(-r * 0.95, r * 0.3); g.closePath();
  shape(g, '#ff9a2a', lw * 0.8);
  // legs
  for (const s of [-1, 1]) {
    const off = (f ? s : -s) * r * 0.12;
    rr(g, s * r * 0.3 - r * 0.15 + off, r * 0.5, r * 0.3, r * 0.5, r * 0.1);
    shape(g, darken(red, 0.3), lw);
  }
  ell(g, 0, r * 0.2, r * 0.6, r * 0.65);
  shape(g, rg(g, 0, 0, 1, r, lighten(red, 0.35), darken(red, 0.35), -r * 0.2, -r * 0.3), lw);
  // head
  circle(g, 0, -r * 0.6, r * 0.62);
  shape(g, rg(g, 0, -r * 0.6, 1, r * 0.8, lighten(red, 0.4), darken(red, 0.2), -r * 0.2, -r * 0.2), lw);
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(s * r * 0.35, -r * 1.05); g.lineTo(s * r * 0.6, -r * 1.65); g.lineTo(s * r * 0.15, -r * 1.15); g.closePath();
    shape(g, '#f0e4c8', lw * 0.8);
    g.beginPath(); g.moveTo(s * r * 0.55, -r * 0.7); g.lineTo(s * r * 1.05, -r * 0.95); g.lineTo(s * r * 0.55, -r * 0.45); g.closePath();
    shape(g, red, lw * 0.8);
  }
  g.fillStyle = '#ffe94a';
  ell(g, -r * 0.24, -r * 0.65, r * 0.16, r * 0.2); g.fill();
  ell(g, r * 0.24, -r * 0.65, r * 0.16, r * 0.2); g.fill();
  g.fillStyle = '#200';
  ell(g, -r * 0.24, -r * 0.65, r * 0.05, r * 0.14); g.fill();
  ell(g, r * 0.24, -r * 0.65, r * 0.05, r * 0.14); g.fill();
  g.fillStyle = '#2a0808';
  g.beginPath(); g.arc(0, -r * 0.4, r * 0.28, 0, Math.PI); g.closePath(); g.fill();
  g.fillStyle = '#fff';
  g.beginPath(); g.moveTo(-r * 0.2, -r * 0.4); g.lineTo(-r * 0.12, -r * 0.2); g.lineTo(-r * 0.04, -r * 0.4); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(r * 0.04, -r * 0.4); g.lineTo(r * 0.12, -r * 0.2); g.lineTo(r * 0.2, -r * 0.4); g.closePath(); g.fill();
}

function golem(g: Ctx, r: number, f: number, stone = '#8b8f98', glow = '#44e8ff') {
  const lw = Math.max(1.8, r * 0.07);
  const blk = (x: number, y: number, w: number, h: number, rad: number) => {
    rr(g, x, y, w, h, rad);
    shape(g, lg(g, x, y, x + w, y + h, lighten(stone, 0.3), darken(stone, 0.4)), lw);
  };
  // legs
  blk(-r * 0.62, r * 0.35, r * 0.5, r * 0.65, r * 0.12);
  blk(r * 0.12, r * 0.35, r * 0.5, r * 0.65, r * 0.12);
  // arms
  const sw = f ? r * 0.12 : -r * 0.05;
  blk(-r * 1.25, -r * 0.4 + sw, r * 0.5, r * 0.95, r * 0.15);
  blk(r * 0.75, -r * 0.4 - sw, r * 0.5, r * 0.95, r * 0.15);
  blk(-r * 1.35, r * 0.4 + sw, r * 0.7, r * 0.55, r * 0.18);
  blk(r * 0.65, r * 0.4 - sw, r * 0.7, r * 0.55, r * 0.18);
  // torso
  blk(-r * 0.8, -r * 0.55, r * 1.6, r * 1.1, r * 0.2);
  // cracks glow
  g.strokeStyle = glow; g.lineWidth = lw * 1.1; g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-r * 0.3, -r * 0.4); g.lineTo(-r * 0.15, -r * 0.1); g.lineTo(-r * 0.4, r * 0.15); g.lineTo(-r * 0.25, r * 0.45);
  g.moveTo(r * 0.35, -r * 0.35); g.lineTo(r * 0.2, -r * 0.05); g.lineTo(r * 0.45, r * 0.25);
  g.stroke();
  g.fillStyle = 'rgba(90,150,80,0.65)';
  ell(g, -r * 0.5, -r * 0.5, r * 0.3, r * 0.1); g.fill();
  ell(g, r * 0.5, r * 0.02, r * 0.2, r * 0.07); g.fill();
  // head
  blk(-r * 0.42, -r * 1.12, r * 0.84, r * 0.66, r * 0.14);
  g.fillStyle = glow;
  rr(g, -r * 0.3, -r * 0.92, r * 0.22, r * 0.12, 2); g.fill();
  rr(g, r * 0.08, -r * 0.92, r * 0.22, r * 0.12, 2); g.fill();
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, glow, -r * 0.19, -r * 0.86, r * 0.35, 0.8);
  drawGlow(g, glow, r * 0.19, -r * 0.86, r * 0.35, 0.8);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

function colossus(g: Ctx, r: number, f: number) {
  const lw = Math.max(2, r * 0.05);
  const bone = '#e6dfc4';
  const bw = (f ? 1 : -1) * r * 0.04;
  // arms
  for (const s of [-1, 1]) {
    g.strokeStyle = OUT; g.lineWidth = r * 0.34; g.lineCap = 'round';
    g.beginPath(); g.moveTo(s * r * 0.7, -r * 0.35); g.quadraticCurveTo(s * r * 1.25, r * 0.0, s * r * 1.1, r * (0.65 + bw)); g.stroke();
    g.strokeStyle = bone; g.lineWidth = r * 0.22;
    g.beginPath(); g.moveTo(s * r * 0.7, -r * 0.35); g.quadraticCurveTo(s * r * 1.25, r * 0.0, s * r * 1.1, r * (0.65 + bw)); g.stroke();
    // fist
    circle(g, s * r * 1.1, r * (0.75 + bw), r * 0.3);
    shape(g, rg(g, s * r * 1.1, r * 0.75, 1, r * 0.35, '#fffbe8', '#a8a088', -4, -4), lw);
    g.strokeStyle = OUT; g.lineWidth = lw * 0.8;
    for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(s * r * (1.1 + i * 0.1), r * 0.9); g.lineTo(s * r * (1.1 + i * 0.1), r * 1.0); g.stroke(); }
    // shoulder plate spike
    g.beginPath(); g.moveTo(s * r * 0.5, -r * 0.5); g.lineTo(s * r * 0.95, -r * 0.95); g.lineTo(s * r * 0.95, -r * 0.35); g.closePath();
    shape(g, lg(g, s * r * 0.5, -r, s * r * 0.95, -r * 0.3, '#fffbe8', '#8f8870'), lw);
  }
  // ribcage / torso
  g.beginPath();
  g.moveTo(-r * 0.7, -r * 0.45);
  g.quadraticCurveTo(-r * 0.85, r * 0.3, -r * 0.35, r * 0.9);
  g.lineTo(r * 0.35, r * 0.9);
  g.quadraticCurveTo(r * 0.85, r * 0.3, r * 0.7, -r * 0.45);
  g.closePath();
  shape(g, lg(g, 0, -r * 0.45, 0, r * 0.9, '#d8d2bd', '#6e684f'), lw);
  g.fillStyle = '#16101c';
  for (let i = 0; i < 4; i++) {
    const y = -r * 0.25 + i * r * 0.28, w = r * (0.55 - i * 0.07);
    rr(g, -w, y, w * 2, r * 0.13, r * 0.06); g.fill();
  }
  g.strokeStyle = bone; g.lineWidth = r * 0.1;
  g.beginPath(); g.moveTo(0, -r * 0.4); g.lineTo(0, r * 0.85); g.stroke();
  // glowing heart
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, '#60ff80', 0, r * 0.15, r * 0.5, 0.75);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  // skull
  const sy = -r * 0.82;
  g.beginPath();
  g.moveTo(-r * 0.62, sy + r * 0.1);
  g.quadraticCurveTo(-r * 0.7, sy - r * 0.7, 0, sy - r * 0.72);
  g.quadraticCurveTo(r * 0.7, sy - r * 0.7, r * 0.62, sy + r * 0.1);
  g.lineTo(r * 0.4, sy + r * 0.42); g.lineTo(-r * 0.4, sy + r * 0.42);
  g.closePath();
  shape(g, rg(g, 0, sy, 1, r * 0.9, '#fffbe8', '#b4ac90', -r * 0.2, -r * 0.3), lw);
  // horns
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(s * r * 0.5, sy - r * 0.4); g.quadraticCurveTo(s * r * 0.95, sy - r * 0.5, s * r * 0.9, sy - r * 1.05); g.quadraticCurveTo(s * r * 0.7, sy - r * 0.6, s * r * 0.3, sy - r * 0.55); g.closePath();
    shape(g, lg(g, 0, sy - r, 0, sy, '#fffbe8', '#8f8870'), lw);
  }
  g.fillStyle = '#16101c';
  ell(g, -r * 0.26, sy - r * 0.02, r * 0.18, r * 0.2); g.fill();
  ell(g, r * 0.26, sy - r * 0.02, r * 0.18, r * 0.2); g.fill();
  g.beginPath(); g.moveTo(0, sy + r * 0.12); g.lineTo(-r * 0.07, sy + r * 0.26); g.lineTo(r * 0.07, sy + r * 0.26); g.closePath(); g.fill();
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, '#60ff80', -r * 0.26, sy - r * 0.02, r * 0.34, 1);
  drawGlow(g, '#60ff80', r * 0.26, sy - r * 0.02, r * 0.34, 1);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  g.strokeStyle = '#16101c'; g.lineWidth = lw;
  for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * r * 0.14, sy + r * 0.3); g.lineTo(i * r * 0.14, sy + r * 0.42); g.stroke(); }
}

function demon(g: Ctx, r: number, f: number) {
  const lw = Math.max(2, r * 0.05);
  const red = '#c4281f';
  const up = f ? -0.15 : 0.45;
  for (const s of [-1, 1]) {
    g.save(); g.scale(s, 1);
    g.beginPath();
    g.moveTo(r * 0.4, -r * 0.5);
    g.quadraticCurveTo(r * 1.2, -r * (1.5 + up), r * 2.1, -r * (1.35 + up * 1.2));
    g.quadraticCurveTo(r * 1.8, -r * (0.8 + up * 0.5), r * 1.95, -r * 0.2);
    g.quadraticCurveTo(r * 1.5, -r * 0.35, r * 1.6, r * 0.2);
    g.quadraticCurveTo(r * 1.1, -r * 0.1, r * 1.0, r * 0.35);
    g.quadraticCurveTo(r * 0.7, r * 0.0, r * 0.45, r * 0.3);
    g.closePath();
    shape(g, lg(g, r * 0.4, -r * 1.6, r * 1.9, r * 0.3, '#7a1218', '#25060c'), lw);
    g.strokeStyle = 'rgba(255,120,60,0.55)'; g.lineWidth = lw * 0.8;
    g.beginPath(); g.moveTo(r * 0.5, -r * 0.5); g.lineTo(r * 2.1, -r * (1.35 + up * 1.2)); g.moveTo(r * 0.55, -r * 0.35); g.lineTo(r * 1.95, -r * 0.2); g.moveTo(r * 0.6, -r * 0.2); g.lineTo(r * 1.6, r * 0.2); g.stroke();
    g.restore();
  }
  // legs
  for (const s of [-1, 1]) {
    const off = (f ? s : -s) * r * 0.08;
    rr(g, s * r * 0.35 - r * 0.22 + off, r * 0.45, r * 0.44, r * 0.55, r * 0.14);
    shape(g, darken(red, 0.4), lw);
  }
  // body
  ell(g, 0, 0, r * 0.88, r * 0.85);
  shape(g, rg(g, 0, 0, 1, r * 1.1, lighten(red, 0.35), darken(red, 0.45), -r * 0.25, -r * 0.35), lw);
  // abs / chest fire
  g.strokeStyle = 'rgba(40,0,0,0.5)'; g.lineWidth = lw * 0.9;
  g.beginPath(); g.moveTo(-r * 0.4, r * 0.1); g.lineTo(r * 0.4, r * 0.1); g.moveTo(-r * 0.35, r * 0.35); g.lineTo(r * 0.35, r * 0.35); g.moveTo(0, -r * 0.1); g.lineTo(0, r * 0.65); g.stroke();
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, '#ff8a2a', 0, -r * 0.15, r * 0.6, 0.9);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  // arms
  for (const s of [-1, 1]) {
    g.strokeStyle = OUT; g.lineWidth = r * 0.36; g.lineCap = 'round';
    g.beginPath(); g.moveTo(s * r * 0.75, -r * 0.35); g.quadraticCurveTo(s * r * 1.3, r * 0.05, s * r * 1.05, r * (0.6 + (f ? 0.12 : 0))); g.stroke();
    g.strokeStyle = red; g.lineWidth = r * 0.24;
    g.beginPath(); g.moveTo(s * r * 0.75, -r * 0.35); g.quadraticCurveTo(s * r * 1.3, r * 0.05, s * r * 1.05, r * (0.6 + (f ? 0.12 : 0))); g.stroke();
    circle(g, s * r * 1.05, r * (0.68 + (f ? 0.12 : 0)), r * 0.24);
    shape(g, darken(red, 0.2), lw);
    g.fillStyle = '#2a0808';
    for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(s * r * (1.05 + i * 0.12), r * 0.8); g.lineTo(s * r * (1.08 + i * 0.12), r * 1.0); g.lineTo(s * r * (1.0 + i * 0.12), r * 0.85); g.closePath(); g.fill(); }
  }
  // head
  const hy = -r * 0.95;
  circle(g, 0, hy, r * 0.56);
  shape(g, rg(g, 0, hy, 1, r * 0.7, lighten(red, 0.4), darken(red, 0.3), -r * 0.2, -r * 0.2), lw);
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(s * r * 0.3, hy - r * 0.4); g.quadraticCurveTo(s * r * 0.9, hy - r * 0.5, s * r * 0.7, hy - r * 1.1); g.quadraticCurveTo(s * r * 0.55, hy - r * 0.65, s * r * 0.15, hy - r * 0.5); g.closePath();
    shape(g, lg(g, 0, hy - r * 1.1, 0, hy - r * 0.4, '#f8eed6', '#9a8a68'), lw);
  }
  g.fillStyle = '#ffe14a';
  g.beginPath(); g.moveTo(-r * 0.4, hy - r * 0.05); g.lineTo(-r * 0.1, hy + r * 0.0); g.lineTo(-r * 0.15, hy - r * 0.2); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(r * 0.4, hy - r * 0.05); g.lineTo(r * 0.1, hy + r * 0.0); g.lineTo(r * 0.15, hy - r * 0.2); g.closePath(); g.fill();
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, '#ffd24a', -r * 0.22, hy - r * 0.08, r * 0.3, 0.9);
  drawGlow(g, '#ffd24a', r * 0.22, hy - r * 0.08, r * 0.3, 0.9);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#2a0808';
  g.beginPath(); g.arc(0, hy + r * 0.2, r * 0.3, 0, Math.PI); g.closePath(); g.fill();
  g.fillStyle = '#fff';
  for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * r * 0.11 - r * 0.05, hy + r * 0.2); g.lineTo(i * r * 0.11, hy + r * 0.34); g.lineTo(i * r * 0.11 + r * 0.05, hy + r * 0.2); g.closePath(); g.fill(); }
}

function reaper(g: Ctx, r: number, f: number) {
  const lw = Math.max(2, r * 0.05);
  const fl = f ? 1 : -1;
  // scythe
  g.save();
  g.translate(r * 0.95, r * 0.2);
  g.rotate(0.15 * fl);
  g.strokeStyle = OUT; g.lineWidth = r * 0.14; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, r * 1.1); g.lineTo(0, -r * 1.6); g.stroke();
  g.strokeStyle = '#4a3a2e'; g.lineWidth = r * 0.07;
  g.beginPath(); g.moveTo(0, r * 1.1); g.lineTo(0, -r * 1.6); g.stroke();
  g.beginPath();
  g.moveTo(0, -r * 1.55);
  g.quadraticCurveTo(-r * 0.9, -r * 1.9, -r * 1.35, -r * 1.0);
  g.quadraticCurveTo(-r * 0.9, -r * 1.5, 0, -r * 1.35);
  g.closePath();
  shape(g, lg(g, 0, -r * 1.9, -r * 1.3, -r * 1.0, '#e8ffff', '#4a8aa8'), lw, '#0a2030');
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, '#6af0ff', -r * 0.7, -r * 1.5, r * 0.8, 0.6);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  g.restore();
  // cloak
  g.beginPath();
  g.moveTo(-r * 0.55, -r * 0.7);
  g.quadraticCurveTo(-r * 1.15, r * 0.3, -r * 1.1, r * 1.1);
  const n = 5;
  for (let i = 0; i < n; i++) {
    const x0 = -r * 1.1 + (i * 2.2 * r) / n, x1 = -r * 1.1 + ((i + 1) * 2.2 * r) / n;
    g.lineTo((x0 + x1) / 2, r * (1.45 + ((i + (f ? 1 : 0)) % 2 ? 0.12 : -0.05)));
    g.lineTo(x1, r * 1.1);
  }
  g.quadraticCurveTo(r * 1.15, r * 0.3, r * 0.55, -r * 0.7);
  g.closePath();
  shape(g, lg(g, 0, -r * 0.7, 0, r * 1.4, '#2a2540', '#07050f'), lw, '#000');
  g.strokeStyle = 'rgba(120,100,200,0.35)'; g.lineWidth = lw * 0.7;
  g.beginPath(); g.moveTo(-r * 0.4, -r * 0.2); g.quadraticCurveTo(-r * 0.6, r * 0.5, -r * 0.5, r * 1.2); g.moveTo(r * 0.2, -r * 0.1); g.quadraticCurveTo(r * 0.4, r * 0.6, r * 0.3, r * 1.2); g.stroke();
  // hood
  g.beginPath();
  g.moveTo(-r * 0.8, -r * 0.4);
  g.quadraticCurveTo(-r * 0.85, -r * 1.5, 0, -r * 1.75);
  g.quadraticCurveTo(r * 0.85, -r * 1.5, r * 0.8, -r * 0.4);
  g.quadraticCurveTo(0, -r * 0.1, -r * 0.8, -r * 0.4);
  g.closePath();
  shape(g, lg(g, 0, -r * 1.75, 0, -r * 0.2, '#3a3358', '#0d0a1a'), lw, '#000');
  // skull face
  g.fillStyle = '#05030a';
  ell(g, 0, -r * 0.9, r * 0.5, r * 0.6); g.fill();
  g.fillStyle = '#e8e4d4';
  ell(g, 0, -r * 0.82, r * 0.34, r * 0.38); g.fill();
  g.fillStyle = '#05030a';
  ell(g, -r * 0.14, -r * 0.88, r * 0.1, r * 0.13); g.fill();
  ell(g, r * 0.14, -r * 0.88, r * 0.1, r * 0.13); g.fill();
  g.fillRect(-r * 0.2, -r * 0.62, r * 0.4, r * 0.05);
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, '#6af0ff', -r * 0.14, -r * 0.88, r * 0.3, 1);
  drawGlow(g, '#6af0ff', r * 0.14, -r * 0.88, r * 0.3, 1);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  // hands
  g.fillStyle = '#e8e4d4';
  circle(g, r * 0.85, r * 0.15, r * 0.14); g.fill();
  circle(g, r * 0.9, -r * 0.2, r * 0.13); g.fill();
}

// ---------------------------------------------------------------- new creatures
function wolf(g: Ctx, r: number, f: number, c1 = '#7a8699', c2 = '#4a5462', eye = '#ffd24a') {
  const lw = Math.max(1.3, r * 0.1);
  const off = (f ? 1 : -1) * r * 0.14;
  // tail
  g.beginPath();
  g.moveTo(-r * 1.05, -r * 0.5);
  g.quadraticCurveTo(-r * 1.7, -r * (0.85 + off), -r * 1.85, -r * (0.35 + off));
  g.quadraticCurveTo(-r * 1.5, -r * 0.55, -r * 1.0, -r * 0.3);
  g.closePath();
  shape(g, lg(g, -r * 1.8, -r, -r * 0.9, -r * 0.2, c1, c2), lw);
  // legs
  for (const [lx, lo] of [[-r * 0.72, off], [-r * 0.35, -off], [r * 0.35, off], [r * 0.72, -off]] as [number, number][]) {
    rr(g, lx - r * 0.13, -r * 0.28 + lo * 0.4, r * 0.26, r * 0.62, r * 0.1);
    shape(g, lg(g, lx, -r * 0.28, lx, r * 0.34, c2, darken(c2, 0.3)), lw * 0.8);
  }
  // body
  ell(g, -r * 0.05, -r * 0.52, r * 0.95, r * 0.5);
  shape(g, lg(g, 0, -r * 1.05, 0, -r * 0.05, lighten(c1, 0.16), darken(c2, 0.12)), lw);
  // head
  circle(g, r * 0.92, -r * 0.72, r * 0.42);
  shape(g, lg(g, r * 0.92, -r * 1.15, r * 0.92, -r * 0.3, lighten(c1, 0.2), c2), lw);
  // snout
  g.beginPath();
  g.moveTo(r * 1.15, -r * 0.72);
  g.lineTo(r * 1.55, -r * 0.58);
  g.lineTo(r * 1.12, -r * 0.45);
  g.closePath();
  shape(g, lighten(c1, 0.28), lw * 0.8);
  g.fillStyle = '#1a1220';
  circle(g, r * 1.5, -r * 0.6, r * 0.07); g.fill();
  // ears
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(r * (0.72 + s * 0.16), -r * 1.02);
    g.lineTo(r * (0.78 + s * 0.24), -r * 1.42);
    g.lineTo(r * (0.95 + s * 0.1), -r * 1.0);
    g.closePath();
    shape(g, darken(c2, 0.1), lw * 0.8);
  }
  // eye
  g.fillStyle = eye;
  ell(g, r * 1.02, -r * 0.82, r * 0.1, r * 0.12); g.fill();
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, eye, r * 1.02, -r * 0.82, r * 0.22, 0.55);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

function shroom(g: Ctx, r: number, f: number) {
  const lw = Math.max(1.3, r * 0.1);
  const bob = f ? -r * 0.08 : 0;
  // feet
  for (const s of [-1, 1]) {
    ell(g, s * r * 0.34, r * 0.42 + (f ? s * r * 0.1 : 0), r * 0.26, r * 0.16);
    shape(g, '#e8d8b8', lw * 0.8);
  }
  // stem body
  rr(g, -r * 0.52, -r * 0.5 + bob, r * 1.04, r * 1.0, r * 0.36);
  shape(g, lg(g, -r * 0.5, 0, r * 0.5, 0, '#f2e2c0', '#c8a878'), lw);
  // eyes
  g.fillStyle = '#241428';
  ell(g, -r * 0.2, -r * 0.12 + bob, r * 0.09, r * 0.13); g.fill();
  ell(g, r * 0.2, -r * 0.12 + bob, r * 0.09, r * 0.13); g.fill();
  g.fillStyle = '#fff';
  circle(g, -r * 0.17, -r * 0.17 + bob, r * 0.04); g.fill();
  circle(g, r * 0.23, -r * 0.17 + bob, r * 0.04); g.fill();
  // cap
  g.beginPath();
  g.moveTo(-r * 1.15, -r * 0.38 + bob);
  g.quadraticCurveTo(-r * 1.0, -r * 1.5 + bob, 0, -r * 1.52 + bob);
  g.quadraticCurveTo(r * 1.0, -r * 1.5 + bob, r * 1.15, -r * 0.38 + bob);
  g.closePath();
  shape(g, lg(g, 0, -r * 1.55, 0, -r * 0.35, '#e8564a', '#9c2c24'), lw);
  // cap spots
  g.fillStyle = '#f8ecd8';
  for (const [sx, sy, sr] of [[-r * 0.55, -r * 0.95, r * 0.18], [r * 0.15, -r * 1.18, r * 0.15], [r * 0.62, -r * 0.85, r * 0.17]] as [number, number, number][]) {
    circle(g, sx, sy + bob, sr); g.fill();
  }
  // gills line
  g.strokeStyle = 'rgba(120,40,30,0.6)';
  g.lineWidth = lw * 0.7;
  g.beginPath();
  g.moveTo(-r * 1.05, -r * 0.42 + bob);
  g.quadraticCurveTo(0, -r * 0.22 + bob, r * 1.05, -r * 0.42 + bob);
  g.stroke();
}

function spider(g: Ctx, r: number, f: number, c1 = '#4a3660', c2 = '#241634', eye = '#ff4a6a') {
  const lw = Math.max(1.2, r * 0.1);
  // legs (4 per side)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const a = -0.7 + i * 0.48;
      const lift = (f ? 1 : -1) * (i % 2 ? r * 0.14 : -r * 0.14);
      g.strokeStyle = OUT;
      g.lineWidth = lw * 1.7;
      g.beginPath();
      g.moveTo(s * r * 0.35, -r * 0.15);
      const kx = s * r * (1.0 + i * 0.12), ky = -r * (0.6 - Math.abs(a) * 0.8) + lift;
      g.lineTo(kx, ky);
      g.lineTo(s * r * (1.5 + i * 0.1), r * 0.42 + lift * 0.5);
      g.stroke();
      g.strokeStyle = lighten(c1, 0.15);
      g.lineWidth = lw * 0.8;
      g.beginPath();
      g.moveTo(s * r * 0.35, -r * 0.15);
      g.lineTo(kx, ky);
      g.lineTo(s * r * (1.5 + i * 0.1), r * 0.42 + lift * 0.5);
      g.stroke();
    }
  }
  // abdomen
  ell(g, -r * 0.42, -r * 0.32, r * 0.66, r * 0.55);
  shape(g, rg(g, -r * 0.42, -r * 0.32, r * 0.1, r * 0.7, lighten(c1, 0.18), darken(c2, 0.1)), lw);
  // skull-ish marking
  g.fillStyle = 'rgba(240,235,250,0.75)';
  ell(g, -r * 0.5, -r * 0.38, r * 0.22, r * 0.18); g.fill();
  // head
  circle(g, r * 0.55, -r * 0.18, r * 0.4);
  shape(g, lg(g, r * 0.55, -r * 0.6, r * 0.55, r * 0.2, lighten(c1, 0.12), c2), lw);
  // eyes (cluster)
  for (const [ex, ey, er] of [[r * 0.4, -r * 0.3, r * 0.1], [r * 0.62, -r * 0.32, r * 0.11], [r * 0.5, -r * 0.12, r * 0.08], [r * 0.7, -r * 0.14, r * 0.08]] as [number, number, number][]) {
    g.fillStyle = eye;
    circle(g, ex, ey, er); g.fill();
  }
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, eye, r * 0.55, -r * 0.24, r * 0.5, 0.5);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  // fangs
  g.fillStyle = '#e8e0f0';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(r * 0.72 + s * r * 0.1, r * 0.06);
    g.lineTo(r * 0.78 + s * r * 0.1, r * 0.3);
    g.lineTo(r * 0.86 + s * r * 0.1, r * 0.05);
    g.closePath();
    g.fill();
  }
}

function wraith(g: Ctx, r: number, f: number, c1 = '#a8d8ff', c2 = '#4a6a9a') {
  const lw = Math.max(1.4, r * 0.09);
  const sway = f ? r * 0.1 : -r * 0.1;
  // trailing cloak
  g.beginPath();
  g.moveTo(-r * 0.72, -r * 0.9);
  g.quadraticCurveTo(-r * 1.05 + sway, r * 0.2, -r * 0.6, r * 1.05);
  g.quadraticCurveTo(-r * 0.25, r * 0.75, -r * 0.1, r * 1.15);
  g.quadraticCurveTo(r * 0.15, r * 0.8, r * 0.45, r * 1.1);
  g.quadraticCurveTo(r * 0.85, r * 0.55, r * 0.78, -r * 0.9);
  g.closePath();
  shape(g, lg(g, -r, -r, r, r, lighten(c1, 0.1), darken(c2, 0.15)), lw);
  // hood
  g.beginPath();
  g.moveTo(-r * 0.68, -r * 0.85);
  g.quadraticCurveTo(-r * 0.72, -r * 1.75, 0, -r * 1.78);
  g.quadraticCurveTo(r * 0.72, -r * 1.75, r * 0.68, -r * 0.85);
  g.closePath();
  shape(g, lg(g, 0, -r * 1.8, 0, -r * 0.8, lighten(c1, 0.18), c2), lw);
  // dark face void
  ell(g, 0, -r * 1.12, r * 0.4, r * 0.42);
  shape(g, '#0c0818', lw * 0.8);
  // glowing eyes
  g.fillStyle = lighten(c1, 0.4);
  ell(g, -r * 0.16, -r * 1.18, r * 0.09, r * 0.12); g.fill();
  ell(g, r * 0.16, -r * 1.18, r * 0.09, r * 0.12); g.fill();
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, c1, -r * 0.16, -r * 1.18, r * 0.3, 0.7);
  drawGlow(g, c1, r * 0.16, -r * 1.18, r * 0.3, 0.7);
  drawGlow(g, c1, 0, -r * 1.12, r * 0.7, 0.25);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  // claw hands
  for (const s of [-1, 1]) {
    circle(g, s * r * 0.82, -r * 0.25 + sway * s, r * 0.16);
    shape(g, lighten(c1, 0.1), lw * 0.7);
    g.strokeStyle = lighten(c1, 0.35);
    g.lineWidth = lw * 0.6;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(s * r * (0.92 + i * 0.05), -r * 0.22 + sway * s + i * r * 0.08);
      g.lineTo(s * r * (1.18 + i * 0.05), -r * 0.1 + sway * s + i * r * 0.1);
      g.stroke();
    }
  }
}

function yeti(g: Ctx, r: number, f: number) {
  const lw = Math.max(1.6, r * 0.08);
  const sw = f ? r * 0.12 : -r * 0.06;
  const fur = '#e8eef6', fur2 = '#98b0c8';
  // legs
  for (const s of [-1, 1]) {
    rr(g, s * r * 0.42 - r * 0.2, r * 0.28, r * 0.4, r * 0.6, r * 0.16);
    shape(g, lg(g, 0, r * 0.28, 0, r * 0.88, fur2, darken(fur2, 0.25)), lw * 0.8);
  }
  // arms
  for (const s of [-1, 1]) {
    rr(g, s * r * 1.05 - r * 0.18, -r * 0.75 - sw * s, r * 0.36, r * 1.05, r * 0.18);
    shape(g, lg(g, 0, -r * 0.75, 0, r * 0.3, fur, fur2), lw);
    circle(g, s * r * 1.02, r * 0.42 - sw * s, r * 0.22);
    shape(g, fur2, lw * 0.8);
  }
  // torso
  rr(g, -r * 0.78, -r * 0.95, r * 1.56, r * 1.3, r * 0.5);
  shape(g, lg(g, -r * 0.78, -r * 0.95, r * 0.78, r * 0.35, lighten(fur, 0.1), fur2), lw);
  // chest fur tufts
  g.strokeStyle = 'rgba(255,255,255,0.65)';
  g.lineWidth = lw * 0.8;
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.arc(-r * 0.2 + i * r * 0.2, -r * 0.25 + i * r * 0.12, r * 0.24, Math.PI * 0.2, Math.PI * 0.8);
    g.stroke();
  }
  // head
  circle(g, 0, -r * 1.32, r * 0.52);
  shape(g, rg(g, 0, -r * 1.32, r * 0.1, r * 0.58, lighten(fur, 0.14), fur2, -r * 0.15, -r * 1.5), lw);
  // face plate
  ell(g, 0, -r * 1.28, r * 0.3, r * 0.28);
  shape(g, '#5c7690', lw * 0.7);
  // eyes + fangs
  g.fillStyle = '#1c2836';
  ell(g, -r * 0.13, -r * 1.38, r * 0.07, r * 0.1); g.fill();
  ell(g, r * 0.13, -r * 1.38, r * 0.07, r * 0.1); g.fill();
  g.fillStyle = '#fff';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * r * 0.1, -r * 1.16);
    g.lineTo(s * r * 0.15, -r * 1.02);
    g.lineTo(s * r * 0.2, -r * 1.17);
    g.closePath();
    g.fill();
  }
  // horns
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * r * 0.42, -r * 1.62);
    g.quadraticCurveTo(s * r * 0.72, -r * 1.85, s * r * 0.6, -r * 1.38);
    g.closePath();
    shape(g, lg(g, s * r * 0.6, -r * 1.85, s * r * 0.5, -r * 1.35, '#d8c8a8', '#8a7452'), lw * 0.8);
  }
}

function mummy(g: Ctx, r: number, f: number) {
  const lw = Math.max(1.3, r * 0.1);
  const wrap = '#d8cfae', wrap2 = '#9c8f68';
  const off = (f ? 1 : -1) * r * 0.12;
  // legs
  for (const [lx, lo] of [[-r * 0.3, off], [r * 0.3, -off]] as [number, number][]) {
    rr(g, lx - r * 0.16, -r * 0.1 + lo * 0.35, r * 0.32, r * 0.72, r * 0.12);
    shape(g, lg(g, lx, -r * 0.1, lx, r * 0.62, wrap, wrap2), lw * 0.8);
  }
  // arms
  for (const s of [-1, 1]) {
    rr(g, s * r * 0.72 - r * 0.13, -r * 0.85 - off * s, r * 0.26, r * 0.85, r * 0.12);
    shape(g, lg(g, 0, -r * 0.85, 0, 0, wrap, wrap2), lw * 0.8);
    circle(g, s * r * 0.72, r * 0.06 - off * s, r * 0.15);
    shape(g, wrap2, lw * 0.7);
  }
  // torso
  rr(g, -r * 0.56, -r * 1.05, r * 1.12, r * 1.05, r * 0.3);
  shape(g, lg(g, -r * 0.56, -r * 1.05, r * 0.56, 0, lighten(wrap, 0.12), wrap2), lw);
  // wrap stripes
  g.strokeStyle = 'rgba(110,95,60,0.55)';
  g.lineWidth = lw * 0.75;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.moveTo(-r * 0.55, -r * 0.92 + i * r * 0.26);
    g.quadraticCurveTo(0, -r * 0.82 + i * r * 0.26, r * 0.55, -r * 0.92 + i * r * 0.26);
    g.stroke();
  }
  // head
  circle(g, 0, -r * 1.42, r * 0.44);
  shape(g, lg(g, 0, -r * 1.86, 0, -r * 0.98, lighten(wrap, 0.18), wrap2), lw);
  // face void + glowing eyes
  ell(g, 0, -r * 1.42, r * 0.26, r * 0.26);
  shape(g, '#141018', lw * 0.7);
  g.fillStyle = '#7dff8a';
  ell(g, -r * 0.11, -r * 1.46, r * 0.07, r * 0.09); g.fill();
  ell(g, r * 0.11, -r * 1.46, r * 0.07, r * 0.09); g.fill();
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, '#7dff8a', -r * 0.11, -r * 1.46, r * 0.22, 0.6);
  drawGlow(g, '#7dff8a', r * 0.11, -r * 1.46, r * 0.22, 0.6);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

function gargoyle(g: Ctx, r: number, f: number) {
  const lw = Math.max(1.3, r * 0.09);
  const stone = '#8a8296', stone2 = '#544c66';
  const up = f === 0 ? 1 : -0.55;
  // wings
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    g.beginPath();
    g.moveTo(r * 0.3, -r * 0.8);
    g.quadraticCurveTo(r * 1.35, -r * (1.1 + up * 0.75), r * 1.95, -r * (0.35 + up * 1.0));
    g.quadraticCurveTo(r * 1.55, -r * (0.3 + up * 0.35), r * 1.3, -r * 0.05);
    g.lineTo(r * 1.15, -r * 0.5);
    g.quadraticCurveTo(r * 0.85, -r * 0.35, r * 0.55, -r * 0.3);
    g.closePath();
    shape(g, lg(g, r * 0.4, -r * 1.4, r * 1.8, 0, lighten(stone, 0.12), stone2), lw);
    // wing fingers
    g.strokeStyle = 'rgba(30,22,44,0.6)';
    g.lineWidth = lw * 0.7;
    g.beginPath();
    g.moveTo(r * 0.45, -r * 0.72); g.lineTo(r * 1.9, -r * (0.35 + up * 0.9));
    g.moveTo(r * 0.5, -r * 0.55); g.lineTo(r * 1.32, -r * 0.1);
    g.stroke();
    g.restore();
  }
  // legs + claws
  for (const s of [-1, 1]) {
    rr(g, s * r * 0.34 - r * 0.15, r * 0.18, r * 0.3, r * 0.5, r * 0.12);
    shape(g, lg(g, 0, r * 0.18, 0, r * 0.68, stone, stone2), lw * 0.8);
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(s * r * 0.34 + (i - 1) * r * 0.12, r * 0.62);
      g.lineTo(s * r * 0.34 + (i - 1) * r * 0.16, r * 0.82);
      g.lineWidth = lw * 0.7;
      g.strokeStyle = OUT;
      g.stroke();
    }
  }
  // body
  rr(g, -r * 0.55, -r * 0.95, r * 1.1, r * 1.2, r * 0.34);
  shape(g, lg(g, -r * 0.55, -r * 0.95, r * 0.55, r * 0.25, lighten(stone, 0.16), stone2), lw);
  // head
  circle(g, 0, -r * 1.3, r * 0.42);
  shape(g, rg(g, 0, -r * 1.3, r * 0.1, r * 0.5, lighten(stone, 0.2), stone2, -r * 0.1, -r * 1.5), lw);
  // horns
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * r * 0.28, -r * 1.58);
    g.quadraticCurveTo(s * r * 0.55, -r * 1.95, s * r * 0.62, -r * 1.5);
    g.closePath();
    shape(g, darken(stone2, 0.1), lw * 0.7);
  }
  // glowing eyes
  g.fillStyle = '#ffb35a';
  ell(g, -r * 0.14, -r * 1.36, r * 0.08, r * 0.06); g.fill();
  ell(g, r * 0.14, -r * 1.36, r * 0.08, r * 0.06); g.fill();
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, '#ffb35a', -r * 0.14, -r * 1.36, r * 0.24, 0.6);
  drawGlow(g, '#ffb35a', r * 0.14, -r * 1.36, r * 0.24, 0.6);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  // snarl
  g.fillStyle = '#241428';
  ell(g, 0, -r * 1.12, r * 0.18, r * 0.1); g.fill();
  g.fillStyle = '#e8e0d0';
  for (let i = -1; i <= 1; i++) {
    g.beginPath();
    g.moveTo(i * r * 0.09 - r * 0.03, -r * 1.18);
    g.lineTo(i * r * 0.09, -r * 1.08);
    g.lineTo(i * r * 0.09 + r * 0.03, -r * 1.18);
    g.closePath();
    g.fill();
  }
}

function giant(g: Ctx, r: number, f: number, c1: string, c2: string, glow: string) {
  const lw = Math.max(2, r * 0.055);
  const sw = f ? r * 0.1 : -r * 0.05;
  const blk = (x: number, y: number, w: number, h: number, rad: number) => {
    rr(g, x, y, w, h, rad);
    shape(g, lg(g, x, y, x + w, y + h, lighten(c1, 0.22), darken(c2, 0.22)), lw);
  };
  // legs
  blk(-r * 0.66, r * 0.3, r * 0.54, r * 0.72, r * 0.16);
  blk(r * 0.12, r * 0.3, r * 0.54, r * 0.72, r * 0.16);
  // arms
  blk(-r * 1.35, -r * 0.5 + sw, r * 0.56, r * 1.05, r * 0.2);
  blk(r * 0.79, -r * 0.5 - sw, r * 0.56, r * 1.05, r * 0.2);
  blk(-r * 1.5, r * 0.42 + sw, r * 0.78, r * 0.6, r * 0.22);
  blk(r * 0.72, r * 0.42 - sw, r * 0.78, r * 0.6, r * 0.22);
  // torso
  blk(-r * 0.88, -r * 0.72, r * 1.76, r * 1.15, r * 0.26);
  // chest crack glow
  g.strokeStyle = glow;
  g.lineWidth = lw * 1.2;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-r * 0.35, -r * 0.55); g.lineTo(-r * 0.15, -r * 0.2); g.lineTo(-r * 0.42, r * 0.12);
  g.moveTo(r * 0.38, -r * 0.5); g.lineTo(r * 0.18, -r * 0.12); g.lineTo(r * 0.45, r * 0.2);
  g.stroke();
  // head
  blk(-r * 0.48, -r * 1.35, r * 0.96, r * 0.72, r * 0.18);
  // horns
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * r * 0.36, -r * 1.3);
    g.quadraticCurveTo(s * r * 0.78, -r * 1.72, s * r * 0.66, -r * 1.12);
    g.closePath();
    shape(g, lg(g, s * r * 0.66, -r * 1.72, s * r * 0.5, -r * 1.1, lighten(c1, 0.3), c2), lw * 0.8);
  }
  // eyes
  g.fillStyle = glow;
  rr(g, -r * 0.32, -r * 1.14, r * 0.24, r * 0.13, 2); g.fill();
  rr(g, r * 0.08, -r * 1.14, r * 0.24, r * 0.13, 2); g.fill();
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, glow, -r * 0.2, -r * 1.08, r * 0.4, 0.8);
  drawGlow(g, glow, r * 0.2, -r * 1.08, r * 0.4, 0.8);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

function treant(g: Ctx, r: number, f: number) {
  const lw = Math.max(2, r * 0.055);
  const bark = '#7a5230', bark2 = '#3e2a16';
  const sway = f ? r * 0.05 : -r * 0.05;
  // root legs
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * r * 0.25, r * 0.15);
    g.quadraticCurveTo(s * r * 0.7, r * 0.55, s * r * 0.85 + sway * s, r * 0.95);
    g.lineTo(s * r * 0.3, r * 0.95);
    g.closePath();
    shape(g, lg(g, s * r * 0.6, r * 0.1, s * r * 0.5, r * 0.95, bark, bark2), lw * 0.8);
  }
  // trunk torso
  rr(g, -r * 0.85, -r * 1.15, r * 1.7, r * 1.45, r * 0.42);
  shape(g, lg(g, -r * 0.85, -r * 1.15, r * 0.85, r * 0.3, lighten(bark, 0.14), bark2), lw);
  // bark lines
  g.strokeStyle = 'rgba(38,24,10,0.65)';
  g.lineWidth = lw * 0.8;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.moveTo(-r * 0.6 + i * r * 0.4, -r * 1.0);
    g.quadraticCurveTo(-r * 0.5 + i * r * 0.42, -r * 0.3, -r * 0.62 + i * r * 0.44, r * 0.22);
    g.stroke();
  }
  // branch arms
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * r * 0.8, -r * 0.72);
    g.quadraticCurveTo(s * r * 1.45, -r * (0.9 + sway), s * r * 1.62, -r * (0.25 + sway));
    g.lineWidth = lw * 1.6;
    g.strokeStyle = OUT;
    g.stroke();
    g.lineWidth = lw;
    g.strokeStyle = bark;
    g.stroke();
    // twigs
    g.lineWidth = lw * 0.7;
    g.beginPath();
    g.moveTo(s * r * 1.35, -r * 0.62);
    g.lineTo(s * r * 1.72, -r * 0.85);
    g.moveTo(s * r * 1.5, -r * 0.45);
    g.lineTo(s * r * 1.85, -r * 0.38);
    g.stroke();
  }
  // leaf canopy
  for (const [lx, ly, lr] of [[-r * 0.62, -r * 1.62, r * 0.52], [0, -r * 1.95, r * 0.62], [r * 0.62, -r * 1.62, r * 0.52], [-r * 0.28, -r * 1.5, r * 0.45], [r * 0.28, -r * 1.5, r * 0.45]] as [number, number, number][]) {
    circle(g, lx, ly, lr);
    shape(g, lg(g, lx, ly - lr, lx, ly + lr, '#3f8f4a', '#1c4226'), lw * 0.9);
  }
  // face (knot in the trunk)
  g.fillStyle = '#ffcf4a';
  ell(g, -r * 0.3, -r * 0.68, r * 0.11, r * 0.15); g.fill();
  ell(g, r * 0.3, -r * 0.68, r * 0.11, r * 0.15); g.fill();
  g.globalCompositeOperation = 'lighter';
  drawGlow(g, '#ffcf4a', -r * 0.3, -r * 0.68, r * 0.32, 0.7);
  drawGlow(g, '#ffcf4a', r * 0.3, -r * 0.68, r * 0.32, 0.7);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  // mouth
  g.strokeStyle = '#241408';
  g.lineWidth = lw;
  g.beginPath();
  g.moveTo(-r * 0.28, -r * 0.35);
  g.quadraticCurveTo(0, -r * 0.22, r * 0.28, -r * 0.35);
  g.stroke();
}

const DEFS: Record<string, { fn: Fn; r: number; k: number; q: number }> = {
  bat: { fn: bat, r: 9, k: 5.2, q: 3 },
  slime: { fn: slime, r: 13, k: 3.0, q: 3 },
  skeleton: { fn: skeleton, r: 12, k: 3.4, q: 3 },
  ghost: { fn: ghost, r: 12, k: 3.2, q: 3 },
  cultist: { fn: cultist, r: 12, k: 3.8, q: 3 },
  orc: { fn: orc, r: 17, k: 3.4, q: 2.5 },
  imp: { fn: imp, r: 11, k: 4.6, q: 3 },
  golem: { fn: golem, r: 27, k: 3.6, q: 2 },
  slimeking: { fn: slimeking, r: 46, k: 3.0, q: 1.6 },
  colossus: { fn: colossus, r: 52, k: 3.7, q: 1.5 },
  demon: { fn: demon, r: 50, k: 4.8, q: 1.5 },
  reaper: { fn: reaper, r: 42, k: 4.6, q: 1.6 },
  // forest
  wolf: { fn: (g, r, f) => wolf(g, r, f), r: 13, k: 3.8, q: 3 },
  shroom: { fn: shroom, r: 12, k: 3.4, q: 3 },
  spider: { fn: (g, r, f) => spider(g, r, f), r: 11, k: 4.0, q: 3 },
  treant: { fn: treant, r: 48, k: 3.7, q: 1.5 },
  // tundra
  snowbat: { fn: (g, r, f) => bat(g, r, f, '#5c8ad0', '#243c66', '#8ab8ff', '#bfe8ff'), r: 9, k: 5.2, q: 3 },
  iceslime: { fn: (g, r, f) => slimeBody(g, r, f, '#5fc8ff', false), r: 13, k: 3.0, q: 3 },
  frostwolf: { fn: (g, r, f) => wolf(g, r, f, '#9fc8ff', '#4a6a9a', '#bfe8ff'), r: 13, k: 3.8, q: 3 },
  frostshade: { fn: (g, r, f) => wraith(g, r, f, '#a8d8ff', '#4a6a9a'), r: 12, k: 3.4, q: 3 },
  yeti: { fn: yeti, r: 18, k: 3.5, q: 2.5 },
  frostwraith: { fn: (g, r, f) => wraith(g, r, f, '#c8e8ff', '#4a6a9a'), r: 42, k: 3.8, q: 1.6 },
  icegiant: { fn: (g, r, f) => giant(g, r, f, '#7ab8e8', '#3a5c8a', '#bfe8ff'), r: 50, k: 3.9, q: 1.5 },
  // ashlands
  cinderhound: { fn: (g, r, f) => wolf(g, r, f, '#c25a3a', '#7a2c1a', '#ffb35a'), r: 13, k: 3.8, q: 3 },
  magmagolem: { fn: (g, r, f) => golem(g, r, f, '#6e4234', '#ff8a3a'), r: 27, k: 3.6, q: 2 },
  magmatitan: { fn: (g, r, f) => giant(g, r, f, '#e86a3a', '#8a2c1a', '#ffb35a'), r: 50, k: 3.9, q: 1.5 },
  // crypt
  mummy: { fn: mummy, r: 12, k: 3.5, q: 3 },
  gargoyle: { fn: gargoyle, r: 13, k: 3.8, q: 3 },
  bonespider: { fn: (g, r, f) => spider(g, r, f, '#c8c0d8', '#6a6280', '#8aff9a'), r: 11, k: 4.0, q: 3 },
};

// ---- bitmap sprites from the art pack replace the procedural frames when loaded
const artPatched = new Map<string, HTMLImageElement>();

function mobArtFrames(img: HTMLImageElement, size: number, _r: number) {
  // Fit the WHOLE sprite inside the box (contain, centered) — never crop any part.
  const scale = Math.min((size - 1) / img.width, (size - 1) / img.height);
  const dw = img.width * scale, dh = img.height * scale;
  const dx = (size - dw) / 2, dy = (size - dh) / 2;
  const c = makeCanvas(size, size);
  const g = c.getContext('2d')!;
  g.drawImage(img, dx, dy, dw, dh);
  const w = makeCanvas(size, size);
  const wg = w.getContext('2d')!;
  wg.drawImage(c, 0, 0);
  wg.globalCompositeOperation = 'source-atop';
  wg.fillStyle = 'rgba(255,255,255,0.85)';
  wg.fillRect(0, 0, w.width, w.height);
  return { frames: [c, c], flash: [w, w] };
}

export function patchMobArt() {
  for (const id of Object.keys(mobs)) {
    const img = art('mob_' + id);
    if (!img || artPatched.get(id) === img) continue;
    const spr = mobs[id];
    const f = mobArtFrames(img, spr.size, DEFS[id].r);
    spr.frames = f.frames;
    spr.flash = f.flash;
    artPatched.set(id, img);
  }
}
onArt(() => patchMobArt());

// ---- procedural sprites: render large, measure, and fit whole — never crop
function contentBoxOf(c: HTMLCanvasElement) {
  const g = c.getContext('2d')!;
  const w = c.width, h = c.height;
  const d = g.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (d[(y * w + x) * 4 + 3] > 8) {
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return { x: 0, y: 0, w, h };
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

export function buildMobs() {
  if (mobs.bat) return;
  for (const id of Object.keys(DEFS)) {
    const d = DEFS[id];
    const size = Math.ceil(d.r * d.k);
    const out = size * d.q;
    const bigs: HTMLCanvasElement[] = [];
    for (let f = 0; f < 2; f++) {
      const big = makeCanvas(out * 2, out * 2);
      const g = big.getContext('2d')!;
      g.scale(d.q, d.q);
      g.translate(size, size);
      d.fn(g, d.r, f);
      bigs.push(big);
    }
    const b0 = contentBoxOf(bigs[0]), b1 = contentBoxOf(bigs[1]);
    const bx = Math.min(b0.x, b1.x), by = Math.min(b0.y, b1.y);
    const bb = { x: bx, y: by, w: Math.max(b0.x + b0.w, b1.x + b1.w) - bx, h: Math.max(b0.y + b0.h, b1.y + b1.h) - by };
    const sc = Math.min((out - 2) / bb.w, (out - 2) / bb.h);
    const dw = bb.w * sc, dh = bb.h * sc;
    const dx = (out - dw) / 2, dy = (out - dh) / 2;
    const frames: HTMLCanvasElement[] = [];
    const flash: HTMLCanvasElement[] = [];
    for (const big of bigs) {
      const c = makeCanvas(out, out);
      const g = c.getContext('2d')!;
      g.drawImage(big, bb.x, bb.y, bb.w, bb.h, dx, dy, dw, dh);
      frames.push(c);
      const w = makeCanvas(out, out);
      const wg = w.getContext('2d')!;
      wg.drawImage(c, 0, 0);
      wg.globalCompositeOperation = 'source-atop';
      wg.fillStyle = 'rgba(255,255,255,0.85)';
      wg.fillRect(0, 0, w.width, w.height);
      flash.push(w);
    }
    mobs[id] = { frames, flash, size };
  }
  patchMobArt();
}
