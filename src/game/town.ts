// Havenfall Town: the walkable hub where the player starts, talks to NPCs
// and departs on expeditions. The static scenery is baked once into an
// offscreen layer; characters, glows and ambient life are drawn per frame.
import { FORMS } from './data';
import { drawCharacter } from './chars';
import { Ctx, OUT, circle, darken, drawGlow, ell, lg, lighten, makeCanvas, mix, rg, rr, shape } from './art';

export interface TownNpc {
  id: 'wayfinder' | 'quartermaster' | 'armorer' | 'mentor';
  name: string;
  role: string;
  formId: string;
  x: number;
  y: number;
  face: number;
  greet: string;
}

export const TOWN_NPCS: TownNpc[] = [
  {
    id: 'wayfinder', name: 'Wayfinder Elowen', role: 'Maps & Expeditions', formId: 'mage', x: 750, y: 830, face: -1,
    greet: 'The waystones are lit, wanderer. Tell me — where does your path lead tonight?',
  },
  {
    id: 'quartermaster', name: 'Quartermaster Rook', role: 'Merchant & Blessings', formId: 'thief', x: 1022, y: 618, face: -1,
    greet: 'Coin spends the same no matter where you come back from. Care to invest in a few blessings?',
  },
  {
    id: 'armorer', name: 'Armorer Brom', role: 'Blacksmith & Gear', formId: 'squire', x: 478, y: 618, face: 1,
    greet: 'Bring me your plunder and I will make it sing — or salvage it into something better.',
  },
  {
    id: 'mentor', name: 'Mentor Seraphine', role: 'Rebirth & Classes', formId: 'priest', x: 750, y: 396, face: 1,
    greet: 'Master your form, and the Hall will grant you a rebirth beyond mortal limits.',
  },
];

export const WORLD_W = 1500;
export const WORLD_H = 1050;

const SPAWN = { x: 750, y: 700 };

interface Rect { x: number; y: number; w: number; h: number }

const COLLIDERS: Rect[] = [
  { x: 560, y: 70, w: 380, h: 218 },   // hall of rebirth
  { x: 180, y: 432, w: 258, h: 188 },  // smithy
  { x: 1058, y: 436, w: 282, h: 176 }, // market
  { x: 600, y: 902, w: 300, h: 118 },  // gate
  { x: 238, y: 118, w: 192, h: 152 },  // house NW
  { x: 1078, y: 108, w: 192, h: 152 }, // house NE
  { x: 198, y: 812, w: 182, h: 138 },  // house SW
  { x: 1128, y: 812, w: 182, h: 138 }, // house SE
  { x: 1292, y: 268, w: 148, h: 118 }, // pond
  { x: 706, y: 522, w: 88, h: 78 },    // well
  { x: 552, y: 468, w: 56, h: 42 },    // statue
];

const LAMPS: [number, number][] = [
  [640, 470], [860, 470], [640, 700], [860, 700], [520, 330], [980, 330],
];

const CHIMNEYS: [number, number][] = [
  [385, 74], [1225, 64], [338, 768], [1268, 768],
];

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

// ---------------------------------------------------------------- static scenery
let townLayer: HTMLCanvasElement | null = null;

function softShadow(g: Ctx, rx: number, ry: number, a = 0.35) {
  g.fillStyle = `rgba(0,0,0,${a})`;
  ell(g, 0, 0, rx, ry);
  g.fill();
}

/** 2:1 isometric diamond paving — the classic Korean-MMO town square look. */
function drawIsoPaving(g: Ctx, x0: number, y0: number, x1: number, y1: number) {
  // warm irregular rounded cobblestone (classic MMORPG plaza)
  const tones = ['#e6d8b8', '#dccdaa', '#d0c098', '#e2d2b0', '#c8b690', '#eadcbf'];
  g.fillStyle = '#a68e68';
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  const sw = 58, sh = 42;
  const r0 = Math.floor(y0 / sh) - 1, r1 = Math.ceil(y1 / sh) + 1;
  const c0 = Math.floor(x0 / sw) - 1, c1 = Math.ceil(x1 / sw) + 1;
  for (let row = r0; row <= r1; row++) {
    for (let col = c0; col <= c1; col++) {
      const h = hash2f(col * 13.7 + row * 71.3, 5);
      const h2 = hash2f(col * 31.1 + row * 17.7, 6);
      const px = col * sw + (row % 2) * sw * 0.5 + (h - 0.5) * 9;
      const py = row * sh + (h2 - 0.5) * 7;
      const w = sw - 7 - h * 8, hh = sh - 7 - h2 * 6;
      rr(g, px, py, w, hh, Math.min(w, hh) * 0.44);
      g.fillStyle = tones[Math.floor(h * tones.length) % tones.length];
      g.fill();
      g.strokeStyle = 'rgba(102,84,58,0.55)';
      g.lineWidth = 2;
      g.stroke();
      // top-left highlight
      g.strokeStyle = 'rgba(255,250,232,0.35)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(px + w * 0.18, py + 3);
      g.lineTo(px + w * 0.72, py + 3);
      g.stroke();
    }
  }
}

/** Green lawn panel with dense flowers. */
function drawLawn(g: Ctx, x: number, y: number, w: number, h: number, seed: number) {
  rr(g, x, y, w, h, 26);
  shape(g, lg(g, x, y, x, y + h, '#67c455', '#3f9440'), 2, '#2c6a2c');
  // grass texture
  for (let i = 0; i < 90; i++) {
    const gx = x + 10 + hash2f(seed + i, 1) * (w - 20);
    const gy = y + 10 + hash2f(seed + i, 2) * (h - 20);
    g.strokeStyle = i % 3 === 0 ? 'rgba(120,220,110,0.8)' : 'rgba(46,120,50,0.7)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(gx, gy);
    g.lineTo(gx + (hash2f(seed + i, 3) - 0.5) * 8, gy - 7);
    g.stroke();
  }
  // flowers
  const cols = ['#ff7ab0', '#ffe14a', '#ffffff', '#b08cff', '#ff6a5a', '#6ad8ff', '#ffa63c'];
  for (let i = 0; i < 42; i++) {
    const fx = x + 12 + hash2f(seed + i * 3, 4) * (w - 24);
    const fy = y + 12 + hash2f(seed + i * 3, 5) * (h - 24);
    const col = cols[Math.floor(hash2f(seed + i * 3, 6) * cols.length) % cols.length];
    g.fillStyle = col;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      circle(g, fx + Math.cos(a) * 3.4, fy + Math.sin(a) * 3.4, 2.6);
      g.fill();
    }
    g.fillStyle = '#ffd24a';
    circle(g, fx, fy, 2);
    g.fill();
  }
}

