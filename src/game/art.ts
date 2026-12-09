// Shared drawing helpers + procedural environment art (ground tile, props, pickups)
import { mapDef } from './maps';

export type Ctx = CanvasRenderingContext2D;

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

export function hex(c: string): [number, number, number] {
  let h = c.replace('#', '');
  if (h.length === 3) h = h.split('').map((x) => x + x).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const h2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hex(a);
  const [r2, g2, b2] = hex(b);
  return '#' + h2(r1 + (r2 - r1) * t) + h2(g1 + (g2 - g1) * t) + h2(b1 + (b2 - b1) * t);
}
export const lighten = (c: string, t: number) => mix(c, '#ffffff', t);
export const darken = (c: string, t: number) => mix(c, '#000000', t);
export function rgba(c: string, a: number): string {
  const [r, g, b] = hex(c);
  return `rgba(${r},${g},${b},${a})`;
}

export const OUT = '#170f22';

export function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function lg(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, c0: string, c1: string) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, c0);
  g.addColorStop(1, c1);
  return g;
}
export function rg(ctx: Ctx, x: number, y: number, r0: number, r1: number, c0: string, c1: string, ox = 0, oy = 0) {
  const g = ctx.createRadialGradient(x + ox, y + oy, r0, x, y, r1);
  g.addColorStop(0, c0);
  g.addColorStop(1, c1);
  return g;
}

export function shape(ctx: Ctx, fill: string | CanvasGradient | CanvasPattern, lw = 1.5, stroke = OUT) {
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw > 0) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

export function circle(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}
export function ell(ctx: Ctx, x: number, y: number, rx: number, ry: number, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2);
}

