#!/usr/bin/env node
// round 6: painted priest-line designs from the "JOB PROGRESSION" mockup →
// hero3 + form sprites for priest / bishop / inquisitor (same cutout recipe as
// priest-redo.cjs: bright-core + morphFill + comp rules + trim).
const napi = require('@napi-rs/canvas');
const fs = require('fs');

const OUT = '/tmp/priest_redo2';
fs.mkdirSync(OUT, { recursive: true });

function morphFill(d, w, h) {
  for (let pass = 0; pass < 2; pass++) {
    const add = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] !== 0) continue;
      let on = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (d[((y + dy) * w + x + dx) * 4 + 3] !== 0) on++;
      }
      if (on >= 5) add.push(i);
    }
    for (const i of add) {
      d[i] = 235; d[i + 1] = 225; d[i + 2] = 210; d[i + 3] = 255;
    }
  }
  // only fill enclosed holes where pixels are clearly lit (avoid dark pockets)
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = (y * w + x) * 4;
    if (d[i + 3] === 0) continue;
    if (d[i] < 55 && d[i + 1] < 55 && d[i + 2] < 55) d[i + 3] = 0;
  }
}

function comps(d, w, h) {
  const seen = new Uint8Array(w * h);
  const out = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x;
    if (seen[p] || d[p * 4 + 3] === 0) continue;
    const stack = [p];
    seen[p] = 1;
    const pts = [];
    while (stack.length) {
      const q = stack.pop();
      pts.push(q);
      const qx = q % w, qy = (q / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = qx + dx, ny = qy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const np = ny * w + nx;
        if (seen[np] || d[np * 4 + 3] === 0) continue;
        seen[np] = 1;
        stack.push(np);
      }
    }
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (const q of pts) {
      const qx = q % w, qy = (q / w) | 0;
      if (qx < x0) x0 = qx; if (qx > x1) x1 = qx;
      if (qy < y0) y0 = qy; if (qy > y1) y1 = qy;
    }
    out.push({ pts, n: pts.length, bbox: [x0, y0, x1, y1] });
  }
  return out;
}

function finalize(cv, d, cw, chh) {
  // tight trim
  let bx0 = cw, by0 = chh, bx1 = 0, by1 = 0;
  for (let y = 0; y < chh; y++) for (let x = 0; x < cw; x++) {
    if (d[(y * cw + x) * 4 + 3] > 8) {
      if (x < bx0) bx0 = x; if (x > bx1) bx1 = x;
      if (y < by0) by0 = y; if (y > by1) by1 = y;
    }
  }
  const tw = bx1 - bx0 + 1, th = by1 - by0 + 1;
  const out = napi.createCanvas(tw, th);
  out.getContext('2d').drawImage(cv, bx0, by0, tw, th, 0, 0, tw, th);
  return out;
}

