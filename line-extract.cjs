// Round 11: re-extract class-card art from the line mockups with a COLOUR-DISTANCE
// mask (bg is flat ~rgb(22,14,30)) so shadow-side pixels, dark armour and the
// thin flame/cape wisps survive (the old luminance thresholds cut them).
// Lines: thief-line (02EC3227) top-row male figures + priest-line (D45806F7).
const napi = require('@napi-rs/canvas');
const fs = require('fs');

const OUT = '/tmp/line_extract';
fs.mkdirSync(OUT, { recursive: true });

// hole closure — KEEP each filled pixel's ORIGINAL colour (the mockup's dark
// armour cracks are real art; averaging them fabricated white speckle noise)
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
    for (const i of add) d[i + 3] = 255;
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

function goldWarm(d, i) {
  return (d[i] >= 130 && d[i] - d[i + 2] >= 55 && d[i + 1] >= 80 && d[i + 2] <= 135) ||
    (d[i] >= 75 && d[i] > d[i + 1] && d[i + 1] >= d[i + 2] && d[i] - d[i + 2] >= 25 && d[i + 2] <= 140);
}
function goldFrac(c, d, w) {
  let g = 0;
  for (const p of c.pts) if (goldWarm(d, p * 4)) g++;
  return g / c.n;
}

// seed big/zone comps then grow across shading gaps; gold ring dashes (bottom
// band, outside the boots strip) never join.
function keepFigure(cs, d, w, h, ringRings = true) {
  const main = cs.slice().sort((a, b) => b.n - a.n)[0];
  const frac = new Map();
  const f = (c) => { if (!frac.has(c)) frac.set(c, goldFrac(c, d, w)); return frac.get(c); };
  const inZone = (c) => {
    const [x0, y0, x1] = c.bbox;
    return x0 >= 0.40 * w && x1 <= 0.62 * w && y0 >= 0.86 * h;
  };
  const ringLike = (c) => {
    if (!ringRings) return false;
    const [x0, y0, x1, y1] = c.bbox;
    const flatArc = (x1 - x0) >= 2.2 * (y1 - y0) && (y1 - y0) <= 30;
    return y0 >= 0.85 * h && !inZone(c) && (f(c) > 0.6 || flatArc);
  };
  const kept = new Set([main]);
  for (const c of cs) {
    if (c === main || ringLike(c)) continue;
    const [x0, y0] = c.bbox;
    if (c.n >= 600 || (y0 < 0.35 * h && c.n >= 60) || (inZone(c) && c.n >= 200)) kept.add(c);
  }
  for (let pass = 0; pass < 8; pass++) {
    const near = new Uint8Array(w * h);
    for (const c of kept) for (const p of c.pts) {
      const px = p % w, py = (p / w) | 0;
      for (let dy = -24; dy <= 24; dy++) for (let dx = -24; dx <= 24; dx++) {
        const nx = px + dx, ny = py + dy;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h) near[ny * w + nx] = 1;
      }
    }
    let added = 0;
    for (const c of cs) {
      if (kept.has(c) || ringLike(c) || c.n < 60) continue;
      const [, y0, x1, y1] = c.bbox;
      const vertical = (y1 - y0) >= 2 * (x1 - c.bbox[0]);
      if (!(f(c) < 0.75 || vertical)) continue;
      if (c.pts.some(p => near[p])) { kept.add(c); added++; }
    }
    if (!added) break;
  }
  const wipe = new Uint8Array(w * h);
  for (const c of cs) if (!kept.has(c)) for (const q of c.pts) wipe[q] = 1;
  for (let q = 0; q < w * h; q++) if (wipe[q]) d[q * 4 + 3] = 0;
}

