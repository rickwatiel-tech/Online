// Auto-slice skills.png effect rows into animation clips.
// Rows detected by horizontal ink projection; within a row, x-gaps separate clips;
// within a clip, x-ordered components (merged when x-overlapping) = frames.
// Run: NODE_PATH=/tmp/canvas-test/node_modules node slice-fx.cjs
const napi = require('@napi-rs/canvas');
const fs = require('fs');
const path = require('path');
const { removeBg, make, ctxOf, savePng, montage } = require('./process-assets.cjs');

const OUT = path.join(__dirname, 'public', 'assets');

async function main() {
  const sk = await napi.loadImage(path.join(__dirname, 'assets', 'v2', 'skills.png'));
  const W = sk.width, H = sk.height;
  const cv = make(W, H);
  ctxOf(cv).drawImage(sk, 0, 0);
  removeBg(cv, 24);
  const g = ctxOf(cv);
  const d = g.getImageData(0, 0, W, H).data;
  const ink = (x, y) => d[(y * W + x) * 4 + 3] > 48;

  // 1. horizontal ink rows (skip top icon row above y=62 and bottom small-badge area handled normally)
  const rows = [];
  let y0 = -1;
  for (let y = 58; y < H; y++) {
    let has = false;
    for (let x = 0; x < W; x += 3) if (ink(x, y)) { has = true; break; }
    if (has && y0 < 0) y0 = y;
    if (!has && y0 >= 0) { rows.push([y0, y - 1]); y0 = -1; }
  }
  if (y0 >= 0) rows.push([y0, H - 1]);
  console.log('rows:', rows.map((r) => r.join('-')).join(' '));

  const clipTable = {};
  const review = [];
  let clipIdx = 0;
  for (const [ry0, ry1] of rows) {
    if (ry1 - ry0 < 12) continue;
    // x-ink columns of this row
    const colHas = [];
    for (let x = 0; x < W; x++) {
      let has = false;
      for (let y = ry0; y <= ry1; y += 2) if (ink(x, y)) { has = true; break; }
      colHas.push(has);
    }
    // runs separated by gaps >= 22 px
    const runs = [];
    let sx = -1, gap = 0;
    for (let x = 0; x < W; x++) {
      if (colHas[x]) {
        if (sx < 0) sx = x;
        gap = 0;
      } else if (sx >= 0) {
        gap++;
        if (gap >= 22) { runs.push([sx, x - gap]); sx = -1; }
      }
    }
    if (sx >= 0) runs.push([sx, W - 1]);
    for (const [x0, x1] of runs) {
      if (x1 - x0 < 14) continue;
      // frames = x-gap segments (gap >= 4 px), components inside a segment merged
      const w = x1 - x0 + 1, h = ry1 - ry0 + 1;
      const sub = make(w, h);
      ctxOf(sub).drawImage(cv, -x0, -ry0);
      const sg = ctxOf(sub);
      const sd = sg.getImageData(0, 0, w, h).data;
      const segHas = [];
      for (let x = 0; x < w; x++) {
        let has = false;
        for (let y = 0; y < h; y++) if (sd[(y * w + x) * 4 + 3] > 48) { has = true; break; }
        segHas.push(has);
      }
      const merged = [];
      let fx0 = -1, gap2 = 0;
      for (let x = 0; x < w; x++) {
        if (segHas[x]) {
          if (fx0 < 0) fx0 = x;
          gap2 = 0;
        } else if (fx0 >= 0) {
          gap2++;
          if (gap2 >= 4) { merged.push({ x0: fx0, x1: x - gap2, y0: 0, y1: h - 1 }); fx0 = -1; }
        }
      }
      if (fx0 >= 0) merged.push({ x0: fx0, x1: w - 1, y0: 0, y1: h - 1 });
      // tighten each frame to its ink bbox
      for (const m of merged) {
        let bx0 = m.x1, bx1 = m.x0, by0 = h, by1 = 0;
        for (let y = 0; y < h; y++) for (let x = m.x0; x <= m.x1; x++) {
          if (sd[(y * w + x) * 4 + 3] > 8) {
            if (x < bx0) bx0 = x; if (x > bx1) bx1 = x;
            if (y < by0) by0 = y; if (y > by1) by1 = y;
          }
        }
        m.x0 = bx0; m.x1 = bx1; m.y0 = by0; m.y1 = by1;
      }
      if (merged.length < 1) continue;
      const name = 'r' + clipIdx;
      clipTable[name] = merged.length;
      merged.forEach((c, i) => {
        const f = make(c.x1 - c.x0 + 1, c.y1 - c.y0 + 1);
        ctxOf(f).drawImage(sub, -c.x0, -c.y0);
        savePng(f, path.join(OUT, 'fx2', name + '_' + i + '.png'));
      });
      const mid = merged[Math.floor(merged.length / 2)];
      const mf = make(mid.x1 - mid.x0 + 1, mid.y1 - mid.y0 + 1);
      ctxOf(mf).drawImage(sub, -mid.x0, -mid.y0);
      review.push({ name: name + ':' + merged.length + ':' + (x1 - x0), cv: mf });
      console.log(name, 'x', x0, '-', x1, 'frames', merged.length);
      clipIdx++;
    }
  }
  fs.writeFileSync(path.join(OUT, 'fx2', 'clips.json'), JSON.stringify(clipTable, null, 2));
  montage(review, 8, '/tmp/mont_fx.png', '');
  console.log('total clips', clipIdx);
}

main().catch((e) => { console.error(e); process.exit(1); });
