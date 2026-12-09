#!/usr/bin/env node
// round 6+: painted priest-line designs from the "JOB PROGRESSION" mockup →
// hero3 cards + form sprites for priest / bishop / inquisitor.
// Pipeline: scrub frame/arrow/nameplate decorations by component identity,
// then bright-core cutout (+ dark layer for the inquisitor's maroon cape),
// component keep-by-touch, trim.
const napi = require('@napi-rs/canvas');
const fs = require('fs');

const OUT = '/tmp/priest_redo2';
fs.mkdirSync(OUT, { recursive: true });

function morphFill(d, w, h, keepDark = false) {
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
  if (keepDark) return;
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

// keep a component if it is big (figure parts; decorations are pre-scrubbed),
// if its pixels touch the main component within 8px, or (bootsZone) if it lies
// in the center-bottom boots strip (the boots are separated from the dress by a
// deep shadow gap of 18-25px)
function keepByTouch(cs, d, w, h, bootsZone = false) {
  const main = cs.slice().sort((a, b) => b.n - a.n)[0];
  const near = new Uint8Array(w * h);
  for (const p of main.pts) {
    const px = p % w, py = (p / w) | 0;
    for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) {
      const nx = px + dx, ny = py + dy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h) near[ny * w + nx] = 1;
    }
  }
  const kept = cs.filter(c => {
    if (c === main || c.n >= 5000) return true;
    if (bootsZone) {
      const [x0, y0, x1, y1] = c.bbox;
      if (c.n >= 30 && x0 >= 0.38 * w && x1 <= 0.62 * w && y0 >= 0.85 * h) return true;
    }
    return c.n >= 200 && c.pts.some(p => near[p]);
  });
  const wipe = new Uint8Array(w * h);
  for (const c of cs) if (!kept.includes(c)) for (const q of c.pts) wipe[q] = 1;
  for (let q = 0; q < w * h; q++) if (wipe[q]) d[q * 4 + 3] = 0;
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
    morphFill(d, cw, chh, true);
    const cs2 = comps(d, cw, chh).sort((a, b) => b.n - a.n);
    keepByTouch(cs2, d, cw, chh, true);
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
  keepByTouch(comps(d, cw, chh), d, cw, chh);
  g.putImageData(id, 0, 0);
  return finalize(cv, d, cw, chh);
}

// erase frame / title / arrow / nameplate decorations from the full mockup by
// component identity (their bboxes lie in known decoration bands). Uses a
// temporary bright mask — the source pixels (incl. the dark cape layer) keep
// their original alpha.
function scrubDecor(img) {
  const W = img.width, H = img.height;
  const cv = napi.createCanvas(W, H);
  const g = cv.getContext('2d');
  g.drawImage(img, 0, 0);
  const id = g.getImageData(0, 0, W, H);
  const d = id.data;
  const mask = { data: new Uint8ClampedArray(W * H * 4) };
  for (let p = 0; p < W * H; p++) {
    const i = p * 4;
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    mask.data[i + 3] = (lum > 72 && d[i + 3] > 190) ? 255 : 0;
    mask.data[i] = d[i]; mask.data[i + 1] = d[i + 1]; mask.data[i + 2] = d[i + 2];
  }
  let n = 0;
  for (const c of comps(mask.data, W, H)) {
    const [x0, y0, x1, y1] = c.bbox;
    const decor =
      y1 <= 105 ||                                        // title band
      y0 >= 780 ||                                        // nameplates / bottom
      x1 <= 65 || x0 >= 1485 ||                           // side frames
      (x1 <= 210 && y1 <= 210) ||                         // top-left corner
      (x0 >= 1300 && y1 <= 192) ||                        // top-right corner
      (x0 >= 448 && x1 <= 508 && y0 >= 425 && y1 <= 492) ||   // arrow 1
      (x0 >= 932 && x1 <= 992 && y0 >= 425 && y1 <= 492);     // arrow 2
    if (decor) { for (const p of c.pts) d[p * 4 + 3] = 0; n++; }
  }
  g.putImageData(id, 0, 0);
  console.log('scrubbed', n, 'decor comps');
  return cv;
}

// Remove the mockup's baked dashed ring ellipse around the feet (the card draws
// its own ring). Geometry as fractions of the trimmed canvas; the ellipse was
// re-measured on the wide-crop inquisitor output.
function stripRing(cv) {
  const w = cv.width, h = cv.height;
  const g = cv.getContext('2d');
  const id = g.getImageData(0, 0, w, h);
  const d = id.data;
  const cx = 0.475 * w, cy = 0.905 * h, rx = 0.44 * w, ry = 0.085 * h;
  const arcGold = (i) => d[i] >= 130 && d[i] - d[i + 2] >= 55 && d[i + 1] >= 80 && d[i + 2] <= 135;
  const warmBrown = (i) => d[i] >= 75 && d[i] > d[i + 1] && d[i + 1] >= d[i + 2] && d[i] - d[i + 2] >= 25 && d[i + 2] <= 140;
  const prot = (x, y) =>
    (y >= 0.845 * h && y <= 0.888 * h && x > 0.20 * w && x < 0.80 * w) ||
    (y > 0.888 * h && y <= 0.900 * h && x > 0.27 * w && x < 0.80 * w) ||
    (y <= 0.905 * h && x > 0.68 * w) ||
    (y >= 0.855 * h && y < 0.958 * h && x > 0.32 * w && x < 0.64 * w) ||
    (y >= 0.958 * h && y < 0.988 * h && x > 0.44 * w && x < 0.61 * w);
  for (let y = Math.floor(0.85 * h); y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] === 0) continue;
      const v = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (v <= 0.45 || v >= 1.60) continue;
      const kill = arcGold(i) || (y > 0.905 * h && warmBrown(i));
      if (kill && !prot(x, y)) d[i + 3] = 0;
    }
  }
  g.putImageData(id, 0, 0);
}

(async () => {
  const raw = await napi.loadImage(fs.readFileSync('/tmp/arena-coding-uploads/D45806F7-045C-47B8-9F15-D76295815D96.png'));
  console.log('source', raw.width, raw.height);
  const img = scrubDecor(raw);
  const boxes = {
    priest: [70, 186, 455, 718],
    bishop: [508, 142, 985, 720],
    inquisitor: [992, 108, 1534, 725],
  };
  for (const [id, box] of Object.entries(boxes)) {
    const cv = extract(img, ...box, id === 'inquisitor' ? 52 : 72);
    fs.writeFileSync(`${OUT}/chibi_${id}.png`, cv.toBuffer('image/png'));
    console.log(id, cv.width, 'x', cv.height);
  }
})();