/** Low stone curb around a garden bed (classic MMO garden edging). */
function drawIronFence(g: Ctx, x: number, y: number, w: number, h: number) {
  const seg = (ax: number, ay: number, bx: number, by: number) => {
    const len = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.round(len / 46));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const px = ax + (bx - ax) * t, py = ay + (by - ay) * t;
      rr(g, px - 9, py - 12, 18, 12, 3);
      shape(g, lg(g, px, py - 12, px, py, '#ddd0b2', '#9c8a68'), 1.4);
      if (i % 2 === 0) {
        circle(g, px, py - 14, 4.6);
        shape(g, '#c8b896', 1.2);
      }
    }
    g.strokeStyle = '#8d7c5c';
    g.lineWidth = 3.6;
    g.beginPath();
    g.moveTo(ax, ay - 8);
    g.lineTo(bx, by - 8);
    g.stroke();
    g.strokeStyle = 'rgba(255,250,232,0.4)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(ax, ay - 9.6);
    g.lineTo(bx, by - 9.6);
    g.stroke();
  };
  seg(x, y, x + w, y);
  seg(x, y + h, x + w, y + h);
  seg(x, y, x, y + h);
  seg(x + w, y, x + w, y + h);
}

/** Grand stone fountain — the town's centerpiece (classic MMORPG plaza landmark). */
function drawFountain(g: Ctx, x: number, y: number) {
  g.save();
  g.translate(x, y);
  softShadow(g, 118, 30, 0.3);
  // outer stone ring (three steps)
  ell(g, 0, 0, 132, 72);
  shape(g, lg(g, 0, -72, 0, 72, '#c9bca0', '#8d7c5e'), 2.2);
  ell(g, 0, -6, 118, 62);
  shape(g, lg(g, 0, -68, 0, 56, '#e2d4b8', '#a4926e'), 2);
  // rim stones
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rx = Math.cos(a) * 118, ry = Math.sin(a) * 62;
    rr(g, rx - 9, ry - 6, 18, 12, 3);
    shape(g, i % 2 ? '#d6c6a8' : '#c6b494', 1.3);
  }
  // basin water
  ell(g, 0, -8, 102, 52);
  shape(g, lg(g, 0, -60, 0, 44, '#4a9ad8', '#245a9c'), 1.8);
  g.fillStyle = 'rgba(160,220,255,0.32)';
  ell(g, -30, -22, 40, 14, -0.28);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.22)';
  ell(g, 26, 6, 30, 10, -0.2);
  g.fill();
  // pedestal
  rr(g, -22, -66, 44, 58, 6);
  shape(g, lg(g, -22, -66, 22, -8, '#d8caa8', '#96835f'), 1.8);
  rr(g, -30, -74, 60, 12, 3);
  shape(g, '#c6b492', 1.5);
  // upper bowl
  ell(g, 0, -78, 44, 17);
  shape(g, lg(g, 0, -95, 0, -61, '#e6d8ba', '#a28e68'), 1.8);
  ell(g, 0, -81, 36, 11);
  shape(g, '#3a7ec0', 1.4);
  // pillar + golden orb
  rr(g, -8, -118, 16, 42, 4);
  shape(g, lg(g, -8, -118, 8, -76, '#d8caa8', '#96835f'), 1.6);
  circle(g, 0, -132, 15);
  shape(g, rg(g, -5, -142, 3, 17, '#ffe9a0', '#c88a1c'), 1.6);
  circle(g, -5, -137, 4.5);
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.fill();
  // falling water arcs from upper bowl to basin
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * 38, -76);
    g.quadraticCurveTo(s * 62, -48, s * 74, -14);
    g.strokeStyle = 'rgba(170,222,255,0.8)';
    g.lineWidth = 5;
    g.stroke();
    g.beginPath();
    g.moveTo(s * 38, -76);
    g.quadraticCurveTo(s * 60, -50, s * 70, -16);
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.lineWidth = 2;
    g.stroke();
    // splash
    g.fillStyle = 'rgba(220,244,255,0.85)';
    for (let k = 0; k < 3; k++) {
      circle(g, s * (70 + k * 7), -10 - k * 3, 2.6 - k * 0.5);
      g.fill();
    }
  }
  // top spout droplets
  g.fillStyle = 'rgba(200,236,255,0.9)';
  for (const [dx, dy] of [[-12, -112], [10, -116], [0, -108]]) {
    circle(g, dx, dy, 2.4);
    g.fill();
  }
  g.restore();
}

