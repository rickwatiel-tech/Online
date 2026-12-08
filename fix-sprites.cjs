// Fix pass: semantic monster cells, boss re-cuts, archer poses, fx clips from skills.png
// Run: NODE_PATH=/tmp/canvas-test/node_modules node fix-sprites.cjs
const napi = require('@napi-rs/canvas');
const fs = require('fs');
const path = require('path');
const { removeBg, islands, trim, make, ctxOf, savePng, montage } = require('./process-assets.cjs');

const OUT = path.join(__dirname, 'public', 'assets');

function pickComponent(img, box, tol) {
  const w = box[2] - box[0] + 1, h = box[3] - box[1] + 1;
  const cv = make(w, h);
  ctxOf(cv).drawImage(img, -box[0], -box[1]);
  removeBg(cv, tol);
  const g = ctxOf(cv);
  const d = g.getImageData(0, 0, w, h).data;
  const label = new Int32Array(w * h).fill(-1);
  const comps = [];
  for (let i = 0; i < w * h; i++) {
    if (d[i * 4 + 3] <= 8 || label[i] >= 0) continue;
    const comp = { x0: w, y0: h, x1: 0, y1: 0, n: 0 };
    const stack = [i];
    label[i] = 1;
    while (stack.length) {
      const cur = stack.pop();
      comp.n++;
      const cx = cur % w, cy = (cur / w) | 0;
      if (cx < comp.x0) comp.x0 = cx;
      if (cx > comp.x1) comp.x1 = cx;
      if (cy < comp.y0) comp.y0 = cy;
      if (cy > comp.y1) comp.y1 = cy;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
        const ns = ny * w + nx;
        if (d[ns * 4 + 3] > 8 && label[ns] < 0) { label[ns] = 1; stack.push(ns); }
      }
    }
    comps.push(comp);
  }
  comps.sort((a, b) => b.n - a.n);
  const best = comps[0];
  if (!best) return trim(cv);
  const sub = make(best.x1 - best.x0 + 1, best.y1 - best.y0 + 1);
  ctxOf(sub).drawImage(cv, -best.x0, -best.y0);
  return sub;
}

function cutCell(img, box, tol = 26) {
  const w = box[2] - box[0] + 1, h = box[3] - box[1] + 1;
  const cv = make(w, h);
  ctxOf(cv).drawImage(img, -box[0], -box[1]);
  removeBg(cv, tol);
  islands(cv, 0.004);
  return trim(cv);
}

async function main() {
  const review = [];

  // ---------- 1. monsters: semantic cells
  const mon = await napi.loadImage(path.join(__dirname, 'assets', 'monsters.png'));
  const MON = {
    iceslime: [118, 26, 175, 80],
    shroom: [178, 26, 233, 80],
    frostshade: [236, 26, 292, 80],
    yeti: [295, 26, 350, 80],
    cultist: [118, 83, 175, 138],
    treant: [295, 83, 350, 138],
    hound: [353, 83, 410, 138],
    mummy: [60, 143, 115, 198],
    magmagolem: [178, 143, 233, 198],
    wolf: [295, 203, 350, 258],
    bonespider: [2, 252, 57, 306],
    orc: [60, 252, 115, 306],
    gargoyle: [236, 252, 292, 306],
  };
  for (const [name, box] of Object.entries(MON)) {
    const cv = cutCell(mon, box);
    savePng(cv, path.join(OUT, 'mobs', name + '.png'));
    review.push({ name: 'mob:' + name, cv });
  }

  // ---------- 2. bosses: precise re-cuts
  const bos = await napi.loadImage(path.join(__dirname, 'assets', 'bosses.png'));
  const BOS = {
    colossus: [4, 24, 170, 144],
    magmatitan: [163, 38, 345, 150],
    icegiant: [5, 147, 156, 238],
    reaper: [212, 120, 342, 224],
    frostwraith: [0, 203, 168, 306],
    demon: [216, 230, 345, 306],
  };
  for (const [name, box] of Object.entries(BOS)) {
    const cv = cutCell(bos, box, 22);
    savePng(cv, path.join(OUT, 'bosses', 'boss_' + name + '.png'));
    review.push({ name: 'boss:' + name, cv });
  }

  // ---------- 3. archer tier poses (one clean figure per tier group)
  const strip = await napi.loadImage(path.join(__dirname, 'assets', 'v2', 'archer_overview.png'));
  for (const [name, x0, x1] of [
    ['form_archer', 285, 384],
    ['form_ranger', 570, 672],
    ['form_sharpshooter', 780, 888],
  ]) {
    // keep the largest pose component in the pose area
    const cv = pickComponent(strip, [x0, 0, x1, 123], 30);
    savePng(cv, path.join(OUT, 'forms', name + '.png'));
    review.push({ name: 'arch:' + name + ' ' + cv.width + 'x' + cv.height, cv });
  }

  // review montages
  montage(review, 8, '/tmp/mont_fix1.png', '');
  console.log('done');
}

main().catch((e) => { console.error(e); process.exit(1); });