// ---------- cached glow sprites (use with 'lighter') ----------
const glowCache = new Map<string, HTMLCanvasElement>();
export function glowSprite(color: string): HTMLCanvasElement {
  let c = glowCache.get(color);
  if (c) return c;
  c = makeCanvas(64, 64);
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, rgba(color, 1));
  gr.addColorStop(0.22, rgba(color, 0.6));
  gr.addColorStop(0.55, rgba(color, 0.16));
  gr.addColorStop(1, rgba(color, 0));
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  glowCache.set(color, c);
  return c;
}
export function drawGlow(ctx: Ctx, color: string, x: number, y: number, r: number, a = 1) {
  ctx.save();
  ctx.globalAlpha = a;
  ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

// ---------- deterministic rng ----------
export function hash2(x: number, y: number, s = 0): number {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
}
function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Ground tile ----------
export const TILE = 512; // world units
const TILE_PX = 1024;
const bgTiles: Record<string, HTMLCanvasElement> = {};

export function getBgTile(themeId = 'forest'): HTMLCanvasElement {
  const cached = bgTiles[themeId];
  if (cached) return cached;
  const bmp = art('ground_' + themeId);
  if (bmp) {
    const c = makeCanvas(TILE_PX, TILE_PX);
    c.getContext('2d')!.drawImage(bmp, 0, 0, TILE_PX, TILE_PX);
    bgTiles[themeId] = c;
    return c;
  }
  const theme = mapDef(themeId).theme;
  const c = makeCanvas(TILE_PX, TILE_PX);
  const g = c.getContext('2d')!;
  const rnd = mulberry(1337);
  const S = TILE_PX / TILE;
  g.scale(S, S);
  g.fillStyle = theme.base;
  g.fillRect(0, 0, TILE, TILE);

  // draw with wrap-around so the tile repeats seamlessly
  const wrap = (x: number, y: number, r: number, fn: (x: number, y: number) => void) => {
    for (const ox of [-TILE, 0, TILE]) {
      for (const oy of [-TILE, 0, TILE]) {
        const nx = x + ox, ny = y + oy;
        if (nx + r < 0 || nx - r > TILE || ny + r < 0 || ny - r > TILE) continue;
        fn(nx, ny);
      }
    }
  };

  // large soft tonal patches
  const patchCols = theme.patches;
  for (let i = 0; i < 46; i++) {
    const x = rnd() * TILE, y = rnd() * TILE, r = 40 + rnd() * 90;
    const col = patchCols[Math.floor(rnd() * patchCols.length)];
    wrap(x, y, r, (px, py) => {
      const gr = g.createRadialGradient(px, py, 0, px, py, r);
      gr.addColorStop(0, rgba(col, 0.55));
      gr.addColorStop(1, rgba(col, 0));
      g.fillStyle = gr;
      g.fillRect(px - r, py - r, r * 2, r * 2);
    });
  }
  // dirt patches
  for (let i = 0; i < 9; i++) {
    const x = rnd() * TILE, y = rnd() * TILE, r = 22 + rnd() * 40;
    wrap(x, y, r, (px, py) => {
      const gr = g.createRadialGradient(px, py, 0, px, py, r);
      gr.addColorStop(0, theme.dirt[0]);
      gr.addColorStop(0.7, theme.dirt[1]);
      gr.addColorStop(1, rgba(theme.dirt[1], 0));
      g.fillStyle = gr;
      g.save();
      g.translate(px, py);
      g.scale(1, 0.6 + rnd() * 0.3);
      g.translate(-px, -py);
      g.fillRect(px - r, py - r * 1.8, r * 2, r * 3.6);
      g.restore();
    });
  }
  // faint 2:1 iso tile seams — classic tiled-MMO ground structure
  {
    const TW = 128, TH = 64;
    const seam = darken(theme.base, 0.28);
    const lit = lighten(theme.base, 0.14);
    for (let row = -1; row <= TILE / TH + 1; row++) {
      for (let col = -1; col <= TILE / TW + 1; col++) {
        const cx = col * TW + ((row % 2 + 2) % 2 ? TW / 2 : 0);
        const cy = row * TH;
        // occasional lighter tile
        if (hash2(col * 3.1, row * 7.7, 11) > 0.72) {
          g.beginPath();
          g.moveTo(cx, cy - TH / 2);
          g.lineTo(cx + TW / 2, cy);
          g.lineTo(cx, cy + TH / 2);
          g.lineTo(cx - TW / 2, cy);
          g.closePath();
          g.fillStyle = rgba(lit, 0.13);
          g.fill();
        }
        // seams
        g.beginPath();
        g.moveTo(cx, cy - TH / 2);
        g.lineTo(cx + TW / 2, cy);
        g.moveTo(cx, cy - TH / 2);
        g.lineTo(cx - TW / 2, cy);
        g.strokeStyle = rgba(seam, 0.5);
        g.lineWidth = 1.2;
        g.stroke();
      }
    }
  }

  // detail blades (grass / snow streaks / ash needles / moss)
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * TILE, y = rnd() * TILE;
    const l = 3 + rnd() * 5;
    const lean = (rnd() - 0.5) * 3;
    const tone = rnd();
    const col = tone < 0.4 ? theme.blades[0] : tone < 0.75 ? theme.blades[1] : theme.blades[2];
    wrap(x, y, 8, (px, py) => {
      g.strokeStyle = rgba(col, 0.55 + rnd() * 0.3);
      g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(px, py);
      g.quadraticCurveTo(px + lean * 0.4, py - l * 0.6, px + lean, py - l);
      g.stroke();
    });
  }
  // dark tufts
  for (let i = 0; i < 160; i++) {
    const x = rnd() * TILE, y = rnd() * TILE;
    wrap(x, y, 10, (px, py) => {
      g.strokeStyle = theme.tuft;
      g.lineWidth = 1.2;
      for (let k = -1; k <= 1; k++) {
        g.beginPath();
        g.moveTo(px + k * 2, py);
        g.quadraticCurveTo(px + k * 3, py - 5, px + k * 5, py - 8 - rnd() * 3);
        g.stroke();
      }
    });
  }
  // pebbles
  for (let i = 0; i < 90; i++) {
    const x = rnd() * TILE, y = rnd() * TILE, r = 1 + rnd() * 2.2;
    wrap(x, y, r + 2, (px, py) => {
      g.fillStyle = 'rgba(0,0,0,0.25)';
      ell(g, px + 0.6, py + 0.9, r * 1.2, r * 0.7);
      g.fill();
      g.fillStyle = rnd() < 0.5 ? theme.pebble[0] : theme.pebble[1];
      ell(g, px, py, r, r * 0.75);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.25)';
      ell(g, px - r * 0.25, py - r * 0.25, r * 0.4, r * 0.25);
      g.fill();
    });
  }
  // decorations: flowers / snow drifts / ember cracks / glowing moss
  const decoCols = theme.decoColors;
  if (theme.deco === 'flowers') {
    for (let i = 0; i < 66; i++) {
      const x = rnd() * TILE, y = rnd() * TILE;
      const col = decoCols[Math.floor(rnd() * decoCols.length)];
      wrap(x, y, 6, (px, py) => {
        g.strokeStyle = 'rgba(30,70,40,0.9)';
        g.lineWidth = 0.8;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(px, py - 4);
        g.stroke();
        g.fillStyle = col;
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          circle(g, px + Math.cos(a) * 1.5, py - 4 + Math.sin(a) * 1.5, 1.1);
          g.fill();
        }
        g.fillStyle = '#f2c14e';
        circle(g, px, py - 4, 0.9);
        g.fill();
      });
    }
  } else if (theme.deco === 'snow') {
    for (let i = 0; i < 170; i++) {
      const x = rnd() * TILE, y = rnd() * TILE, r = 8 + rnd() * 22;
      wrap(x, y, r + 4, (px, py) => {
        const gr = g.createRadialGradient(px, py, 0, px, py, r);
        gr.addColorStop(0, `rgba(232,244,255,${0.14 + rnd() * 0.12})`);
        gr.addColorStop(1, 'rgba(232,244,255,0)');
        g.fillStyle = gr;
        g.fillRect(px - r, py - r, r * 2, r * 2);
      });
    }
    for (let i = 0; i < 240; i++) {
      const x = rnd() * TILE, y = rnd() * TILE;
      wrap(x, y, 3, (px, py) => {
        g.fillStyle = `rgba(255,255,255,${0.35 + rnd() * 0.4})`;
        circle(g, px, py, 0.6 + rnd() * 1.1);
        g.fill();
      });
    }
  } else if (theme.deco === 'cracks') {
    for (let i = 0; i < 34; i++) {
      const x = rnd() * TILE, y = rnd() * TILE;
      const col = decoCols[Math.floor(rnd() * decoCols.length)];
      wrap(x, y, 40, (px, py) => {
        g.strokeStyle = rgba(col, 0.4 + rnd() * 0.3);
        g.lineWidth = 0.8 + rnd() * 1.1;
        g.beginPath();
        let cx2 = px, cy2 = py;
        g.moveTo(cx2, cy2);
        const segs = 3 + Math.floor(rnd() * 4);
        for (let k = 0; k < segs; k++) {
          cx2 += (rnd() - 0.5) * 22;
          cy2 += (rnd() - 0.5) * 22;
          g.lineTo(cx2, cy2);
        }
        g.stroke();
      });
    }
    for (let i = 0; i < 120; i++) {
      const x = rnd() * TILE, y = rnd() * TILE;
      wrap(x, y, 4, (px, py) => {
        const gr = g.createRadialGradient(px, py, 0, px, py, 3.2);
        gr.addColorStop(0, `rgba(255,140,50,${0.25 + rnd() * 0.3})`);
        gr.addColorStop(1, 'rgba(255,140,50,0)');
        g.fillStyle = gr;
        g.fillRect(px - 3.2, py - 3.2, 6.4, 6.4);
      });
    }
  } else {
    // moss / glowing shrooms for the crypt
    for (let i = 0; i < 140; i++) {
      const x = rnd() * TILE, y = rnd() * TILE;
      wrap(x, y, 12, (px, py) => {
        g.strokeStyle = `rgba(60,220,120,${0.12 + rnd() * 0.14})`;
        g.lineWidth = 1.1;
        for (let k = -2; k <= 2; k++) {
          g.beginPath();
          g.moveTo(px + k * 2.4, py);
          g.quadraticCurveTo(px + k * 3, py - 5, px + k * 4, py - 7 - rnd() * 4);
          g.stroke();
        }
      });
    }
    for (let i = 0; i < 44; i++) {
      const x = rnd() * TILE, y = rnd() * TILE;
      const col = decoCols[Math.floor(rnd() * decoCols.length)];
      wrap(x, y, 8, (px, py) => {
        const gr = g.createRadialGradient(px, py, 0, px, py, 7);
        gr.addColorStop(0, rgba(col, 0.3));
        gr.addColorStop(1, rgba(col, 0));
        g.fillStyle = gr;
        g.fillRect(px - 7, py - 7, 14, 14);
        g.fillStyle = rgba(col, 0.75);
        ell(g, px, py, 1.6, 1.2);
        g.fill();
      });
    }
  }
  // optional dusting overlay (snow on ground etc.)
  if (theme.tint) {
    g.fillStyle = theme.tint;
    g.fillRect(0, 0, TILE, TILE);
  }
  bgTiles[themeId] = c;
  return c;
}