/** Weathered stone statue of a knight on a pedestal (classic town-square landmark). */
function drawStatue(g: Ctx, x: number, y: number) {
  g.save();
  g.translate(x, y);
  softShadow(g, 42, 12, 0.34);
  // pedestal
  rr(g, -30, -22, 60, 22, 4);
  shape(g, lg(g, 0, -22, 0, 0, '#b8ac94', '#7c725c'), 1.8);
  rr(g, -24, -30, 48, 10, 3);
  shape(g, '#c4b89e', 1.5);
  // moss on pedestal
  g.fillStyle = 'rgba(92,116,66,0.4)';
  ell(g, -18, -5, 10, 4);
  g.fill();
  // stone knight
  const stone = lg(g, -14, -92, 14, -28, '#c8bda4', '#8a8068');
  // legs + skirt armor
  rr(g, -10, -52, 8, 26, 3);
  shape(g, stone, 1.5);
  rr(g, 2, -52, 8, 26, 3);
  shape(g, stone, 1.5);
  // torso
  rr(g, -13, -86, 26, 38, 5);
  shape(g, stone, 1.7);
  g.strokeStyle = 'rgba(96,88,68,0.7)';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(-13, -70); g.lineTo(13, -70);
  g.moveTo(0, -86); g.lineTo(0, -52);
  g.stroke();
  // pauldrons
  circle(g, -15, -84, 8);
  shape(g, stone, 1.5);
  circle(g, 15, -84, 8);
  shape(g, stone, 1.5);
  // helm head
  circle(g, 0, -98, 10);
  shape(g, stone, 1.6);
  rr(g, -7, -100, 14, 6, 2);
  shape(g, '#6e6450', 1.2);
  // sword raised
  g.save();
  g.translate(16, -84);
  g.rotate(-0.35);
  rr(g, -3, -46, 6, 46, 2);
  shape(g, lg(g, -3, -46, 3, 0, '#cfc4aa', '#8c8268'), 1.4);
  rr(g, -8, -4, 16, 5, 2);
  shape(g, '#a89c80', 1.2);
  g.restore();
  // shield
  g.beginPath();
  g.moveTo(-22, -82); g.lineTo(-10, -82); g.lineTo(-10, -64);
  g.quadraticCurveTo(-16, -58, -22, -64);
  g.closePath();
  shape(g, lg(g, -22, -82, -12, -58, '#c2b69a', '#847a5e'), 1.5);
  g.restore();
}

function drawTree(g: Ctx, x: number, y: number, s: number, hue: number) {
  g.save();
  g.translate(x, y);
  softShadow(g, 26 * s, 8 * s, 0.32);
  rr(g, -5 * s, -26 * s, 10 * s, 28 * s, 3);
  shape(g, lg(g, -5, 0, 5, 0, '#5a3c28', '#33231a'), 1.6);
  const c1 = mix('#43a855', '#6cc462', hue), c2 = mix('#245c2e', '#38763a', hue);
  for (const [bx, by, br] of [[-16, -34, 22], [16, -36, 21], [0, -56, 26], [-2, -26, 20]] as [number, number, number][]) {
    circle(g, bx * s, by * s, br * s);
    shape(g, lg(g, bx * s - br * s, (by - br) * s, bx * s + br * s, (by + br) * s, c1, c2), 1.8);
  }
  g.fillStyle = 'rgba(190,255,190,0.18)';
  ell(g, -8 * s, -62 * s, 10 * s, 7 * s, -0.5);
  g.fill();
  g.restore();
}

function drawPine(g: Ctx, x: number, y: number, s: number) {
  g.save();
  g.translate(x, y);
  softShadow(g, 20 * s, 7 * s, 0.38);
  rr(g, -4 * s, -22 * s, 8 * s, 24 * s, 2);
  shape(g, lg(g, -4, 0, 4, 0, '#4b3426', '#2d1f18'), 1.4);
  const layers: [number, number, number][] = [[-18, 26, 26], [-42, 21, 24], [-64, 15, 22]];
  for (const [ly, lw, lh] of layers) {
    g.beginPath();
    g.moveTo(0, (ly - lh) * s);
    g.quadraticCurveTo(lw * 0.9 * s, (ly - lh * 0.35) * s, lw * s, ly * s);
    g.quadraticCurveTo(0, (ly - 5) * s, -lw * s, ly * s);
    g.quadraticCurveTo(-lw * 0.9 * s, (ly - lh * 0.35) * s, 0, (ly - lh) * s);
    g.closePath();
    shape(g, lg(g, -lw * s, (ly - lh) * s, lw * 0.6 * s, ly * s, '#2f7a52', '#123423'), 1.6);
  }
  g.restore();
}

function drawHouse(g: Ctx, x: number, y: number, w: number, h: number, roof: string, wall: string) {
  g.save();
  g.translate(x, y);
  softShadow(g, w * 0.55, 14, 0.3);
  // cream stone walls
  rr(g, -w / 2, -h, w, h, 5);
  shape(g, lg(g, 0, -h, 0, 0, lighten(wall, 0.22), darken(wall, 0.1)), 2.2);
  // timber frame beams
  g.strokeStyle = 'rgba(92,62,34,0.85)';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(-w / 2 + 8, -h + 10); g.lineTo(-w / 2 + 8, -8);
  g.moveTo(w / 2 - 8, -h + 10); g.lineTo(w / 2 - 8, -8);
  g.moveTo(-w / 2 + 8, -h * 0.52); g.lineTo(w / 2 - 8, -h * 0.52);
  g.stroke();
  g.lineWidth = 3.4;
  g.beginPath();
  g.moveTo(-w / 2 + 8, -h * 0.9); g.lineTo(-w / 2 + 46, -h * 0.52);
  g.moveTo(w / 2 - 8, -h * 0.9); g.lineTo(w / 2 - 46, -h * 0.52);
  g.stroke();
  // steep gabled roof with tile rows
  const roofY = -h + 6, apex = -h - 62;
  g.beginPath();
  g.moveTo(-w / 2 - 16, roofY);
  g.lineTo(0, apex);
  g.lineTo(w / 2 + 16, roofY);
  g.closePath();
  shape(g, lg(g, 0, apex, 0, roofY, lighten(roof, 0.12), darken(roof, 0.24)), 2.2);
  g.save();
  g.clip();
  // tile rows
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    const yy = apex + (roofY - apex) * t;
    const halfW = (w / 2 + 16) * t;
    g.strokeStyle = 'rgba(60,20,10,0.4)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-halfW, yy);
    g.quadraticCurveTo(0, yy + 7, halfW, yy);
    g.stroke();
    g.strokeStyle = 'rgba(255,190,150,0.22)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(-halfW, yy + 2.4);
    g.quadraticCurveTo(0, yy + 9.4, halfW, yy + 2.4);
    g.stroke();
  }
  g.restore();
  // ridge cap + eaves
  g.strokeStyle = darken(roof, 0.34);
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(-w / 2 - 16, roofY);
  g.lineTo(w / 2 + 16, roofY);
  g.stroke();
  rr(g, -12, apex - 8, 24, 12, 4);
  shape(g, darken(roof, 0.18), 1.6);
  // arched door
  g.beginPath();
  g.moveTo(-16, -4);
  g.lineTo(-16, -34);
  g.arc(0, -34, 16, Math.PI, 0);
  g.lineTo(16, -4);
  g.closePath();
  shape(g, lg(g, 0, -54, 0, -4, '#6a4526', '#3c2612'), 1.8);
  g.strokeStyle = 'rgba(30,16,6,0.7)';
  g.lineWidth = 1.4;
  for (let i = -1; i <= 1; i++) {
    g.beginPath();
    g.moveTo(i * 8, -6);
    g.lineTo(i * 8, -40 + Math.abs(i) * 6);
    g.stroke();
  }
  // warm windows with shutters
  for (const wx of [-w / 2 + 30, w / 2 - 46]) {
    rr(g, wx - 4, -h + 32, 26, 26, 3);
    shape(g, '#6a4526', 1.5);
    rr(g, wx, -h + 36, 18, 18, 2);
    shape(g, lg(g, wx, -h + 36, wx + 18, -h + 54, '#ffe6a8', '#ffb648'), 1.4);
    g.strokeStyle = 'rgba(70,40,14,0.8)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(wx + 9, -h + 36); g.lineTo(wx + 9, -h + 54);
    g.moveTo(wx, -h + 45); g.lineTo(wx + 18, -h + 45);
    g.stroke();
  }
  // chimney with smoke
  rr(g, w * 0.24, -h - 52, 18, 48, 3);
  shape(g, lg(g, 0, -h - 52, 0, -h - 4, '#9a5c3c', '#5c3220'), 1.8);
  g.fillStyle = 'rgba(220,214,208,0.5)';
  for (const [sx, sy, sr] of [[w * 0.24 + 9, -h - 62, 7], [w * 0.24 + 16, -h - 76, 9], [w * 0.24 + 8, -h - 92, 11]] as [number, number, number][]) {
    circle(g, sx, sy, sr);
    g.fill();
  }
  g.restore();
}


