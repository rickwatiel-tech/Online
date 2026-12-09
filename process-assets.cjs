// Asset pipeline: background removal + sprite sheet slicing (v2)
// Run: NODE_PATH=/tmp/canvas-test/node_modules node process-assets.cjs
const napi = require('@napi-rs/canvas');
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, 'assets');
const OUT = path.join(__dirname, 'public', 'assets');

function mkdirp(d) { fs.mkdirSync(d, { recursive: true }); }
function make(w, h) { return napi.createCanvas(w, h); }
function ctxOf(cv) { return cv.getContext('2d'); }

function removeBg(cv, tol, ceilDelta) {
  const w = cv.width, h = cv.height;
  const g = ctxOf(cv);
  const id = g.getImageData(0, 0, w, h);
  const d = id.data;
  const filled = new Uint8Array(w * h);
  const stack = [];
  let bLum = 0, bN = 0;
  for (let x = 0; x < w; x++) { stack.push(x, 0); stack.push(x, h - 1); }
  for (let y = 0; y < h; y++) { stack.push(0, y); stack.push(w - 1, y); }
  for (let x = 0; x < w; x++) { for (const yy of [0, h - 1]) { const i = yy * w + x; bLum += 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; bN++; } }
  for (let y = 0; y < h; y++) { for (const xx of [0, w - 1]) { const i = y * w + xx; bLum += 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; bN++; } }
  const lumCeil = ceilDelta != null ? bLum / bN + ceilDelta : Infinity;
  const lumOf = (i) => 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  const near = (i, j) =>
    Math.abs(d[i * 4] - d[j * 4]) + Math.abs(d[i * 4 + 1] - d[j * 4 + 1]) + Math.abs(d[i * 4 + 2] - d[j * 4 + 2]) < tol && lumOf(j) <= lumCeil;
  while (stack.length) {
    const y = stack.pop();
    const x = stack.pop();
    const i = y * w + x;
    if (filled[i]) continue;
    filled[i] = 1;
    if (x > 0 && !filled[i - 1] && near(i, i - 1)) stack.push(x - 1, y);
    if (x < w - 1 && !filled[i + 1] && near(i, i + 1)) stack.push(x + 1, y);
    if (y > 0 && !filled[i - w] && near(i, i - w)) stack.push(x, y - 1);
    if (y < h - 1 && !filled[i + w] && near(i, i + w)) stack.push(x, y + 1);
  }
  for (let i = 0; i < w * h; i++) if (filled[i]) d[i * 4 + 3] = 0;
  g.putImageData(id, 0, 0);
  return cv;
}

// keep only large connected alpha islands (drops specks and stray fragments)
function islands(cv, minFrac) {
  const w = cv.width, h = cv.height;
  const d = ctxOf(cv).getImageData(0, 0, w, h);
  const a = d.data;
  const label = new Int32Array(w * h).fill(-1);
  const areas = [];
  for (let s = 0; s < w * h; s++) {
    if (a[s * 4 + 3] <= 8 || label[s] >= 0) continue;
    const id = areas.length;
    let area = 0;
    const stack = [s];
    label[s] = id;
    while (stack.length) {
      const cur = stack.pop();
      area++;
      const cx = cur % w, cy = (cur / w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
        const ns = ny * w + nx;
        if (a[ns * 4 + 3] > 8 && label[ns] < 0) { label[ns] = id; stack.push(ns); }
      }
    }
    areas.push(area);
  }
  if (!areas.length) return cv;
  const max = Math.max(...areas);
  const min = max * (minFrac || 0.03);
  for (let s = 0; s < w * h; s++) {
    if (label[s] >= 0 && areas[label[s]] < min) a[s * 4 + 3] = 0;
  }
  ctxOf(cv).putImageData(d, 0, 0);
  return cv;
}

function trim(cv) {
  const w = cv.width, h = cv.height;
  const d = ctxOf(cv).getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return cv;
  const out = make(x1 - x0 + 1, y1 - y0 + 1);
  ctxOf(out).drawImage(cv, -x0, -y0);
  return out;
}

function savePng(cv, p) {
  mkdirp(path.dirname(p));
  fs.writeFileSync(p, cv.toBuffer('image/png'));
}

function checker(w, h) {
  const cv = make(w, h);
  const g = ctxOf(cv);
  for (let y = 0; y < h; y += 16) {
    for (let x = 0; x < w; x += 16) {
      g.fillStyle = ((x + y) / 16) % 2 === 0 ? '#333' : '#555';
      g.fillRect(x, y, 16, 16);
    }
  }
  return cv;
}