// ---------- Props ----------
import { art, onArt } from './art-assets';

export interface PropSprite {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  ax: number; // anchor x (px in world units)
  ay: number;
  glowColor?: string;
  glowY?: number;
  glowR?: number;
}
export const PROP_IDS = ['pine', 'pine2', 'dead', 'tomb', 'tomb2', 'rock', 'bush', 'mush', 'bones', 'brazier', 'crystal'] as const;
export type PropId = (typeof PROP_IDS)[number];
export const props: Record<string, PropSprite> = {};

function propCanvas(w: number, h: number, ax: number, ay: number, draw: (g: Ctx) => void): PropSprite {
  const Q = 2;
  const c = makeCanvas(w * Q, h * Q);
  const g = c.getContext('2d')!;
  g.scale(Q, Q);
  g.translate(ax, ay);
  draw(g);
  return { canvas: c, w, h, ax, ay };
}

function softShadow(g: Ctx, rx: number, ry: number, a = 0.35) {
  g.fillStyle = `rgba(0,0,0,${a})`;
  ell(g, 0, 0, rx, ry);
  g.fill();
}

function pineTree(g: Ctx, scale: number, hue: number) {
  softShadow(g, 26 * scale, 8 * scale, 0.4);
  // trunk
  rr(g, -4 * scale, -22 * scale, 8 * scale, 24 * scale, 2);
  shape(g, lg(g, -4, 0, 4, 0, '#4b3426', '#2d1f18'), 1.4);
  const layers = [
    { y: -18, w: 32, h: 34 },
    { y: -42, w: 27, h: 32 },
    { y: -66, w: 21, h: 30 },
    { y: -86, w: 14, h: 26 },
  ];
  for (let i = 0; i < layers.length; i++) {
    const L = layers[i];
    const top = (L.y - L.h) * scale, base = L.y * scale, hw = L.w * scale;
    g.beginPath();
    g.moveTo(0, top);
    g.quadraticCurveTo(hw * 0.35, base - L.h * scale * 0.5, hw, base);
    g.quadraticCurveTo(hw * 0.5, base - 4 * scale, 0, base - 3 * scale);
    g.quadraticCurveTo(-hw * 0.5, base - 4 * scale, -hw, base);
    g.quadraticCurveTo(-hw * 0.35, base - L.h * scale * 0.5, 0, top);
    g.closePath();
    const c1 = mix('#2f7a52', '#3a8f3a', hue), c2 = mix('#123423', '#1b3a22', hue);
    shape(g, lg(g, -hw, top, hw * 0.6, base, c1, c2), 1.6);
    // highlight
    g.beginPath();
    g.moveTo(0, top + 2);
    g.quadraticCurveTo(-hw * 0.3, base - L.h * scale * 0.5, -hw * 0.8, base - 3);
    g.strokeStyle = 'rgba(190,255,200,0.22)';
    g.lineWidth = 2;
    g.stroke();
  }
}