function drawSmithy(g: Ctx, x: number, y: number) {
  drawHouse(g, x, y, 258, 188, '#a03c22', '#e2d2b0');
  g.save();
  g.translate(x, y);
  // forge opening
  rr(g, 60, -96, 86, 96, 6);
  shape(g, '#241008', 2);
  rr(g, 70, -70, 66, 70, 5);
  shape(g, lg(g, 0, -70, 0, 0, '#ff9a3a', '#8a2c0c'), 1.6);
  // anvil
  g.fillStyle = OUT;
  rr(g, -64, -22, 44, 12, 3);
  shape(g, '#3c3c48', 1.6);
  rr(g, -52, -12, 20, 12, 2);
  shape(g, '#2c2c38', 1.4);
  // weapon rack
  for (let i = 0; i < 3; i++) {
    const wx = -108 + i * 18;
    g.strokeStyle = OUT;
    g.lineWidth = 4.4;
    g.beginPath();
    g.moveTo(wx, -6);
    g.lineTo(wx + 10, -84);
    g.stroke();
    g.strokeStyle = '#b8c0cc';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(wx, -6);
    g.lineTo(wx + 10, -84);
    g.stroke();
    g.fillStyle = '#d8e0ea';
    g.beginPath();
    g.moveTo(wx + 11, -86);
    g.lineTo(wx + 7, -76);
    g.lineTo(wx + 14, -78);
    g.closePath();
    g.fill();
  }
  g.restore();
}

function drawMarket(g: Ctx, x: number, y: number) {
  g.save();
  g.translate(x, y);
  softShadow(g, 150, 16, 0.32);
  // counter
  rr(g, -130, -58, 260, 58, 6);
  shape(g, lg(g, 0, -58, 0, 0, '#8a6238', '#54381e'), 2);
  // posts
  for (const px of [-124, 124]) {
    rr(g, px - 6, -148, 12, 148, 3);
    shape(g, lg(g, px - 6, -148, px + 6, 0, '#7a5230', '#422c16'), 1.6);
  }
  // scalloped canopy
  g.beginPath();
  g.moveTo(-142, -142);
  g.lineTo(142, -142);
  g.lineTo(142, -118);
  for (let i = 7; i >= 0; i--) {
    const cx0 = -142 + (i + 0.5) * 35.5;
    g.quadraticCurveTo(cx0, -96, -142 + i * 35.5, -118);
  }
  g.closePath();
  shape(g, '#c8383c', 2);
  // canopy stripes
  g.save();
  g.clip();
  for (let i = 0; i < 4; i++) {
    g.fillStyle = '#f2e2c0';
    g.fillRect(-142 + i * 71, -144, 35.5, 30);
  }
  g.restore();
  // crates & goods
  for (const [cx0, cy0, cw] of [[-96, -20, 34], [-58, -14, 26], [84, -18, 30]] as [number, number, number][]) {
    rr(g, cx0, cy0 - cw, cw, cw, 3);
    shape(g, lg(g, cx0, cy0 - cw, cx0, cy0, '#a87c44', '#6e4c24'), 1.6);
    g.strokeStyle = 'rgba(60,32,10,0.7)';
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(cx0, cy0 - cw); g.lineTo(cx0, cy0);
    g.moveTo(cx0, cy0 - cw / 2); g.lineTo(cx0 + cw, cy0 - cw / 2);
    g.stroke();
  }
  g.restore();
}