function montage(cells, cols, outPath, labelPrefix) {
  const cw = 140, ch = 150;
  const rows = Math.ceil(cells.length / cols);
  const cv = checker(cols * cw, rows * ch);
  const g = ctxOf(cv);
  cells.forEach((c, i) => {
    const cx = (i % cols) * cw, cy = Math.floor(i / cols) * ch;
    const s = Math.min((cw - 8) / c.cv.width, (ch - 26) / c.cv.height, 1.8);
    const dw = c.cv.width * s, dh = c.cv.height * s;
    g.drawImage(c.cv, cx + (cw - dw) / 2, cy + (ch - 22 - dh) / 2 + 4, dw, dh);
    g.fillStyle = '#ffdd44';
    g.font = '11px sans-serif';
    g.fillText(labelPrefix + i, cx + 4, cy + ch - 6);
  });
  savePng(cv, outPath);
}

// crop box [x0,y0,x1,y1] from a loaded image, key out bg, island-clean, trim
function cutSprite(img, box, tol) {
  const w = box[2] - box[0] + 1, h = box[3] - box[1] + 1;
  const cv = make(w, h);
  ctxOf(cv).drawImage(img, -box[0], -box[1]);
  removeBg(cv, tol);
  islands(cv, 0.03);
  return trim(cv);
}

async function main() {
  mkdirp(OUT);

  // ---------- 1. hero + enemy + prop sprites from starter sheet (4x4 grid, black bg)
  const starterMap = [
    ['hero_knight', 0, 0], ['hero_mage', 1, 0], ['hero_rogue', 2, 0], ['hero_archer', 3, 0],
    ['enemy_bat', 0, 1], ['enemy_slime', 1, 1], ['enemy_skeleton', 2, 1], ['enemy_ghost', 3, 1],
    ['enemy_golem', 0, 2], ['enemy_fire_imp', 1, 2], ['enemy_spider', 2, 2], ['enemy_ice_wolf', 3, 2],
    ['prop_pine_tree', 0, 3], ['prop_flowering_bush', 1, 3], ['prop_tombstone', 2, 3], ['prop_ice_crystals', 3, 3],
  ];
  const starter = await napi.loadImage(path.join(SRC, 'starter_sprite_sheet.png'));
  const sprCells = [];
  for (const [name, col, row] of starterMap) {
    const x0 = col * 384, y0 = row * 256;
    const cv = cutSprite(starter, [x0 + 2, y0 + 2, x0 + 381, y0 + 253], 22);
    savePng(cv, path.join(OUT, 'sprites', name + '.png'));
    sprCells.push({ name, cv });
    console.log('sprite', name, cv.width + 'x' + cv.height);
  }

  // hero_priest: characters.png, priest row 2nd figure (measured ~142,250 43x46)
  const chars = await napi.loadImage(path.join(SRC, 'characters.png'));
  const priest = cutSprite(chars, [136, 244, 168, 300], 40);
  savePng(priest, path.join(OUT, 'sprites', 'hero_priest.png'));
  sprCells.push({ name: 'hero_priest', cv: priest });
  console.log('hero_priest', priest.width + 'x' + priest.height);
  montage(sprCells, 6, '/tmp/mont_sprites.png', '');

  // ---------- 2. bosses: manual boxes (2 cols x 3 rows, measured from ruler)
  const bossesImg = await napi.loadImage(path.join(SRC, 'bosses.png'));
  const bossBoxes = [
    ['boss_colossus', 2, 30, 140, 142],
    ['boss_magmatitan', 141, 24, 345, 145],
    ['boss_icegiant', 8, 128, 153, 222],
    ['boss_reaper', 165, 122, 338, 222],
    ['boss_frostwraith', 0, 208, 163, 306],
    ['boss_demon', 158, 205, 345, 306],
  ];
  const bossCells = [];
  for (const [name, x0, y0, x1, y1] of bossBoxes) {
    const cv = cutSprite(bossesImg, [x0, y0, x1, y1], 40);
    savePng(cv, path.join(OUT, 'bosses', name + '.png'));
    bossCells.push({ name, cv });
    console.log('boss', name, cv.width + 'x' + cv.height);
  }
  montage(bossCells, 3, '/tmp/mont_bosses.png', '');

  // ---------- 3. monsters: row bands + CCL (worked well: 32 cells)
  const monImg = await napi.loadImage(path.join(SRC, 'monsters.png'));
  const monCells = rowCcl(monImg, { topSkip: 26, rows: 5, maxW: 120, maxH: 200, tol: 46 });
  monCells.forEach((c, i) => {
    const name = 'mob_' + String(i).padStart(2, '0');
    savePng(c.cv, path.join(OUT, 'mobs', name + '.png'));
  });
  console.log('monsters cells:', monCells.length);
  montage(monCells, 8, '/tmp/mont_monsters.png', '');

  // ---------- 4. equipment: uniform 12x3 with inset (cuts frame edges)
  const eqImg = await napi.loadImage(path.join(SRC, 'equipment.png'));
  const eqCells = uniformGrid(eqImg, { topSkip: 26, rows: 3, cols: 12, snap: 12, inset: 5, tol: 46 });
  eqCells.forEach((c, i) => {
    savePng(c.cv, path.join(OUT, 'icons', 'equip_' + String(i).padStart(2, '0') + '.png'));
  });
  console.log('equipment cells:', eqCells.length);
  montage(eqCells, 12, '/tmp/mont_equipment.png', '');

  // ---------- 5. effects: uniform 6x2
  const fxImg = await napi.loadImage(path.join(SRC, 'effects.png'));
  const fxCells = uniformGrid(fxImg, { topSkip: 26, rows: 2, cols: 6, snap: 16, inset: 1, tol: 46 });
  fxCells.forEach((c, i) => {
    savePng(c.cv, path.join(OUT, 'fx', 'eff_' + String(i).padStart(2, '0') + '.png'));
  });
  console.log('effects cells:', fxCells.length);
  montage(fxCells, 6, '/tmp/mont_effects.png', '');

  // ---------- 6. grounds + maps + town
  for (const m of ['forest', 'tundra', 'ashlands', 'crypt']) {
    fs.copyFileSync(path.join(SRC, m + '.png'), path.join(OUT, 'ground', m + '.png'));
    fs.copyFileSync(path.join(SRC, m + '_original.png'), path.join(OUT, 'maps', m + '.png'));
    console.log('ground+map', m);
  }
  fs.copyFileSync(path.join(SRC, 'havenfall_approved.jpeg'), path.join(OUT, 'havenfall.jpg'));
  console.log('havenfall copied');
}

