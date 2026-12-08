// Havenfall Town: the walkable hub where the player starts, talks to NPCs
// and departs on expeditions. The static scenery is baked once into an
// offscreen layer; characters, glows and ambient life are drawn per frame.
import { FORMS } from './data';
import { drawCharacter } from './chars';
import { Ctx, OUT, circle, darken, drawGlow, ell, lg, lighten, makeCanvas, mix, rr, shape } from './art';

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
    id: 'wayfinder', name: 'Wayfinder Elowen', role: 'Choose a destination', formId: 'mage', x: 750, y: 830, face: -1,
    greet: 'The waystones are lit, wanderer. Tell me — where does your path lead tonight?',
  },
  {
    id: 'quartermaster', name: 'Quartermaster Rook', role: 'Permanent blessings', formId: 'thief', x: 1022, y: 618, face: -1,
    greet: 'Coin spends the same no matter where you come back from. Care to invest in a few blessings?',
  },
  {
    id: 'armorer', name: 'Armorer Brom', role: 'Gear & upgrades', formId: 'squire', x: 478, y: 618, face: 1,
    greet: 'Bring me your plunder and I will make it sing — or salvage it into something better.',
  },
  {
    id: 'mentor', name: 'Mentor Seraphine', role: 'Classes & rebirth', formId: 'priest', x: 750, y: 396, face: 1,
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
];