function drawHall(g: Ctx, x: number, y: number) {
  g.save();
  g.translate(x, y);
  softShadow(g, 210, 18, 0.32);
  // steps
  rr(g, -150, -22, 300, 22, 4);
  shape(g, lg(g, 0, -22, 0, 0, '#cfc0a2', '#8e7c5c'), 1.8);
  // walls
  rr(g, -170, -190, 340, 170, 6);
  shape(g, lg(g, 0, -190, 0, -22, '#eadfc4', '#b4a180'), 2.2);
  // stone block seams
  g.strokeStyle = 'rgba(122,102,72,0.35)';
  g.lineWidth = 1.6;
  for (let i = 1; i < 5; i++) {
    g.beginPath();
    g.moveTo(-166, -22 - i * 34);
    g.lineTo(166, -22 - i * 34);
    g.stroke();
  }
  // pillars
  for (const px of [-142, -78, 78, 142]) {
    rr(g, px - 13, -180, 26, 160, 4);
    shape(g, lg(g, px - 13, -180, px + 13, -20, '#f2e8d0', '#a6906c'), 1.8);
    rr(g, px - 18, -186, 36, 12, 3);
    shape(g, '#c8b896', 1.4);
    rr(g, px - 18, -32, 36, 12, 3);
    shape(g, '#c8b896', 1.4);
  }
  // arch doorway
  g.beginPath();
  g.moveTo(-44, -24);
  g.lineTo(-44, -108);
  g.arc(0, -108, 44, Math.PI, 0);
  g.lineTo(44, -24);
  g.closePath();
  shape(g, lg(g, 0, -152, 0, -24, '#4a2c14', '#201006'), 2.2);
  // door leaves
  for (const s of [-1, 1]) {
    rr(g, s * 4 - (s > 0 ? 0 : 36), -22, 36, 78, 3);
    shape(g, lg(g, 0, -100, 0, -22, '#7c4c26', '#4a2a12'), 1.6);
    g.fillStyle = '#e0b64a';
    circle(g, s * 24, -58, 3.4);
    shape(g, '#e0b64a', 1.1);
  }
  // rose window
  circle(g, 0, -158, 30);
  shape(g, '#3a2c5c', 2);
  circle(g, 0, -158, 24);
  shape(g, lg(g, -24, -182, 24, -134, '#ffd98a', '#e8862c'), 1.6);
  g.strokeStyle = 'rgba(70,40,14,0.8)';
  g.lineWidth = 2.2;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI;
    g.beginPath();
    g.moveTo(-Math.cos(a) * 24, -158 - Math.sin(a) * 24);
    g.lineTo(Math.cos(a) * 24, -158 + Math.sin(a) * 24);
    g.stroke();
  }
  // big tiled roof
  g.beginPath();
  g.moveTo(-198, -186);
  g.lineTo(0, -282);
  g.lineTo(198, -186);
  g.closePath();
  shape(g, lg(g, 0, -282, 0, -186, '#d8622e', '#8e3014'), 2.4);
  g.save();
  g.clip();
  for (let i = 1; i < 7; i++) {
    const t = i / 7;
    const yy = -282 + 96 * t;
    const halfW = 198 * t;
    g.strokeStyle = 'rgba(70,22,8,0.42)';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(-halfW, yy);
    g.quadraticCurveTo(0, yy + 9, halfW, yy);
    g.stroke();
    g.strokeStyle = 'rgba(255,190,150,0.2)';
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(-halfW, yy + 2.6);
    g.quadraticCurveTo(0, yy + 11.6, halfW, yy + 2.6);
    g.stroke();
  }
  g.restore();
  // ridge + finial
  g.strokeStyle = '#7c2c12';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(-198, -186);
  g.lineTo(198, -186);
  g.stroke();
  rr(g, -14, -296, 28, 16, 5);
  shape(g, '#b04c22', 1.8);
  circle(g, 0, -304, 7);
  shape(g, '#e0b64a', 1.4);
  // banners flanking the door
  for (const bx of [-110, 110]) {
    rr(g, bx - 2, -172, 4, 24, 2);
    shape(g, '#5c4020', 1.2);
    g.beginPath();
    g.moveTo(bx - 15, -156);
    g.lineTo(bx + 15, -156);
    g.lineTo(bx + 15, -78);
    g.lineTo(bx, -92);
    g.lineTo(bx - 15, -78);
    g.closePath();
    shape(g, lg(g, bx, -156, bx, -78, '#c8383c', '#7c1c22'), 1.6);
    circle(g, bx, -128, 9);
    shape(g, '#e8c268', 1.3);
  }
  g.restore();
}

function drawGate(g: Ctx, x: number, y: number) {
  g.save();
  g.translate(x, y);
  softShadow(g, 170, 16, 0.34);
  // road through the arch
  rr(g, -60, -20, 120, 120, 4);
  shape(g, lg(g, 0, -20, 0, 100, '#6e5c44', '#4a3c2c'), 1.6);
  // towers
  for (const tx of [-122, 122]) {
    rr(g, tx - 40, -160, 80, 160, 8);
    shape(g, lg(g, tx - 40, -160, tx + 40, 0, '#e6d8bc', '#9c8a68'), 2.2);
    // stone seams
    g.strokeStyle = 'rgba(122,102,72,0.35)';
    g.lineWidth = 1.5;
    for (let i = 1; i < 5; i++) {
      g.beginPath();
      g.moveTo(tx - 38, -160 + i * 32);
      g.lineTo(tx + 38, -160 + i * 32);
      g.stroke();
    }
    // crenellations
    for (let i = 0; i < 3; i++) {
      rr(g, tx - 34 + i * 24, -180, 16, 22, 2);
      shape(g, '#d2c2a2', 1.6);
    }
    // torch
    rr(g, tx - 5, -132, 10, 22, 2);
    shape(g, '#3c2c1c', 1.4);
    circle(g, tx, -142, 8);
    shape(g, lg(g, tx, -152, tx, -132, '#ffd24a', '#ff7a1c'), 1.2);
  }
  // arch
  g.beginPath();
  g.moveTo(-82, -8);
  g.lineTo(-82, -110);
  g.arc(0, -110, 82, Math.PI, 0);
  g.lineTo(82, -8);
  g.closePath();
  shape(g, lg(g, 0, -192, 0, -8, '#efe2c6', '#a8946e'), 2.4);
  // dark opening
  g.beginPath();
  g.moveTo(-58, -8);
  g.lineTo(-58, -104);
  g.arc(0, -104, 58, Math.PI, 0);
  g.lineTo(58, -8);
  g.closePath();
  shape(g, lg(g, 0, -160, 0, -8, '#2c2418', '#120c06'), 1.8);
  // open doors
  for (const s of [-1, 1]) {
    g.save();
    g.translate(s * 58, -8);
    g.scale(s, 1);
    rr(g, -46, -120, 46, 120, 5);
    shape(g, lg(g, -46, -120, 0, 0, '#7a4c26', '#4a2c14'), 1.8);
    g.strokeStyle = 'rgba(40,20,8,0.8)';
    g.lineWidth = 1.6;
    for (let i = 1; i < 4; i++) {
      g.beginPath();
      g.moveTo(-46, -i * 28);
      g.lineTo(0, -i * 28);
      g.stroke();
    }
    g.restore();
  }
  g.restore();
}

