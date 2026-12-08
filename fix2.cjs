// Fix pass 2: largest-component cleanup + boss bleed trims
// Run: NODE_PATH=/tmp/canvas-test/node_modules node fix2.cjs
const napi = require('@napi-rs/canvas');
const fs = require('fs');
const path = require('path');
const { removeBg, make, ctxOf, savePng, montage } = require('./process-assets.cjs');

const OUT = path.join(__dirname, 'public', 'assets');

function largest(img, box, tol) {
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
  const sub = make(best.x1 - best.x0 + 1, best.y1 - best.y0 + 1);
  ctxOf(sub).drawImage(cv, -best.x0, -best.y0);
  return sub;
}

function cutCell(img, box, tol) {
  const w = box[2] - box[0] + 1, h = box[3] - box[1] + 1;
  const cv = make(w, h);
  ctxOf(cv).drawImage(img, -box[0], -box[1]);
  removeBg(cv, tol);
  // drop specks: components under 0.05% of area
  const g = ctxOf(cv);
  const d = g.getImageData(0, 0, w, h).data;
  const label = new Int32Array(w * h).fill(-1);
  const comps = [];
  for (let i = 0; i < w * h; i++) {
    if (d[i * 4 + 3] <= 8 || label[i] >= 0) continue;
    const comp = { pts: [] };
    const stack = [i];
    label[i] = 1;
    while (stack.length) {
      const cur = stack.pop();
      comp.pts.push(cur);
      const cx = cur % w, cy = (cur / w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
        const ns = ny * w + nx;
        if (d[ns * 4 + 3] > 8 && label[ns] < 0) { label[ns] = 1; stack.push(ns); }
      }
    }
    comps.push(comp);
  }
  for (const c of comps) {
    if (c.pts.length < 0.0005 * w * h) for (const pt of c.pts) d[pt * 4 + 3] = 0;
  }
  const id = g.createImageData(w, h);
  id.data.set(d);
  g.putImageData(id, 0, 0);
  // trim
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (d[(y * w + x) * 4 + 3] > 8) {
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  const sub = make(x1 - x0 + 1, y1 - y0 + 1);
  ctxOf(sub).drawImage(cv, -x0, -y0);
  return sub;
}

async function main() {
  const review = [];
  const mon = await napi.loadImage(path.join(__dirname, 'assets', 'monsters.png'));
  const MON = {
    iceslime: [118, 26, 175, 80],
    shroom: [178, 26, 233, 80],
    frostshade: [236, 26, 292, 80],
    cultist: [118, 83, 175, 138],
    mummy: [60, 143, 115, 198],
    wolf: [295, 203, 350, 258],
    gargoyle: [228, 246, 302, 306],
    treant: [295, 83, 350, 138],
    hound: [353, 83, 410, 138],
    magmagolem: [178, 143, 233, 198],
    orc: [60, 252, 115, 306],
    bonespider: [2, 252, 57, 306],
    cultist: [118, 83, 175, 138],
    yeti: [295, 26, 350, 80],
  };
  for (const [name, box] of Object.entries(MON)) {
    const cv = largest(mon, box, 26);
    savePng(cv, path.join(OUT, 'mobs', name + '.png'));
    review.push({ name: 'mob:' + name + ' ' + cv.width + 'x' + cv.height, cv });
  }

  const bos = await napi.loadImage(path.join(__dirname, 'assets', 'bosses.png'));
  const BOS = {
    colossus: [4, 24, 126, 121],
    magmatitan: [175, 38, 345, 143],
    icegiant: [4, 140, 158, 216],
    frostwraith: [0, 223, 168, 306],
    reaper: [212, 120, 342, 224],
  };
  for (const [name, box] of Object.entries(BOS)) {
    const cv = cutCell(bos, box, 22);
    if (name === 'magmatitan') {
      // clear the reaper's skull/head that pokes up into this crop
      const g2 = ctxOf(cv);
      const oy = box[1];
      g2.clearRect(Math.round(cv.width * 0.33), 122 - oy < 0 ? 0 : Math.round(cv.height * (122 - oy) / (box[3] - box[1] + 1)), Math.round(cv.width * 0.42), cv.height);
    }
    savePng(cv, path.join(OUT, 'bosses', 'boss_' + name + '.png'));
    review.push({ name: 'boss:' + name + ' ' + cv.width + 'x' + cv.height, cv });
  }
  montage(review, 8, '/tmp/mont_fix3.png', '');
  console.log('done');
}

main().catch((e) => { console.error(e); process.exit(1); });