const LAMPS: [number, number][] = [
  [620, 420], [880, 420], [620, 740], [880, 740], [660, 336], [840, 336],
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

function drawTree(g: Ctx, x: number, y: number, s: number, hue: number) {
  g.save();
  g.translate(x, y);
  softShadow(g, 26 * s, 8 * s, 0.38);
  rr(g, -5 * s, -26 * s, 10 * s, 28 * s, 3);
  shape(g, lg(g, -5, 0, 5, 0, '#5a3c28', '#33231a'), 1.6);
  const c1 = mix('#3a8f4a', '#58a852', hue), c2 = mix('#1c4226', '#2c5a2e', hue);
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
  softShadow(g, w * 0.55, 14, 0.32);
  // walls
  rr(g, -w / 2, -h, w, h, 6);
  shape(g, lg(g, 0, -h, 0, 0, lighten(wall, 0.12), darken(wall, 0.12)), 2);
  // roof
  g.beginPath();
  g.moveTo(-w / 2 - 12, -h + 4);
  g.lineTo(0, -h - 52);
  g.lineTo(w / 2 + 12, -h + 4);
  g.closePath();
  shape(g, lg(g, 0, -h - 52, 0, -h + 4, lighten(roof, 0.14), darken(roof, 0.2)), 2);
  // door
  rr(g, -15, -36, 30, 36, 4);
  shape(g, '#4a3020', 1.8);
  circle(g, 8, -19, 2.4);
  shape(g, '#e8c268', 1.2);
  // windows
  for (const wx of [-w / 2 + 26, w / 2 - 42]) {
    rr(g, wx, -h + 34, 18, 18, 3);
    shape(g, '#ffd98a', 1.6);
    g.strokeStyle = 'rgba(60,30,10,0.7)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(wx + 9, -h + 34); g.lineTo(wx + 9, -h + 52);
    g.moveTo(wx, -h + 43); g.lineTo(wx + 18, -h + 43);
    g.stroke();
  }
  // chimney
  rr(g, w * 0.22, -h - 44, 18, 40, 3);
  shape(g, lg(g, 0, -h - 44, 0, -h - 4, '#7a4a34', '#4a2c1e'), 1.8);
  g.restore();
}

function drawWell(g: Ctx, x: number, y: number) {
  g.save();
  g.translate(x, y);
  softShadow(g, 46, 14, 0.35);
  ell(g, 0, 0, 42, 24);
  shape(g, lg(g, 0, -24, 0, 24, '#8d8478', '#5c554c'), 2);
  ell(g, 0, -4, 32, 17);
  shape(g, '#243a4c', 1.8);
  ell(g, 0, -4, 32, 17);
  g.fillStyle = '#3a6288';
  g.fill();
  for (const px of [-30, 30]) {
    rr(g, px - 4, -58, 8, 58, 3);
    shape(g, lg(g, px - 4, -58, px + 4, 0, '#6a4a2e', '#3c2818'), 1.6);
  }
  // little roof
  g.beginPath();
  g.moveTo(-44, -58);
  g.lineTo(0, -82);
  g.lineTo(44, -58);
  g.closePath();
  shape(g, lg(g, 0, -82, 0, -58, '#a8482c', '#6e2c18'), 1.8);
  g.restore();
}

function drawSmithy(g: Ctx, x: number, y: number) {
  drawHouse(g, x, y, 258, 188, '#8a3020', '#7a6248');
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
  softShadow(g, 210, 18, 0.34);
  // steps
  rr(g, -150, -22, 300, 22, 4);
  shape(g, lg(g, 0, -22, 0, 0, '#8a8098', '#564e66'), 1.8);
  // walls
  rr(g, -170, -190, 340, 170, 6);
  shape(g, lg(g, 0, -190, 0, -22, '#7a6a94', '#4c4060'), 2);
  // pillars
  for (const px of [-142, -78, 78, 142]) {
    rr(g, px - 12, -176, 24, 156, 4);
    shape(g, lg(g, px - 12, -176, px + 12, -22, '#9a8ab4', '#5e5274'), 1.8);
  }
  // arch doorway
  g.beginPath();
  g.moveTo(-44, -24);
  g.lineTo(-44, -108);
  g.arc(0, -108, 44, Math.PI, 0);
  g.lineTo(44, -24);
  g.closePath();
  shape(g, lg(g, 0, -152, 0, -24, '#2c1650', '#140826'), 2);
  // roof
  g.beginPath();
  g.moveTo(-192, -186);
  g.lineTo(0, -262);
  g.lineTo(192, -186);
  g.closePath();
  shape(g, lg(g, 0, -262, 0, -186, '#6e3ca8', '#341858'), 2.2);
  // banners
  for (const bx of [-110, 110]) {
    rr(g, bx - 14, -170, 28, 84, 3);
    shape(g, lg(g, bx, -170, bx, -86, '#7c4fd0', '#4a2890'), 1.6);
    g.fillStyle = '#e8c268';
    circle(g, bx, -132, 8);
    shape(g, '#e8c268', 1.2);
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
    shape(g, lg(g, tx - 40, -160, tx + 40, 0, '#8d8478', '#575046'), 2);
    // crenellations
    for (let i = 0; i < 3; i++) {
      rr(g, tx - 34 + i * 24, -180, 16, 22, 2);
      shape(g, '#7c746a', 1.6);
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
  shape(g, lg(g, 0, -192, 0, -8, '#9a8c7c', '#5c5246'), 2.2);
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
  rr(g, -3, -86, 6, 86, 2);
  shape(g, lg(g, -3, -86, 3, 0, '#6a5238', '#3c2c1c'), 1.4);
  const wave = Math.sin(t * 2.4 + x * 0.05) * 6;
  g.beginPath();
  g.moveTo(3, -82);
  g.quadraticCurveTo(28, -78 + wave, 52, -70 + wave * 0.5);
  g.lineTo(52, -40 + wave * 0.5);
  g.quadraticCurveTo(28, -46 + wave, 3, -50);
  g.closePath();
  shape(g, lg(g, 3, -82, 52, -40, lighten(col, 0.12), darken(col, 0.18)), 1.6);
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

  // grass base + texture
  g.fillStyle = '#2c4a35';
  g.fillRect(0, 0, WORLD_W, WORLD_H);
  for (let i = 0; i < 1400; i++) {
    const x = (i * 137.5) % WORLD_W;
    const y = (i * 89.7) % WORLD_H;
    const tone = (i * 0.618) % 1;
    g.fillStyle = tone < 0.4 ? 'rgba(63,107,72,0.5)' : tone < 0.75 ? 'rgba(47,90,60,0.5)' : 'rgba(86,128,79,0.4)';
    ell(g, x, y, 3 + tone * 5, 2 + tone * 3);
    g.fill();
  }

  // paths
  const pathCol = '#8a7250';
  const pathGrad = lg(g, 690, 0, 810, 0, lighten(pathCol, 0.08), darken(pathCol, 0.12));
  rr(g, 690, -20, 120, WORLD_H + 40, 10);
  shape(g, pathGrad, 0, 'transparent');
  rr(g, -20, 520, WORLD_W + 40, 100, 10);
  shape(g, pathGrad, 0, 'transparent');
  circle(g, 750, 570, 210);
  shape(g, pathGrad, 0, 'transparent');
  // path speckles
  for (let i = 0; i < 260; i++) {
    const x = (i * 211.3) % WORLD_W;
    const y = (i * 173.9) % WORLD_H;
    const onPath = (x > 682 && x < 818) || (y > 512 && y < 628) || (x - 750) ** 2 + (y - 570) ** 2 < 210 * 210;
    if (!onPath) continue;
    g.fillStyle = i % 3 === 0 ? 'rgba(120,100,72,0.6)' : 'rgba(160,138,100,0.5)';
    ell(g, x, y, 3.2, 2.2);
    g.fill();
  }
  // path edging
  g.strokeStyle = 'rgba(62,48,30,0.55)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(690, 0); g.lineTo(690, WORLD_H);
  g.moveTo(810, 0); g.lineTo(810, WORLD_H);
  g.moveTo(0, 520); g.lineTo(WORLD_W, 520);
  g.moveTo(0, 620); g.lineTo(WORLD_W, 620);
  g.stroke();

  // buildings & scenery
  drawHall(g, 750, 288);
  drawSmithy(g, 309, 620);
  drawMarket(g, 1199, 612);
  drawGate(g, 750, 1020);
  drawWell(g, 750, 561);
  drawHouse(g, 334, 270, 192, 152, '#3c6e8a', '#7a6248');
  drawHouse(g, 1174, 260, 192, 152, '#8a5c2c', '#6e5a42');
  drawHouse(g, 289, 950, 182, 138, '#5c7a3c', '#7a6248');
  drawHouse(g, 1219, 950, 182, 138, '#7a3c5c', '#6e5a42');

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

  // bushes, flowers, rocks
  for (let i = 0; i < 26; i++) {
    const x = 40 + ((i * 331.7) % (WORLD_W - 80));
    const y = 40 + ((i * 227.3) % (WORLD_H - 80));
    const nearPath = (x > 660 && x < 840) || (y > 495 && y < 645) || (x - 750) ** 2 + (y - 570) ** 2 < 230 * 230;
    const inHouse = COLLIDERS.some((r) => x > r.x - 30 && x < r.x + r.w + 30 && y > r.y - 30 && y < r.y + r.h + 30);
    if (nearPath || inHouse) continue;
    if (i % 3 === 0) {
      circle(g, x, y, 14);
      shape(g, lg(g, x, y - 14, x, y + 14, '#2f6a3c', '#1c3c22'), 1.6);
      circle(g, x - 10, y + 4, 10);
      shape(g, '#2c5c36', 1.4);
    } else if (i % 3 === 1) {
      for (let k = 0; k < 4; k++) {
        const fx = x + Math.sin(i * 3 + k * 1.7) * 12, fy = y + Math.cos(i * 2 + k * 2.1) * 10;
        g.fillStyle = ['#d9c7ff', '#fff2a8', '#ffb3c8'][k % 3];
        circle(g, fx, fy, 3);
        g.fill();
      }
    } else {
      ell(g, x, y, 12, 8);
      shape(g, lg(g, x - 12, y - 8, x + 12, y + 8, '#8d8478', '#5c554c'), 1.5);
    }
  }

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
    drawGlow(ctx, '#b06aff', 750, 210, 130 + Math.sin(now * 1.6) * 10, 0.32);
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
    drawFlag(ctx, 750 - 190, 288 - 178, now, '#7c4fd0');
    drawFlag(ctx, 750 + 184, 288 - 178, now, '#c8a03c');

    // pond sparkles
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const px = 1366 + Math.sin(now * 0.9 + i * 2.2) * 48;
      const py = 327 + Math.cos(now * 0.7 + i * 1.6) * 34;
      const tw = Math.max(0, Math.sin(now * 2.2 + i * 2.8)) * 0.5;
      drawGlow(ctx, '#bfe8ff', px, py, 6, tw);
    }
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

    // name tags
    for (const n of TOWN_NPCS) {
      const dist = Math.hypot(n.x - P.x, n.y - P.y);
      const a = clamp(1 - (dist - 130) / 240, 0.18, 1);
      const near = this.nearNpc?.id === n.id;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      ctx.font = '800 15px "Trebuchet MS", sans-serif';
      const label = n.name;
      const wpx = ctx.measureText(label).width + 20;
      rr(ctx, n.x - wpx / 2, n.y - 96, wpx, 24, 8);
      ctx.fillStyle = near ? 'rgba(255,210,74,0.92)' : 'rgba(16,10,28,0.78)';
      ctx.fill();
      if (near) {
        ctx.strokeStyle = 'rgba(255,240,180,0.9)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.fillStyle = near ? '#2a1a00' : '#ffe9a0';
      ctx.fillText(label, n.x, n.y - 79);
      if (near) {
        ctx.font = '600 12px "Trebuchet MS", sans-serif';
        const roleW = ctx.measureText(n.role).width + 18;
        rr(ctx, n.x - roleW / 2, n.y - 68, roleW, 20, 7);
        ctx.fillStyle = 'rgba(16,10,28,0.85)';
        ctx.fill();
        ctx.fillStyle = '#c8b8ff';
        ctx.fillText(n.role, n.x, n.y - 53);
      }
      ctx.restore();
    }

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
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.36, W / 2, H / 2, Math.hypot(W, H) * 0.62);
    vg.addColorStop(0, 'rgba(6,3,16,0)');
    vg.addColorStop(1, 'rgba(6,3,16,0.55)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }
}

// small deterministic hash for ambient placement
function hash2f(i: number, s: number): number {
  const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return x - Math.floor(x);
}