function drawFlag(g: Ctx, x: number, y: number, t: number, col: string) {
  g.save();
  g.translate(x, y);
  // tall banner pole with gold finial
  rr(g, -3.2, -108, 6.4, 108, 2);
  shape(g, lg(g, -3, -108, 3, 0, '#5c4020', '#2e1e10'), 1.5);
  circle(g, 0, -112, 5);
  shape(g, '#e0b64a', 1.3);
  // long swallow-tail pennant
  const wave = Math.sin(t * 2.4 + x * 0.05) * 7;
  g.beginPath();
  g.moveTo(3, -102);
  g.quadraticCurveTo(30, -97 + wave, 54, -90 + wave * 0.5);
  g.lineTo(54, -36 + wave * 0.5);
  g.quadraticCurveTo(44, -42 + wave * 0.4, 34, -38 + wave * 0.4);
  g.quadraticCurveTo(24, -34 + wave * 0.3, 12, -30 + wave * 0.3);
  g.lineTo(3, -34);
  g.closePath();
  shape(g, lg(g, 3, -102, 54, -36, lighten(col, 0.14), darken(col, 0.2)), 1.7);
  // emblem
  circle(g, 22, -72, 8);
  shape(g, '#e8c268', 1.3);
  g.restore();
}

function drawLamp(g: Ctx, x: number, y: number) {
  g.save();
  g.translate(x, y);
  softShadow(g, 12, 5, 0.3);
  rr(g, -3.4, -56, 6.8, 56, 2);
  shape(g, lg(g, -3, -56, 3, 0, '#5c4a34', '#2e2418'), 1.4);
  rr(g, -9, -72, 18, 18, 3);
  shape(g, lg(g, -9, -72, 9, -54, '#ffd98a', '#ff9a2c'), 1.5);
  rr(g, -11, -77, 22, 6, 2);
  shape(g, '#3c2c1c', 1.3);
  g.restore();
}

function buildTownLayer(): HTMLCanvasElement {
  if (townLayer) return townLayer;
  const Q = 1.5;
  const c = makeCanvas(WORLD_W * Q, WORLD_H * Q);
  const g = c.getContext('2d')!;
  g.scale(Q, Q);

  // isometric stone paving everywhere (classic 2D-MMO town square)
  drawIsoPaving(g, -20, -20, WORLD_W + 20, WORLD_H + 20);

  // circular plaza medallion around the fountain
  circle(g, 750, 585, 235);
  shape(g, 'rgba(255,250,232,0.12)', 5, 'rgba(110,94,66,0.5)');
  circle(g, 750, 585, 158);
  shape(g, 'rgba(255,250,232,0.08)', 3.5, 'rgba(110,94,66,0.4)');
  circle(g, 750, 585, 66);
  shape(g, 'rgba(255,250,232,0.1)', 3, 'rgba(110,94,66,0.4)');

  // garden lawns with black iron fences
  const lawns: [number, number, number, number][] = [
    [460, 380, 170, 200], [870, 380, 170, 200],
    [40, 620, 140, 220], [1330, 620, 130, 220],
    [560, 320, 380, 88],
    [420, 880, 155, 118], [925, 880, 155, 118],
  ];
  lawns.forEach(([lx, ly, lw, lh], i) => {
    drawLawn(g, lx, ly, lw, lh, i * 97 + 13);
    drawIronFence(g, lx - 10, ly - 10, lw + 20, lh + 20);
  });

  // buildings & scenery
  drawHall(g, 750, 288);
  drawSmithy(g, 309, 620);
  drawMarket(g, 1199, 612);
  drawGate(g, 750, 1020);
  drawFountain(g, 750, 570);
  drawStatue(g, 580, 510);
  drawHouse(g, 334, 270, 192, 152, '#c8542e', '#e8dcc2');
  drawHouse(g, 1174, 260, 192, 152, '#c86a2e', '#e8dcc2');
  drawHouse(g, 289, 950, 182, 138, '#4c7c3c', '#e0d2b4');
  drawHouse(g, 1219, 950, 182, 138, '#a04a38', '#e0d2b4');

  // pond
  g.save();
  ell(g, 1366, 327, 78, 62);
  shape(g, lg(g, 1288, 265, 1444, 389, '#3a6288', '#24405c'), 2);
  g.fillStyle = 'rgba(160,220,255,0.22)';
  ell(g, 1348, 310, 34, 16, -0.35);
  g.fill();
  g.restore();

  // trees
  const trees: [number, number, number, number][] = [
    [96, 180, 1.15, 0.1], [150, 320, 0.95, 0.5], [80, 480, 1.05, 0.25], [120, 660, 0.9, 0.7],
    [86, 900, 1.1, 0.35], [420, 60, 0.95, 0.55], [560, 150, 0.8, 0.2], [610, 950, 1.0, 0.4],
    [470, 880, 0.85, 0.6], [1420, 120, 1.1, 0.15], [1330, 170, 0.9, 0.5], [1430, 480, 1.0, 0.3],
    [1400, 640, 0.85, 0.65], [1430, 880, 1.05, 0.45], [960, 60, 0.9, 0.2], [890, 980, 0.95, 0.5],
    [1010, 880, 0.8, 0.3], [520, 350, 0.8, 0.55], [985, 330, 0.85, 0.15], [1310, 720, 0.75, 0.4],
  ];
  for (const [tx, ty, ts, th] of trees) {
    if ((tx > 560 && tx < 940 && ty > 70 && ty < 300) || (tx > 640 && tx < 860)) continue;
    drawTree(g, tx, ty, ts, th);
  }
  drawPine(g, 200, 60, 1.1);
  drawPine(g, 1470, 320, 1.0);
  drawPine(g, 60, 760, 1.05);
  drawPine(g, 1460, 720, 0.95);

  // lamp posts
  for (const [lx, ly] of LAMPS) drawLamp(g, lx, ly);

  // fences along the edges
  const fence = (x0: number, y0: number, x1: number, y1: number) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.floor(len / 42);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t;
      rr(g, px - 3.4, py - 22, 6.8, 22, 2);
      shape(g, '#6a4a2c', 1.3);
    }
    g.strokeStyle = '#5c3e22';
    g.lineWidth = 4.6;
    g.beginPath();
    g.moveTo(x0, y0 - 16); g.lineTo(x1, y1 - 16);
    g.moveTo(x0, y0 - 7); g.lineTo(x1, y1 - 7);
    g.stroke();
    g.strokeStyle = OUT;
    g.lineWidth = 6.6;
    g.beginPath();
    g.moveTo(x0, y0 - 16); g.lineTo(x1, y1 - 16);
    g.stroke();
    g.strokeStyle = '#5c3e22';
    g.lineWidth = 4.6;
    g.beginPath();
    g.moveTo(x0, y0 - 16); g.lineTo(x1, y1 - 16);
    g.stroke();
  };
  fence(20, 1010, 560, 1010);
  fence(940, 1010, 1480, 1010);
  fence(20, 30, 1480, 30);
  fence(30, 30, 30, 1010);
  fence(1470, 30, 1470, 1010);

  townLayer = c;
  return c;
}