// bottom-band janitor: ring-arc dashes (flat gold runs) and the ground disc
// (thick dark blob) are physically connected to the boots, so they need
// pixel-level rules; thin outlines (feather/boot edges) survive.
function scrubBottom(d, cw, ch, ringRings) {
  const bandY = Math.floor(0.88 * ch);
  const alpha = (x, y) => (x < 0 || y < 0 || x >= cw || y >= ch) ? 0 : d[(y * cw + x) * 4 + 3];
  const ringWarm = (i) => {
    if (goldWarm(d, i)) return true;
    // the ring's dark outlines: warm browns with B <= 60
    return d[i] >= 60 && d[i] > d[i + 1] && d[i + 1] > d[i + 2] && d[i + 2] <= 60 &&
      (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) < 85;
  };
  // 1) ring-arc dashes: gold pixels at the bottom whose column has NO real
  // opaque non-gold art within 4px above (hem trim and boot gold have their
  // body above; ring dashes have only air, other dashes, or hole-fill above).
  // near-bg pixels are hole-fill/background and do NOT count as support.
  if (ringRings) {
    const realArt = (x, y) => {
      const j = (y * cw + x) * 4;
      if (d[j + 3] === 0 || ringWarm(j)) return false;
      const dr = d[j] - 21, dg = d[j + 1] - 12, db = d[j + 2] - 30;
      return Math.sqrt(dr * dr + dg * dg + db * db) >= 30;   // hole-fill is not support
    };
    for (let y = Math.floor(0.92 * ch); y < ch; y++) for (let x = 0; x < cw; x++) {
      const i = (y * cw + x) * 4;
      if (d[i + 3] === 0 || !ringWarm(i)) continue;
      let supported = false;
      for (let yy = y - 1; yy >= 0; yy--) {
        const j = (yy * cw + x) * 4;
        if (d[j + 3] === 0) break;          // reached air above
        const dr2 = d[j] - 21, dg2 = d[j + 1] - 12, db2 = d[j + 2] - 30;
        if (Math.sqrt(dr2 * dr2 + dg2 * dg2 + db2 * db2) < 30) break;  // hole-fill = air
        if (realArt(x, yy)) { supported = true; break; }
      }
      if (!supported) d[i + 3] = 0;
    }
  }
  // 1b) surviving ring dashes are short warm segments; the hem trim is a long
  // warm run following the hem — erase warm comps in the band with w<=90
  if (ringRings) {
    const warmNow = (x, y) => {
      const i = (y * cw + x) * 4;
      return d[i + 3] !== 0 && ringWarm(i);
    };
    const seen = new Uint8Array(cw * ch);
    for (let y = Math.floor(0.90 * ch); y < ch; y++) for (let x = 0; x < cw; x++) {
      if (!warmNow(x, y) || seen[y * cw + x]) continue;
      const stack = [y * cw + x];
      seen[y * cw + x] = 1;
      const pts = [];
      let bx0 = x, bx1 = x, by0 = y, by1 = y;
      while (stack.length) {
        const q = stack.pop();
        pts.push(q);
        const qx = q % cw, qy = (q / cw) | 0;
        if (qx < bx0) bx0 = qx; if (qx > bx1) bx1 = qx;
        if (qy < by0) by0 = qy; if (qy > by1) by1 = qy;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = qx + dx, ny = qy + dy;
          if (nx < 0 || ny < Math.floor(0.90 * ch) || nx >= cw || ny >= ch) continue;
          const np = ny * cw + nx;
          if (seen[np] || !warmNow(nx, ny)) continue;
          seen[np] = 1;
          stack.push(np);
        }
      }
      const w = bx1 - bx0 + 1, h = by1 - by0 + 1;
      if (w <= 90 && h <= 45 && pts.length <= 3500) {
        for (const q of pts) d[q * 4 + 3] = 0;
      }
    }
  }
  // 2) thick dark blob = ground disc: erase dark pixels, restore only those
  // touching bright art (feather/boot outlines), never the free-standing rim
  const keep = (x, y) => {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
      const j = (ny * cw + nx) * 4;
      if (d[j + 3] !== 0 && (0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2]) >= 70) return true;
    }
    return false;
  };
  for (let y = bandY; y < ch; y++) for (let x = 0; x < cw; x++) {
    const i = (y * cw + x) * 4;
    if (d[i + 3] === 0) continue;
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    if (lum < 42 && !keep(x, y)) d[i + 3] = 0;
  }
}

function finalize(cv, d, cw, ch) {
  let bx0 = cw, by0 = ch, bx1 = 0, by1 = 0;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    if (d[(y * cw + x) * 4 + 3] > 8) {
      if (x < bx0) bx0 = x; if (x > bx1) bx1 = x;
      if (y < by0) by0 = y; if (y > by1) by1 = y;
    }
  }
  const tw = bx1 - bx0 + 1, th = by1 - by0 + 1;
  const out = napi.createCanvas(tw, th);
  out.getContext('2d').drawImage(cv, bx0, by0, tw, th, 0, 0, tw, th);
  out._trim = [bx0, by0];
  return out;
}