function extract(src, x0, y0, x1, y1, lumMin = 72) {
  const cw = x1 - x0, chh = y1 - y0;
  const cv = napi.createCanvas(cw, chh);
  const g = cv.getContext('2d');
  g.drawImage(src, x0, y0, cw, chh, 0, 0, cw, chh);
  const id = g.getImageData(0, 0, cw, chh);
  const d = id.data;
  if (lumMin < 72) {
    // two-pass: bright layer (lum>72) + dark layer (lum in [lumMin,72], e.g. the
    // maroon cape) form components together so shaded bodies stay whole; the
    // attached ring arc is removed afterwards by stripRing geometry.
    const dark = [];
    for (let p = 0; p < cw * chh; p++) {
      const i = p * 4;
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      if (lum > 72 && d[i + 3] > 190) d[i + 3] = 255;
      else if (lum > lumMin && d[i + 3] > 190) { d[i + 3] = 255; dark.push(p); }
      else d[i + 3] = 0;
    }
    morphFill(d, cw, chh);
    let cs = comps(d, cw, chh).sort((a, b) => b.n - a.n);
    const main = cs[0];
    const kept = cs.filter(c => c === main || (
      c.n >= 400 &&
      Math.min(c.bbox[3], main.bbox[3] + 20) - Math.max(c.bbox[1], main.bbox[1] - 20) > 0 &&
      Math.min(c.bbox[2], main.bbox[2] + 20) - Math.max(c.bbox[0], main.bbox[0] - 20) > 0));
    const wipe = new Uint8Array(cw * chh);
    for (const c of cs) if (!kept.includes(c)) for (const q of c.pts) wipe[q] = 1;
    for (let q = 0; q < cw * chh; q++) if (wipe[q]) d[q * 4 + 3] = 0;
    g.putImageData(id, 0, 0);
    return finalize(cv, d, cw, chh);
  }
  for (let p = 0; p < cw * chh; p++) {
    const i = p * 4;
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    if (!(lum > lumMin && d[i + 3] > 190)) d[i + 3] = 0;
    else d[i + 3] = 255;
  }
  morphFill(d, cw, chh);
  let cs = comps(d, cw, chh).sort((a, b) => b.n - a.n);
  const main = cs[0];
  const kept = cs.filter(c => c === main || (
    c.n >= 400 &&
    Math.min(c.bbox[3], main.bbox[3] + 20) - Math.max(c.bbox[1], main.bbox[1] - 20) > 0 &&
    Math.min(c.bbox[2], main.bbox[2] + 20) - Math.max(c.bbox[0], main.bbox[0] - 20) > 0));
  const wipe = new Uint8Array(cw * chh);
  for (const c of cs) if (!kept.includes(c)) for (const q of c.pts) wipe[q] = 1;
  for (let q = 0; q < cw * chh; q++) if (wipe[q]) d[q * 4 + 3] = 0;
  g.putImageData(id, 0, 0);
  // tight trim
  let bx0 = cw, by0 = chh, bx1 = 0, by1 = 0;
  for (let y = 0; y < chh; y++) for (let x = 0; x < cw; x++) {
    if (d[(y * cw + x) * 4 + 3] > 8) {
      if (x < bx0) bx0 = x; if (x > bx1) bx1 = x;
      if (y < by0) by0 = y; if (y > by1) by1 = y;
    }
  }
  const tw = bx1 - bx0 + 1, th = by1 - by0 + 1;
  const out = napi.createCanvas(tw, th);
  out.getContext('2d').drawImage(cv, bx0, by0, tw, th, 0, 0, tw, th);
  return out;
}

(async () => {
  const img = await napi.loadImage('/tmp/arena-coding-uploads/D45806F7-045C-47B8-9F15-D76295815D96.png');
  console.log('source', img.width, img.height);
  const boxes = {
    priest: [125, 200, 450, 772],
    bishop: [512, 152, 902, 772],
    inquisitor: [950, 142, 1450, 772],
  };
  for (const [id, box] of Object.entries(boxes)) {
    const cv = extract(img, ...box, id === 'inquisitor' ? 52 : 72);
    if (id === 'inquisitor') stripRing(cv);
    fs.writeFileSync(`${OUT}/chibi_${id}.png`, cv.toBuffer('image/png'));
    console.log(id, cv.width, 'x', cv.height);
  }
})();

// Remove the mockup's baked dashed ring ellipse around the feet (the card draws
// its own ring). Runs on the trimmed inquisitor canvas; geometry as fractions.
// Inside the ellipse band, gold-brown ring pixels die unless they belong to the
// robe hem trim, the boots, or the staff pendant/cape zone.
function stripRing(cv) {
  const w = cv.width, h = cv.height;
  const g = cv.getContext('2d');
  const id = g.getImageData(0, 0, w, h);
  const d = id.data;
  const cx = 0.497 * w, cy = 0.918 * h, rx = 0.456 * w, ry = 0.075 * h;
  const arcGold = (i) => d[i] >= 130 && d[i] - d[i + 2] >= 55 && d[i + 1] >= 80 && d[i + 2] <= 135;
  const warmBrown = (i) => d[i] >= 75 && d[i] > d[i + 1] && d[i + 1] >= d[i + 2] && d[i] - d[i + 2] >= 25 && d[i + 2] <= 140;
  const prot = (x, y) =>
    (y >= 0.838 * h && y <= 0.875 * h && x > 0.190 * w && x < 0.797 * w) ||     // hem trim rows
    (y > 0.875 * h && y <= 0.886 * h && x > 0.262 * w && x < 0.797 * w) ||      // hem lower, tail-free
    (y <= 0.899 * h && x > 0.695 * w) ||                                        // pendant / cape right
    (y >= 0.844 * h && y < 0.953 * h && x > 0.330 * w && x < 0.633 * w) ||      // boot tops / ankles
    (y >= 0.953 * h && y < 0.984 * h && x > 0.455 * w && x < 0.597 * w);        // visible sole
  for (let y = Math.floor(0.845 * h); y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] === 0) continue;
      const v = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (v <= 0.50 || v >= 1.55) continue;
      const kill = arcGold(i) || (y > 0.899 * h && warmBrown(i));
      if (kill && !prot(x, y)) d[i + 3] = 0;
    }
  }
  g.putImageData(id, 0, 0);
}