// ---------------------------------------------------------------- live scene
export class Town {
  time = 0;
  gateAccent: string;
  formId = 'squire';
  player = { x: SPAWN.x, y: SPAWN.y, vx: 0, vy: 0, face: 1, moving: false, walkT: 0 };
  cam = { x: SPAWN.x, y: SPAWN.y };
  nearNpc: TownNpc | null = null;

  constructor(gateAccent = '#7dff8a') {
    this.gateAccent = gateAccent;
  }

  update(dt: number, ix: number, iy: number) {
    this.time += dt;
    const P = this.player;
    const m = Math.hypot(ix, iy);
    if (m > 1) {
      ix /= m;
      iy /= m;
    }
    const sp = 235;
    const k = Math.min(1, dt * 12);
    P.vx += (ix * sp - P.vx) * k;
    P.vy += (iy * sp - P.vy) * k;
    P.x += P.vx * dt;
    P.y += P.vy * dt;
    P.x = clamp(P.x, 56, WORLD_W - 56);
    P.y = clamp(P.y, 64, WORLD_H - 36);
    // simple AABB push-out for buildings
    const r = 16;
    for (const c of COLLIDERS) {
      const x0 = c.x - r, x1 = c.x + c.w + r, y0 = c.y - r, y1 = c.y + c.h + r;
      if (P.x > x0 && P.x < x1 && P.y > y0 && P.y < y1) {
        const dl = P.x - x0, dr = x1 - P.x, dt2 = P.y - y0, db = y1 - P.y;
        const mn = Math.min(dl, dr, dt2, db);
        if (mn === dl) P.x = x0;
        else if (mn === dr) P.x = x1;
        else if (mn === dt2) P.y = y0;
        else P.y = y1;
      }
    }
    P.moving = Math.hypot(P.vx, P.vy) > 16;
    if (Math.abs(ix) > 0.15) P.face = ix > 0 ? 1 : -1;
    P.walkT += dt;
    // nearest npc
    let best: TownNpc | null = null;
    let bestD = 128;
    for (const n of TOWN_NPCS) {
      const d = Math.hypot(n.x - P.x, n.y - P.y);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    this.nearNpc = best;
    // camera
    const ck = Math.min(1, dt * 6);
    this.cam.x += (P.x - this.cam.x) * ck;
    this.cam.y += (P.y - this.cam.y) * ck;
  }

  render(ctx: Ctx, W: number, H: number, dpr: number, now: number) {
    const layer = buildTownLayer();
    const zoom = clamp(Math.min(W / 920, H / 580), 0.62, 1.3);
    const hw = W / 2 / zoom, hh = H / 2 / zoom;
    const cx = WORLD_W > hw * 2 ? clamp(this.cam.x, hw, WORLD_W - hw) : WORLD_W / 2;
    const cy = WORLD_H > hh * 2 ? clamp(this.cam.y, hh, WORLD_H - hh) : WORLD_H / 2;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#0e1c14';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-cx, -cy);
    ctx.drawImage(layer, 0, 0, WORLD_W, WORLD_H);

    // animated glows
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, '#ff9a4a', 750, 210, 130 + Math.sin(now * 1.6) * 10, 0.3);
    drawGlow(ctx, '#ff8a3a', 379, 556, 95 + Math.sin(now * 7) * 8, 0.4);
    drawGlow(ctx, this.gateAccent, 750, 946, 150 + Math.sin(now * 1.1) * 12, 0.26);
    for (const [lx, ly] of LAMPS) {
      const flick = 0.28 + Math.sin(now * 9 + lx) * 0.05;
      drawGlow(ctx, '#ffd9a0', lx, ly - 56, 62, flick);
    }
    drawGlow(ctx, '#ffb35a', 750 - 122, 1020 - 142, 55 + Math.sin(now * 8) * 6, 0.35);
    drawGlow(ctx, '#ffb35a', 750 + 122, 1020 - 142, 55 + Math.sin(now * 8.6) * 6, 0.35);
    ctx.globalCompositeOperation = 'source-over';

    // chimney smoke
    for (const [sx, sy] of CHIMNEYS) {
      for (let i = 0; i < 3; i++) {
        const t = ((now * 16 + i * 34) % 102) / 102;
        const a = (1 - t) * 0.22;
        ctx.fillStyle = `rgba(200,200,210,${a})`;
        circle(ctx, sx + Math.sin(now * 0.8 + i * 2) * 10, sy - 44 - t * 84, 5 + t * 11);
        ctx.fill();
      }
    }

    // flags
    drawFlag(ctx, 750 - 190, 288 - 178, now, '#c8383c');
    drawFlag(ctx, 750 + 184, 288 - 178, now, '#c8a03c');

    // pond sparkles
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const px = 1366 + Math.sin(now * 0.9 + i * 2.2) * 48;
      const py = 327 + Math.cos(now * 0.7 + i * 1.6) * 34;
      const tw = Math.max(0, Math.sin(now * 2.2 + i * 2.8)) * 0.5;
      drawGlow(ctx, '#bfe8ff', px, py, 6, tw);
    }
    // fountain water shimmer & gold orb gleam
    for (let i = 0; i < 8; i++) {
      const a = now * 1.4 + i * 0.785;
      const rx = Math.cos(a) * 78, ry = Math.sin(a) * 34;
      const tw = Math.max(0, Math.sin(now * 3 + i * 1.9)) * 0.55;
      drawGlow(ctx, i % 3 === 0 ? '#ffffff' : '#8fd8ff', 750 + rx, 562 + ry, 7, tw);
    }
    drawGlow(ctx, '#ffe9a0', 750, 570 - 132, 26 + Math.sin(now * 2.4) * 4, 0.5);
    ctx.globalCompositeOperation = 'source-over';