// ---- uniform grid slicing with valley-snapped boundaries + inset
function uniformGrid(img, opts) {
  const cv0 = make(img.width, img.height);
  ctxOf(cv0).drawImage(img, 0, 0);
  const w = cv0.width, h = cv0.height;
  const top = opts.topSkip || 0;
  const g = ctxOf(cv0);
  const d = g.getImageData(0, 0, w, h).data;
  const colProf = new Float32Array(w);
  const rowProf = new Float32Array(h);
  for (let y = top; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r = d[i], gg = d[i + 1], b = d[i + 2];
      const gold = r > 90 && gg > 70 && b < 120 && r - b > 25;
      if (d[i + 3] > 8 && !gold) { colProf[x]++; rowProf[y]++; }
    }
  }
  const snapLine = (prof, lo, hi, ideal) => {
    const snap = opts.snap || 0;
    if (!snap) return ideal;
    let mi = ideal, mv = Infinity;
    for (let v = Math.max(lo, ideal - snap); v <= Math.min(hi, ideal + snap); v++) {
      if (prof[v] < mv) { mv = prof[v]; mi = v; }
    }
    return mi;
  };
  const xs = [], ys = [];
  for (let i = 0; i <= opts.cols; i++) xs.push(snapLine(colProf, 1, w - 1, Math.round((w * i) / opts.cols)));
  for (let j = 0; j <= opts.rows; j++) ys.push(snapLine(rowProf, top + 1, h - 1, top + Math.round(((h - top) * j) / opts.rows)));
  const inset = opts.inset || 0;
  const cells = [];
  for (let j = 0; j + 1 < ys.length; j++) {
    for (let i = 0; i + 1 < xs.length; i++) {
      const box = [xs[i] + inset, ys[j] + inset, xs[i + 1] - 1 - inset, ys[j + 1] - 1 - inset];
      if (box[2] - box[0] < 8 || box[3] - box[1] < 8) continue;
      cells.push({ cv: cutSprite(cv0, box, opts.tol || 46) });
    }
  }
  return cells;
}

