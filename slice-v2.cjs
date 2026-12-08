// Slice v2 class/skill sheets into cells via whole-sheet connected components.
// Run: NODE_PATH=/tmp/canvas-test/node_modules node slice-v2.cjs
const napi = require('@napi-rs/canvas');
const fs = require('fs');
const path = require('path');
const { removeBg, islands, trim, cutSprite, montage, splitOversized, make, ctxOf, savePng } = require('./process-assets.cjs');

const SRC = path.join(__dirname, 'assets', 'v2');
const OUT = '/tmp/v2';

function cclAll(img, tol, maxW, maxH) {
  const cv = make(img.width, img.height);
  ctxOf(cv).drawImage(img, 0, 0);
  removeBg(cv, tol);
  islands(cv, 0.002);
  const w = cv.width, h = cv.height;
  const d = ctxOf(cv).getImageData(0, 0, w, h).data;
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 8) solid[i] = 1;
  const dil = new Uint8Array(solid);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!solid[y * w + x]) continue;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && nx < w && ny >= 0 && ny < h) dil[ny * w + nx] = 1;
        }
      }
    }
  }
  const label = new Int32Array(w * h).fill(-1);
  const boxes = [];
  for (let y = 0; y < h; y++) {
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
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
          const ns = ny * w + nx;
          if (dil[ns] && label[ns] < 0) { label[ns] = 1; stack.push(nx, ny); }
        }
      }
      boxes.push(...splitOversized(cv, comp, maxW, maxH, 0));
    }
  }
  // tighten + filter
  const out = [];
  for (const b of boxes) {
    if (b.x1 - b.x0 < 12 || b.y1 - b.y0 < 12) continue;
    out.push(b);
  }
  out.sort((a, b) => (a.y0 + (a.y1 - a.y0) / 2) - (b.y0 + (b.y1 - b.y0) / 2) || a.x0 - b.x0);
  return out.map((b) => ({ box: b, cv: cutSprite(cv, [b.x0, b.y0, b.x1, b.y1], tol) }));
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const jobs = [
    ['squire.png', 26, 330, 330],
    ['mage.png', 26, 330, 330],
    ['thief.png', 26, 330, 330],
    ['priest.png', 26, 330, 330],
    ['priest_large.png', 26, 340, 360],
    ['summoner.png', 26, 330, 330],
    ['archer_overview.png', 26, 300, 300],
    ['skills.png', 26, 220, 220],
  ];
  for (const [file, tol, maxW, maxH] of jobs) {
    const img = await napi.loadImage(path.join(SRC, file));
    const cells = cclAll(img, tol, maxW, maxH);
    const name = file.replace('.png', '');
    const list = [];
    cells.forEach((c, i) => {
      const fn = name + '_' + String(i).padStart(2, '0');
      savePng(c.cv, path.join(OUT, fn + '.png'));
      list.push(`${i}:${c.box.x0},${c.box.y0},${c.box.x1 - c.box.x0 + 1}x${c.box.y1 - c.box.y0 + 1}`);
    });
    montage(cells, 10, '/tmp/mont2_' + name + '.png', name + ' ');
    console.log(name, 'cells:', cells.length);
    console.log('  ' + list.join(' '));
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