    // characters, sorted by y (with shadows)
    type Drawable = { y: number; draw: () => void };
    const drawables: Drawable[] = [];
    for (const n of TOWN_NPCS) {
      const face = Math.abs(this.player.x - n.x) > 14 ? (this.player.x > n.x ? 1 : -1) : n.face;
      drawables.push({
        y: n.y,
        draw: () => {
          ctx.save();
          ctx.translate(n.x, n.y + 12);
          drawCharacter(ctx, FORMS[n.formId], now + n.x * 0.13, { moving: false, face, scale: 1.2 });
          ctx.restore();
          if (n.id === 'wayfinder') {
            const bob = Math.sin(now * 2.6) * 5;
            ctx.save();
            ctx.font = '900 26px "Trebuchet MS", sans-serif';
            ctx.textAlign = 'center';
            ctx.lineWidth = 5;
            ctx.strokeStyle = 'rgba(20,10,4,0.85)';
            ctx.strokeText('!', n.x, n.y - 108 + bob);
            ctx.fillStyle = '#ffd24a';
            ctx.fillText('!', n.x, n.y - 108 + bob);
            ctx.restore();
          }
        },
      });
    }
    const P = this.player;
    drawables.push({
      y: P.y,
      draw: () => {
        ctx.save();
        ctx.translate(P.x, P.y + 12);
        drawCharacter(ctx, FORMS[this.formId] ?? FORMS.squire, P.walkT, {
          moving: P.moving, face: P.face, scale: 1.2,
        });
        ctx.restore();
      },
    });
    drawables.sort((a, b) => a.y - b.y);
    // shadows
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    for (const n of TOWN_NPCS) {
      ell(ctx, n.x, n.y + 14, 22, 7);
      ctx.fill();
    }
    ell(ctx, P.x, P.y + 14, 22, 7);
    ctx.fill();
    for (const d of drawables) d.draw();

    // name labels — classic yellow MMO name plates
    ctx.save();
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    const namePlate = (name: string, sub: string | null, x: number, y: number, bright: boolean) => {
      ctx.font = '800 15px "Trebuchet MS", sans-serif';
      const w = ctx.measureText(name).width + 18;
      rr(ctx, x - w / 2, y - 16, w, 21, 5);
      ctx.fillStyle = bright ? 'rgba(255,226,122,0.95)' : 'rgba(255,214,86,0.82)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(120,86,20,0.7)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#3a2808';
      ctx.fillText(name, x, y - 0.5);
      if (sub) {
        ctx.font = '700 11px "Trebuchet MS", sans-serif';
        const w2 = ctx.measureText(sub).width + 12;
        rr(ctx, x - w2 / 2, y + 8, w2, 17, 4);
        ctx.fillStyle = 'rgba(60,42,12,0.72)';
        ctx.fill();
        ctx.fillStyle = '#ffe9a8';
        ctx.fillText(sub, x, y + 20);
      }
    };
    for (const n of TOWN_NPCS) {
      namePlate(n.name, n.role, n.x, n.y - 102, this.nearNpc?.id === n.id);
    }
    // player label (their current form)
    const pForm = FORMS[this.formId];
    if (pForm) {
      ctx.font = '800 13px "Trebuchet MS", sans-serif';
      const w = ctx.measureText(pForm.name).width + 14;
      rr(ctx, P.x - w / 2, P.y - 88, w, 19, 5);
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.fill();
      ctx.fillStyle = '#2c2418';
      ctx.fillText(pForm.name, P.x, P.y - 74.5);
    }
    ctx.restore();

    // fireflies
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 22; i++) {
      const bx = ((hash2f(i, 1) * WORLD_W + Math.sin(now * 0.5 + i * 1.9) * 60) % WORLD_W + WORLD_W) % WORLD_W;
      const by = ((hash2f(i, 2) * WORLD_H + Math.cos(now * 0.4 + i * 2.3) * 50) % WORLD_H + WORLD_H) % WORLD_H;
      const tw = Math.max(0, Math.sin(now * 1.5 + i * 2.7)) * 0.55 + 0.08;
      drawGlow(ctx, i % 3 === 0 ? '#ffe9a0' : '#b6ff9a', bx, by, 7, tw * 0.6);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();

    // vignette
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.hypot(W, H) * 0.68);
    vg.addColorStop(0, 'rgba(6,3,16,0)');
    vg.addColorStop(1, 'rgba(6,3,16,0.38)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }
}

// small deterministic hash for ambient placement
function hash2f(i: number, s: number): number {
  const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return x - Math.floor(x);
}