// ---- row bands + connected components + projection split
function rowCcl(img, opts) {
  const cv = make(img.width, img.height);
  ctxOf(cv).drawImage(img, 0, 0);
  removeBg(cv, opts.tol || 46);
  const w = cv.width, h = cv.height;
  const d = ctxOf(cv).getImageData(0, 0, w, h).data;
  const top = opts.topSkip || 0;
  const rows = opts.rows;
  const pitch = (h - top) / rows;
  const boxes = [];
  for (let rr = 0; rr < rows; rr++) {
    const by0 = top + Math.round(rr * pitch);
    const by1 = Math.min(h - 1, top + Math.round((rr + 1) * pitch) - 1);
    const solid = new Uint8Array(w * h);
    for (let y = by0; y <= by1; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (d[i + 3] > 8) solid[y * w + x] = 1;
      }
    }
    const dil = new Uint8Array(solid);
    for (let y = by0; y <= by1; y++) {
      for (let x = 0; x < w; x++) {
        if (!solid[y * w + x]) continue;
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < w && ny >= by0 && ny <= by1) dil[ny * w + nx] = 1;
          }
        }
      }
    }
    const label = new Int32Array(w * h).fill(-1);
    for (let y = by0; y <= by1; y++) {
      for (let x = 0; x < w; x++) {
        const s = y * w + x;
        if (!dil[s] || label[s] >= 0) continue;
        const comp = { x0: x, y0: y, x1: x, y1: y };
        const stack = [x, y];
        label[s] = 1;
        while (stack.length) {
          const cy = stack.pop();
          const cx = stack.pop();
          if (cx < comp.x0) comp.x0 = cx;
          if (cx > comp.x1) comp.x1 = cx;
          if (cy < comp.y0) comp.y0 = cy;
          if (cy > comp.y1) comp.y1 = cy;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = cx + dx, ny = cy + dy;
            if (nx < 0 || nx >= w || ny < by0 || ny > by1) continue;
            const ns = ny * w + nx;
            if (dil[ns] && label[ns] < 0) { label[ns] = 1; stack.push(nx, ny); }
          }
        }
        // tighten to real alpha
        let tx0 = comp.x1, ty0 = comp.y1, tx1 = comp.x0, ty1 = comp.y0;
        for (let y2 = comp.y0; y2 <= comp.y1; y2++) {
          for (let x2 = comp.x0; x2 <= comp.x1; x2++) {
            const i = (y2 * w + x2) * 4;
            if (d[i + 3] > 8) {
              if (x2 < tx0) tx0 = x2;
              if (x2 > tx1) tx1 = x2;
              if (y2 < ty0) ty0 = y2;
              if (y2 > ty1) ty1 = y2;
            }
          }
        }
        if (tx1 - tx0 < 10 || ty1 - ty0 < 10) continue;
        boxes.push(...splitOversized(cv, { x0: tx0, y0: ty0, x1: tx1, y1: ty1 }, opts.maxW || 120, opts.maxH || 200, 0));
      }
    }
  }
  boxes.sort((a, b) => (a.y0 + (a.y1 - a.y0) / 2) - (b.y0 + (b.y1 - b.y0) / 2) || a.x0 - b.x0);
  return boxes.map((b) => ({ cv: cutSprite(cv, [b.x0, b.y0, b.x1, b.y1], opts.tol || 40) }));
}

function splitOversized(cv, box, maxW, maxH, depth) {
  if (depth > 3) return [box];
  const w = box.x1 - box.x0 + 1, h = box.y1 - box.y0 + 1;
  const splitV = w > maxW;
  const splitH = !splitV && h > maxH;
  if (!splitV && !splitH) return [box];
  const d = ctxOf(cv).getImageData(box.x0, box.y0, w, h).data;
  const n = splitV ? w : h;
  const prof = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = 0; j < (splitV ? h : w); j++) {
      const px = splitV ? i : j, py = splitV ? j : i;
      if (d[(py * w + px) * 4 + 3] > 8) s++;
    }
    prof[i] = s;
  }
  const sm = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0, c = 0;
    for (let k = -2; k <= 2; k++) {
      const j = i + k;
      if (j >= 0 && j < n) { s += prof[j]; c++; }
    }
    sm[i] = s / c;
  }
  let mi = Math.floor(n / 2), mv = Infinity;
  for (let i = Math.floor(n * 0.25); i <= Math.ceil(n * 0.75); i++) {
    if (sm[i] < mv) { mv = sm[i]; mi = i; }
  }
  const b1 = { ...box }, b2 = { ...box };
  if (splitV) { b1.x1 = box.x0 + mi - 1; b2.x0 = box.x0 + mi; }
  else { b1.y1 = box.y0 + mi - 1; b2.y0 = box.y0 + mi; }
  return [...splitOversized(cv, b1, maxW, maxH, depth + 1), ...splitOversized(cv, b2, maxW, maxH, depth + 1)];
}

module.exports = { removeBg, islands, trim, cutSprite, montage, rowCcl, uniformGrid, splitOversized, make, ctxOf, savePng, checker };

if (require.main === module) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