// erase frame / title / arrow / nameplate decorations by component identity
// (priest-line mockup only); operates on the full-source colour-distance mask
function scrubDecor(img, dist) {
  const W = img.width, H = img.height;
  const cv = napi.createCanvas(W, H);
  const g = cv.getContext('2d');
  g.drawImage(img, 0, 0);
  const id = g.getImageData(0, 0, W, H);
  const d = id.data;
  const bg = [21, 12, 30];
  const mask = { data: new Uint8ClampedArray(W * H * 4) };
  for (let p = 0; p < W * H; p++) {
    const i = p * 4;
    const dr = d[i] - bg[0], dg = d[i + 1] - bg[1], db = d[i + 2] - bg[2];
    mask.data[i + 3] = Math.sqrt(dr * dr + dg * dg + db * db) >= dist ? 255 : 0;
    mask.data[i] = d[i]; mask.data[i + 1] = d[i + 1]; mask.data[i + 2] = d[i + 2];
  }
  let n = 0;
  for (const c of comps(mask.data, W, H)) {
    const [x0, y0, x1, y1] = c.bbox;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const decor =
      y1 <= 130 ||                                        // title + top frame line
      y0 >= 780 ||                                        // nameplates / bottom
      x1 <= 65 || x0 >= 1485 ||                           // side frames
      (x1 <= 210 && y1 <= 210) ||                         // top-left corner
      (x0 >= 1300 && y1 <= 192) ||                        // top-right corner
      (cx >= 435 && cx <= 520 && cy >= 410 && cy <= 505) ||   // arrow 1
      (cx >= 920 && cx <= 1005 && cy >= 410 && cy <= 505);    // arrow 2
    if (decor) { for (const p of c.pts) d[p * 4 + 3] = 0; n++; }
  }
  // the arrows' GLOW bridges them to nearby figures (comp identity fails) —
  // the arrow rects sit in the gaps between figures, so clear them wholesale
  for (const [rx0, ry0, rx1, ry1] of [[448, 415, 518, 505], [935, 415, 1000, 505]]) {
    for (let y = ry0; y <= ry1; y++) for (let x = rx0; x <= rx1; x++) {
      d[(y * W + x) * 4 + 3] = 0;
    }
    n++;
  }
  // the frame's right vertical line lands inside the inquisitor's box; erase
  // warm-gold pixels at the far right edge (his cape tip there is red/white)
  for (let y = 0; y < H; y++) for (let x = 1522; x < W; x++) {
    const i = (y * W + x) * 4;
    if (goldWarm(d, i)) d[i + 3] = 0;
  }
  g.putImageData(id, 0, 0);
  console.log('scrubbed', n, 'decor comps');
  return cv;
}

function extractFrom(img, box, dist, ringRings) {
  const cw = box[2] - box[0], ch = box[3] - box[1];
  const cv = napi.createCanvas(cw, ch);
  const g = cv.getContext('2d');
  g.drawImage(img, box[0], box[1], cw, ch, 0, 0, cw, ch);
  const id = g.getImageData(0, 0, cw, ch);
  const d = id.data;
  const bg = [21, 12, 30];
  const bgLum = 0.299 * bg[0] + 0.587 * bg[1] + 0.114 * bg[2];
  for (let p = 0; p < cw * ch; p++) {
    const i = p * 4;
    const dr = d[i] - bg[0], dg = d[i + 1] - bg[1], db = d[i + 2] - bg[2];
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    // distance from bg keeps the wisps; the darkness cut drops foot shadows
    // (they are DARKER than the flat bg, unlike any figure pixel)
    const ok = Math.sqrt(dr * dr + dg * dg + db * db) >= dist && lum >= bgLum - 4 && d[i + 3] > 190;
    d[i + 3] = ok ? 255 : 0;
  }
  morphFill(d, cw, ch);
  keepFigure(comps(d, cw, ch), d, cw, ch, ringRings);
  scrubBottom(d, cw, ch, ringRings);
  g.putImageData(id, 0, 0);
  return finalize(cv, d, cw, ch);
}

(async () => {
  const offsets = {};
  const DIST = 18;
  // thief-line: top-row male figures
  const thief = await napi.loadImage(fs.readFileSync('/tmp/arena-coding-uploads/02EC3227-4E5D-492F-B0F7-6EC3184045C8.png'));
  const tboxes = {
    thief: [55, 10, 435, 470],
    assassin: [455, 5, 890, 470],
    phantom: [975, 15, 1420, 485],
  };
  for (const [id, box] of Object.entries(tboxes)) {
    const cv = extractFrom(thief, box, DIST, false);
    fs.writeFileSync(`${OUT}/hero3_${id}.png`, cv.toBuffer('image/png'));
    offsets[id] = { box, trim: cv._trim, w: cv.width, h: cv.height };
    console.log('thief-line', id, cv.width + 'x' + cv.height, 'trim', cv._trim);
  }
  // priest-line (decorations scrubbed)
  const praw = await napi.loadImage(fs.readFileSync('/tmp/arena-coding-uploads/D45806F7-045C-47B8-9F15-D76295815D96.png'));
  const pimg = scrubDecor(praw, DIST);
  const pboxes = {
    priest: [70, 186, 455, 725],
    bishop: [508, 142, 985, 725],
    inquisitor: [992, 108, 1534, 730],
  };
  for (const [id, box] of Object.entries(pboxes)) {
    // priest-line mockup has a soft glow halo (dist 25-35) around each figure;
    // 45 keeps every real dark detail (measured dist >= 55) while the glow goes
    const cv = extractFrom(pimg, box, 45, true);
    fs.writeFileSync(`${OUT}/hero3_${id}.png`, cv.toBuffer('image/png'));
    offsets[id] = { box, trim: cv._trim, w: cv.width, h: cv.height };
    console.log('priest-line', id, cv.width + 'x' + cv.height, 'trim', cv._trim);
  }
  fs.writeFileSync(`${OUT}/offsets.json`, JSON.stringify(offsets, null, 1));
})();