export function buildProps() {
  if (props.pine) return;
  props.pine = propCanvas(80, 120, 40, 110, (g) => pineTree(g, 1, 0.1));
  props.pine2 = propCanvas(64, 100, 32, 92, (g) => pineTree(g, 0.82, 0.7));
  props.dead = propCanvas(70, 90, 35, 82, (g) => {
    softShadow(g, 20, 6, 0.35);
    g.strokeStyle = OUT;
    g.lineCap = 'round';
    const branch = (x0: number, y0: number, x1: number, y1: number, w: number) => {
      g.lineWidth = w + 2.2;
      g.strokeStyle = OUT;
      g.beginPath();
      g.moveTo(x0, y0);
      g.quadraticCurveTo((x0 + x1) / 2 + 4, (y0 + y1) / 2, x1, y1);
      g.stroke();
      g.lineWidth = w;
      g.strokeStyle = '#5b4a40';
      g.stroke();
      g.lineWidth = w * 0.35;
      g.strokeStyle = '#7d6a5c';
      g.beginPath();
      g.moveTo(x0 - 0.5, y0);
      g.quadraticCurveTo((x0 + x1) / 2 + 3, (y0 + y1) / 2, x1 - 0.5, y1);
      g.stroke();
    };
    branch(0, 0, -2, -40, 7);
    branch(-2, -40, -22, -62, 4.5);
    branch(-2, -38, 16, -66, 4.5);
    branch(-1, -50, -6, -78, 3.5);
    branch(-16, -57, -26, -58, 2.5);
    branch(10, -58, 22, -60, 2.5);
    branch(8, -62, 12, -76, 2);
  });
  props.tomb = propCanvas(48, 62, 24, 54, (g) => {
    softShadow(g, 20, 6, 0.4);
    g.fillStyle = '#3a3a33';
    ell(g, 0, -1, 17, 5);
    g.fill();
    g.beginPath();
    g.moveTo(-12, -2);
    g.lineTo(-12, -36);
    g.arc(0, -36, 12, Math.PI, 0);
    g.lineTo(12, -2);
    g.closePath();
    shape(g, lg(g, -12, -40, 12, 0, '#a9b0b5', '#5b6268'), 1.8);
    g.strokeStyle = '#2b3036';
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(0, -42); g.lineTo(0, -22);
    g.moveTo(-6, -35); g.lineTo(6, -35);
    g.stroke();
    g.fillStyle = 'rgba(80,140,70,0.55)';
    ell(g, -8, -6, 6, 3); g.fill();
    ell(g, 6, -28, 3, 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(-9, -8); g.lineTo(-9, -34); g.stroke();
  });
  props.tomb2 = propCanvas(60, 70, 30, 62, (g) => {
    softShadow(g, 24, 7, 0.4);
    // cross-shaped gravestone
    g.fillStyle = '#3a3a33';
    ell(g, 0, -1, 20, 6); g.fill();
    rr(g, -5, -50, 10, 50, 2);
    shape(g, lg(g, -5, 0, 5, 0, '#b8bfc4', '#6a7076'), 1.8);
    rr(g, -15, -40, 30, 9, 2);
    shape(g, lg(g, -15, -40, 15, -31, '#b8bfc4', '#6a7076'), 1.8);
    g.fillStyle = 'rgba(80,140,70,0.55)';
    ell(g, -3, -4, 7, 3); g.fill();
  });
  props.rock = propCanvas(60, 44, 30, 38, (g) => {
    softShadow(g, 26, 7, 0.4);
    const stone = (x: number, y: number, w: number, h: number, c: string) => {
      g.beginPath();
      g.moveTo(x - w, y);
      g.lineTo(x - w * 0.8, y - h * 0.6);
      g.lineTo(x - w * 0.2, y - h);
      g.lineTo(x + w * 0.5, y - h * 0.9);
      g.lineTo(x + w, y - h * 0.3);
      g.lineTo(x + w * 0.9, y);
      g.closePath();
      shape(g, lg(g, x - w, y - h, x + w, y, lighten(c, 0.25), darken(c, 0.25)), 1.8);
      g.strokeStyle = 'rgba(255,255,255,0.25)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(x - w * 0.7, y - h * 0.55);
      g.lineTo(x - w * 0.2, y - h * 0.92);
      g.stroke();
    };
    stone(-8, 0, 17, 22, '#79838a');
    stone(14, 2, 13, 15, '#69727a');
    g.fillStyle = 'rgba(90,150,80,0.6)';
    ell(g, -10, -18, 7, 2.5); g.fill();
  });
  props.bush = propCanvas(60, 40, 30, 34, (g) => {
    softShadow(g, 24, 6, 0.35);
    const blob = (x: number, y: number, r: number, c: string) => {
      circle(g, x, y, r);
      shape(g, rg(g, x, y, 1, r, lighten(c, 0.3), darken(c, 0.15), -r * 0.3, -r * 0.4), 1.6);
    };
    blob(-14, -8, 11, '#2f6e44');
    blob(14, -8, 11, '#2b6340');
    blob(0, -14, 14, '#388050');
    g.fillStyle = '#e24b6a';
    for (const [x, y] of [[-8, -12], [6, -8], [12, -14], [-16, -4], [2, -20]]) {
      circle(g, x, y, 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.7)';
      circle(g, x - 0.6, y - 0.6, 0.6);
      g.fill();
      g.fillStyle = '#e24b6a';
    }
  });
  props.mush = propCanvas(44, 34, 22, 28, (g) => {
    softShadow(g, 18, 5, 0.3);
    const m = (x: number, y: number, s: number, cap: string) => {
      rr(g, x - 2.2 * s, y - 10 * s, 4.4 * s, 10 * s, 2);
      shape(g, '#efe6d2', 1.3);
      g.beginPath();
      g.ellipse(x, y - 10 * s, 9 * s, 7 * s, 0, Math.PI, 0);
      g.closePath();
      shape(g, rg(g, x, y - 12 * s, 1, 10 * s, lighten(cap, 0.3), darken(cap, 0.1), -3 * s, -2 * s), 1.5);
      g.fillStyle = 'rgba(255,255,255,0.9)';
      circle(g, x - 3 * s, y - 14 * s, 1.5 * s); g.fill();
      circle(g, x + 3 * s, y - 13 * s, 1.1 * s); g.fill();
      circle(g, x + 0.5 * s, y - 16 * s, 1 * s); g.fill();
    };
    m(-8, 0, 1, '#d94646');
    m(8, 2, 0.8, '#b86ad9');
    m(0, 4, 0.6, '#e8a93a');
  });
  props.bones = propCanvas(50, 30, 25, 22, (g) => {
    softShadow(g, 18, 5, 0.3);
    g.strokeStyle = OUT;
    g.lineCap = 'round';
    for (const [x0, y0, x1, y1] of [[-14, -2, 10, -12], [-12, -10, 12, -3]]) {
      g.lineWidth = 5;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      g.lineWidth = 2.6;
      g.strokeStyle = '#e8e0c8';
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      g.strokeStyle = OUT;
    }
    circle(g, 0, -10, 8);
    shape(g, rg(g, 0, -10, 1, 9, '#fffaf0', '#cfc6a8', -2, -2), 1.6);
    g.fillStyle = '#15101c';
    circle(g, -3, -10, 2.2); g.fill();
    circle(g, 3, -10, 2.2); g.fill();
    g.fillRect(-1, -7, 2, 3);
  });
  props.brazier = propCanvas(40, 60, 20, 52, (g) => {
    softShadow(g, 16, 5, 0.4);
    g.beginPath();
    g.moveTo(-3, 0); g.lineTo(-5, -26); g.lineTo(5, -26); g.lineTo(3, 0);
    g.closePath();
    shape(g, lg(g, -5, 0, 5, 0, '#6a6a72', '#35353d'), 1.6);
    rr(g, -9, -3, 18, 4, 2);
    shape(g, '#4a4a52', 1.4);
    g.beginPath();
    g.moveTo(-13, -34); g.lineTo(13, -34); g.lineTo(8, -24); g.lineTo(-8, -24);
    g.closePath();
    shape(g, lg(g, -13, -34, 13, -24, '#8a8a94', '#3c3c46'), 1.8);
    g.fillStyle = '#ff6a1a';
    ell(g, 0, -34, 11, 3); g.fill();
    g.fillStyle = '#ffd25a';
    ell(g, 0, -34, 6, 1.6); g.fill();
  });
  props.brazier.glowColor = '#ff8a2a';
  props.brazier.glowY = -38;
  props.brazier.glowR = 120;
  props.crystal = propCanvas(50, 56, 25, 48, (g) => {
    softShadow(g, 18, 5, 0.4);
    const cr = (x: number, h: number, w: number, tilt: number, c: string) => {
      g.beginPath();
      g.moveTo(x - w, 0);
      g.lineTo(x - w * 0.8 + tilt, -h * 0.75);
      g.lineTo(x + tilt, -h);
      g.lineTo(x + w * 0.8 + tilt, -h * 0.72);
      g.lineTo(x + w, 0);
      g.closePath();
      shape(g, lg(g, x - w, -h, x + w, 0, lighten(c, 0.5), darken(c, 0.25)), 1.6);
      g.strokeStyle = 'rgba(255,255,255,0.45)';
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(x - w * 0.3 + tilt * 0.8, -h * 0.9);
      g.lineTo(x - w * 0.5, -h * 0.1);
      g.stroke();
    };
    cr(-9, 28, 6, -3, '#8a5cff');
    cr(10, 22, 5.5, 3, '#6a8cff');
    cr(0, 40, 8, 1, '#b07cff');
  });
  props.crystal.glowColor = '#9a6cff';
  props.crystal.glowY = -22;
  props.crystal.glowR = 90;
  patchPropArt();
}

// ---------- Themed prop variants ----------
const propTintCache: Record<string, HTMLCanvasElement> = {};
const KEEP_UNTINTED = new Set(['brazier', 'crystal', 'mush']);

// ---- bitmap props from the art pack
const PROP_ART: Record<string, [string, number, number]> = {
  pine: ['prop_pine', 96, 128],
  pine2: ['prop_pine', 72, 96],
  tomb: ['prop_tomb', 56, 66],
  tomb2: ['prop_tomb', 44, 52],
  bush: ['prop_bush', 64, 58],
  crystal: ['prop_crystal', 68, 70],
};
const propPatched = new Map<string, HTMLImageElement>();

function patchPropArt() {
  for (const id of Object.keys(PROP_ART)) {
    const img = art(PROP_ART[id][0]);
    if (!img || !props[id] || propPatched.get(id) === img) continue;
    const w = PROP_ART[id][1], h = PROP_ART[id][2];
    const Q = 2;
    const c = makeCanvas(w * Q, h * Q);
    const g = c.getContext('2d')!;
    const scale = Math.min((w * Q) / img.width, (h * Q) / img.height);
    const dw = img.width * scale, dh = img.height * scale;
    g.drawImage(img, (w * Q - dw) / 2, h * Q - dh, dw, dh);
    const base = props[id];
    props[id] = {
      canvas: c, w, h, ax: w / 2, ay: h - 6,
      glowColor: base.glowColor, glowY: base.glowY, glowR: base.glowR,
    };
    propPatched.set(id, img);
    for (const k of Object.keys(propTintCache)) {
      if (k.endsWith(':' + id)) delete propTintCache[k];
    }
  }
}

onArt((name) => {
  if (name.startsWith('ground_')) delete bgTiles[name.slice(7)];
  if (name.startsWith('loot_') || name.startsWith('gicon_') || name.startsWith('frame_')) lootCache.clear();
  if (name.startsWith('prop_')) patchPropArt();
});

/** Returns the prop sprite, tinted/snow-capped to match the given map theme. */
export function getProp(id: string, themeId = 'forest'): PropSprite {
  const base = props[id];
  if (themeId === 'forest' || !base || KEEP_UNTINTED.has(id)) return base;
  const key = themeId + ':' + id;
  let canvas = propTintCache[key];
  if (!canvas) {
    canvas = makeCanvas(base.canvas.width, base.canvas.height);
    const g = canvas.getContext('2d')!;
    g.drawImage(base.canvas, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    if (themeId === 'tundra') {
      g.fillStyle = 'rgba(150,195,245,0.22)';
      g.fillRect(0, 0, canvas.width, canvas.height);
      const gr = g.createLinearGradient(0, 0, 0, canvas.height);
      gr.addColorStop(0, 'rgba(255,255,255,0.55)');
      gr.addColorStop(0.45, 'rgba(240,250,255,0.12)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, canvas.width, canvas.height);
    } else if (themeId === 'ashlands') {
      g.fillStyle = 'rgba(70,28,10,0.38)';
      g.fillRect(0, 0, canvas.width, canvas.height);
      const gr = g.createLinearGradient(0, canvas.height, 0, 0);
      gr.addColorStop(0, 'rgba(255,110,30,0.18)');
      gr.addColorStop(1, 'rgba(255,110,30,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, canvas.width, canvas.height);
    } else {
      // crypt: cold purple shadow
      g.fillStyle = 'rgba(46,28,88,0.42)';
      g.fillRect(0, 0, canvas.width, canvas.height);
    }
    g.globalCompositeOperation = 'source-over';
    propTintCache[key] = canvas;
  }
  return { ...base, canvas };
}

// ---------- Pickups ----------
export interface PickupSprite {
  canvas: HTMLCanvasElement;
  size: number; // world units
}
export const pickupSprites: Record<string, PickupSprite> = {};

function pickupCanvas(size: number, draw: (g: Ctx) => void): PickupSprite {
  const Q = 3;
  const c = makeCanvas(size * Q, size * Q);
  const g = c.getContext('2d')!;
  g.scale(Q, Q);
  g.translate(size / 2, size / 2);
  draw(g);
  return { canvas: c, size };
}

function gemDraw(g: Ctx, r: number, c: string) {
  g.beginPath();
  g.moveTo(0, -r);
  g.lineTo(r * 0.85, -r * 0.2);
  g.lineTo(r * 0.55, r * 0.85);
  g.lineTo(-r * 0.55, r * 0.85);
  g.lineTo(-r * 0.85, -r * 0.2);
  g.closePath();
  shape(g, lg(g, -r, -r, r, r, lighten(c, 0.55), darken(c, 0.25)), 1.3, darken(c, 0.65));
  // facets
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.beginPath();
  g.moveTo(0, -r); g.lineTo(r * 0.85, -r * 0.2); g.lineTo(0, -r * 0.05); g.lineTo(-r * 0.85, -r * 0.2);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.beginPath();
  g.moveTo(0, -r * 0.05); g.lineTo(r * 0.85, -r * 0.2); g.lineTo(r * 0.55, r * 0.85); g.lineTo(0, r * 0.85);
  g.closePath();
  g.fill();
}

export function buildPickups() {
  if (pickupSprites.gem1) return;
  pickupSprites.gem1 = pickupCanvas(18, (g) => gemDraw(g, 6, '#4cc9ff'));
  pickupSprites.gem2 = pickupCanvas(22, (g) => gemDraw(g, 8, '#4cff8a'));
  pickupSprites.gem3 = pickupCanvas(28, (g) => gemDraw(g, 11, '#ff5a8a'));
  pickupSprites.gem4 = pickupCanvas(34, (g) => gemDraw(g, 14, '#c07cff'));
  pickupSprites.coin = pickupCanvas(20, (g) => {
    circle(g, 0, 0, 7.5);
    shape(g, rg(g, 0, 0, 1, 8, '#fff3a0', '#e0a014', -2.5, -2.5), 1.4, '#6a4306');
    circle(g, 0, 0, 5);
    g.strokeStyle = 'rgba(120,70,0,0.6)';
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath();
    g.moveTo(0, -3); g.lineTo(1.2, -0.6); g.lineTo(3.2, -0.4); g.lineTo(1.5, 1.2); g.lineTo(2, 3.4); g.lineTo(0, 2.2); g.lineTo(-2, 3.4); g.lineTo(-1.5, 1.2); g.lineTo(-3.2, -0.4); g.lineTo(-1.2, -0.6);
    g.closePath();
    g.fill();
  });
  pickupSprites.heart = pickupCanvas(26, (g) => {
    g.beginPath();
    g.moveTo(0, 9);
    g.bezierCurveTo(-14, -1, -9, -11, 0, -4);
    g.bezierCurveTo(9, -11, 14, -1, 0, 9);
    g.closePath();
    shape(g, lg(g, -10, -10, 10, 10, '#ff8a9a', '#c8122e'), 1.6, '#4a0614');
    g.fillStyle = 'rgba(255,255,255,0.7)';
    ell(g, -4.5, -4.5, 2.6, 1.6, -0.6);
    g.fill();
  });
  pickupSprites.magnet = pickupCanvas(26, (g) => {
    g.lineCap = 'butt';
    g.lineWidth = 9;
    g.strokeStyle = OUT;
    g.beginPath(); g.arc(0, 0, 7, Math.PI, 0); g.lineTo(7, 8); g.moveTo(-7, 0); g.lineTo(-7, 8); g.stroke();
    g.lineWidth = 6;
    g.strokeStyle = '#d83a4a';
    g.beginPath(); g.arc(0, 0, 7, Math.PI, 0); g.lineTo(7, 5); g.moveTo(-7, 0); g.lineTo(-7, 5); g.stroke();
    g.fillStyle = '#e8eef5';
    g.fillRect(-10, 5, 6, 5);
    g.fillRect(4, 5, 6, 5);
    g.strokeStyle = OUT;
    g.lineWidth = 1.2;
    g.strokeRect(-10, 5, 6, 5);
    g.strokeRect(4, 5, 6, 5);
  });
  pickupSprites.bomb = pickupCanvas(28, (g) => {
    circle(g, 0, 3, 9);
    shape(g, rg(g, 0, 3, 1, 10, '#6a6a7a', '#15151c', -3, -3), 1.6);
    g.strokeStyle = '#a07a3a';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(3, -5); g.quadraticCurveTo(7, -9, 10, -8); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.5)';
    ell(g, -3.5, 0, 2, 1.2, -0.6); g.fill();
  });
  pickupSprites.chest = pickupCanvas(40, (g) => {
    g.fillStyle = 'rgba(0,0,0,0.3)';
    ell(g, 0, 14, 17, 4); g.fill();
    rr(g, -15, -2, 30, 16, 3);
    shape(g, lg(g, 0, -2, 0, 14, '#a8672f', '#6a3a18'), 1.8);
    g.beginPath();
    g.moveTo(-15, -2); g.lineTo(-15, -8); g.quadraticCurveTo(0, -20, 15, -8); g.lineTo(15, -2);
    g.closePath();
    shape(g, lg(g, 0, -16, 0, -2, '#c9823a', '#8a4e22'), 1.8);
    g.fillStyle = '#ffd54a';
    g.fillRect(-15, -4, 30, 3);
    g.fillRect(-9, -13, 3, 27);
    g.fillRect(6, -13, 3, 27);
    rr(g, -4, -5, 8, 9, 2);
    shape(g, lg(g, 0, -5, 0, 4, '#fff3a0', '#d89a1a'), 1.4, '#6a4306');
    g.fillStyle = '#3a2208';
    g.fillRect(-1, -1, 2, 3);
  });
}

// ---------- Loot (equipment) pickup sprites ----------
const lootCache = new Map<string, PickupSprite>();

function lootGlyph(g: Ctx, slot: string, c: string) {
  const fill = lg(g, 0, -11, 0, 11, lighten(c, 0.8), lighten(c, 0.25));
  g.lineJoin = 'round';
  switch (slot) {
    case 'weapon': {
      g.save();
      g.rotate(-0.78);
      g.beginPath();
      g.moveTo(-2.2, 5); g.lineTo(-2.2, -9); g.lineTo(0, -13); g.lineTo(2.2, -9); g.lineTo(2.2, 5);
      g.closePath();
      shape(g, fill, 1.4);
      rr(g, -6, 5, 12, 2.8, 1.2);
      shape(g, darken(c, 0.1), 1.2);
      rr(g, -1.4, 7.5, 2.8, 5, 1);
      shape(g, '#6a4220', 1.1);
      g.restore();
      break;
    }
    case 'helm': {
      g.beginPath();
      g.moveTo(-9, 8); g.lineTo(-9, -1);
      g.arc(0, -1, 9, Math.PI, 0);
      g.lineTo(9, 8); g.lineTo(4, 8); g.lineTo(4, 3); g.lineTo(-4, 3); g.lineTo(-4, 8);
      g.closePath();
      shape(g, fill, 1.5);
      g.fillStyle = '#120b28';
      g.fillRect(-4.5, -2, 9, 2.4);
      g.fillStyle = c;
      g.fillRect(-1, -11, 2, 5);
      break;
    }
    case 'armor': {
      g.beginPath();
      g.moveTo(-10, -8); g.lineTo(-4, -10); g.lineTo(0, -6.5); g.lineTo(4, -10); g.lineTo(10, -8);
      g.lineTo(10, -1); g.lineTo(6, 10); g.lineTo(-6, 10); g.lineTo(-10, -1);
      g.closePath();
      shape(g, fill, 1.5);
      g.strokeStyle = darken(c, 0.35);
      g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(0, -5); g.lineTo(0, 9); g.moveTo(-7, 2); g.lineTo(7, 2); g.stroke();
      break;
    }
    case 'boots': {
      g.beginPath();
      g.moveTo(-6, -10); g.lineTo(3, -10); g.lineTo(3, 1); g.lineTo(10, 4); g.lineTo(10, 10); g.lineTo(-6, 10);
      g.closePath();
      shape(g, fill, 1.5);
      g.fillStyle = darken(c, 0.35);
      g.fillRect(-6, 7, 16, 3);
      g.fillStyle = c;
      g.fillRect(-6, -10, 9, 3);
      break;
    }
    default: {
      g.strokeStyle = OUT; g.lineWidth = 6;
      circle(g, 0, 2, 7); g.stroke();
      g.strokeStyle = lighten(c, 0.5); g.lineWidth = 3.4;
      circle(g, 0, 2, 7); g.stroke();
      g.beginPath();
      g.moveTo(0, -11); g.lineTo(4, -6); g.lineTo(0, -2); g.lineTo(-4, -6);
      g.closePath();
      shape(g, lg(g, 0, -11, 0, -2, '#ffffff', c), 1.3);
    }
  }
}

export function getLootSprite(slot: string, rarity: number, color: string): PickupSprite {
  const key = slot + rarity;
  const hit = lootCache.get(key);
  if (hit) return hit;
  const spr = pickupCanvas(34, (g) => {
    const frame = art('frame_' + Math.min(rarity, 3));
    const icon = art('gicon_' + slot + '_' + rarity) || art('gicon_' + slot + '_0') || art('loot_' + slot);
    if (frame) {
      // rarity frame (unique reuses the legendary gold frame + a warm glow)
      if (rarity >= 4) {
        g.save();
        g.shadowColor = '#ffd34d';
        g.shadowBlur = 10;
      }
      g.drawImage(frame, -14, -14, 28, 28);
      if (rarity >= 4) g.restore();
      g.save();
      g.scale(0.86, 0.86);
      if (icon) g.drawImage(icon, -13, -13, 26, 26);
      else lootGlyph(g, slot, color);
      g.restore();
      if (rarity >= 4) {
        g.strokeStyle = 'rgba(255, 211, 77, 0.9)';
        g.lineWidth = 1.2;
        rr(g, -11, -11, 22, 22, 5);
        g.stroke();
      }
      return;
    }
    // procedural fallback (art not yet loaded)
    rr(g, -14, -14, 28, 28, 7);
    shape(g, lg(g, 0, -14, 0, 14, mix('#2e2358', color, 0.3), '#110a24'), 2.2, color);
    g.strokeStyle = rgba(color, 0.45);
    g.lineWidth = 1;
    rr(g, -11.5, -11.5, 23, 23, 5);
    g.stroke();
    g.save();
    g.scale(0.92, 0.92);
    if (icon) g.drawImage(icon, -13, -13, 26, 26);
    else lootGlyph(g, slot, color);
    g.restore();
  });
  lootCache.set(key, spr);
  return spr;
}
