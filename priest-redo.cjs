// Re-cut the Priest line (priest/bishop/inquisitor) from the user's new design mockup.
// Source: the uploaded reference (pixel-art chibis, white->blue->red tier progression).
const napi = require('@napi-rs/canvas');
const fs = require('fs');
const { make, ctxOf, savePng, trim } = require('./process-assets.cjs');

const SRC = '/tmp/arena-coding-uploads/63B24EC2-9FC9-46E0-BA41-61EB376C33C1.png';
const OUT = '/tmp/priest_redo';

function morphFill(cv) {
  const w = cv.width, h = cv.height;
  const g = ctxOf(cv);
  const id = g.getImageData(0, 0, w, h);
  const d = id.data;
  let m = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) m[i] = d[i * 4 + 3] > 8 ? 1 : 0;
  for (let r = 0; r < 2; r++) {
    const next = Uint8Array.from(m);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!m[i]) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && nx < w && ny >= 0 && ny < h && m[ny * w + nx]) { next[i] = 1; break; }
        }
      }
    }
    m = next;
  }
  const reach = new Uint8Array(w * h);
  const stack = [];
  for (let x = 0; x < w; x++) { stack.push(x, 0); stack.push(x, h - 1); }
  for (let y = 0; y < h; y++) { stack.push(0, y); stack.push(w - 1, y); }
  while (stack.length) {
    const y = stack.pop(), x = stack.pop(), i = y * w + x;
    if (reach[i] || m[i]) continue;
    reach[i] = 1;
    if (x > 0) stack.push(x - 1, y);
    if (x < w - 1) stack.push(x + 1, y);
    if (y > 0) stack.push(x, y - 1);
    if (y < h - 1) stack.push(x, y + 1);
  }
  for (let i = 0; i < w * h; i++) {
    const lum = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
    if (m[i]) d[i * 4 + 3] = d[i * 4 + 3] > 8 ? d[i * 4 + 3] : 255;
    else if (reach[i]) d[i * 4 + 3] = 0;
    else d[i * 4 + 3] = lum >= 55 ? 255 : 0; // fill interior holes, but never dark shadow pockets
  }
  g.putImageData(id, 0, 0);
  return cv;
}

function cutout(region) {
  const w = region.width, h = region.height;
  const g2 = ctxOf(region);
  const id = g2.getImageData(0, 0, w, h);
  const d = id.data;
  for (let i = 0; i < w * h; i++) {
    const lum = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
    const keep = lum > 72 && d[i * 4 + 3] > 190;
    d[i * 4 + 3] = keep ? 255 : 0;
  }
  g2.putImageData(id, 0, 0);
  morphFill(region);
  return region;
}

function recenter(cv) {
  const w = cv.width, h = cv.height;
  const g = ctxOf(cv);
  const d = g.getImageData(0, 0, w, h).data;
  let y0 = h, y1 = 0, x0 = w, x1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (d[(y * w + x) * 4 + 3] > 8) {
      if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
    }
  }
  const headRows = y0 + Math.floor((y1 - y0) * 0.28);
  let sx = 0, sn = 0;
  for (let y = y0; y <= headRows; y++) for (let x = 0; x < w; x++) {
    if (d[(y * w + x) * 4 + 3] > 8) { sx += x; sn++; }
  }
  if (!sn) return cv;
  const headCx = sx / sn;
  const curCx = (x0 + x1) / 2;
  const shift = Math.round(headCx - curCx);
  if (Math.abs(shift) < 2) return cv;
  const pad = Math.abs(shift) + 4;
  const out = make(w + pad * 2, y1 - y0 + 1);
  ctxOf(out).drawImage(cv, pad + shift, -y0);
  return out;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const img = await napi.loadImage(SRC);
  const full = make(img.width, img.height);
  ctxOf(full).drawImage(img, 0, 0);
  // true-extent boxes around each chibi (content measured from the mockup comps)
  const boxes = {
    priest: [112, 195, 425, 780],
    bishop: [560, 186, 905, 775],
    inquisitor: [1038, 172, 1435, 768],
  };
  for (const [id, b] of Object.entries(boxes)) {
    const region = make(b[2] - b[0] + 1, b[3] - b[1] + 1);
    ctxOf(region).drawImage(full, -b[0], -b[1]);
    cutout(region);
    // drop tiny specks (n < 400) far from the main comp
    const w = region.width, h = region.height;
    const g = ctxOf(region);
    const pd = g.getImageData(0, 0, w, h);
    const d = pd.data;
    const alpha = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) alpha[i] = d[i * 4 + 3] > 8 ? 1 : 0;
    const lab = new Int32Array(w * h).fill(-1);
    const comps = [];
    const qx = new Int32Array(w * h), qy = new Int32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!alpha[i] || lab[i] >= 0) continue;
      const idc = comps.length;
      let head = 0, tail = 0;
      const pts = [];
      let x0 = x, x1 = x, y0 = y, y1 = y;
      qx[tail] = x; qy[tail] = y; tail++; lab[i] = idc;
      while (head < tail) {
        const cx = qx[head], cy = qy[head]; head++;
        pts.push(cy * w + cx);
        if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const ni = ny * w + nx;
          if (!alpha[ni] || lab[ni] >= 0) continue;
          lab[ni] = idc; qx[tail] = nx; qy[tail] = ny; tail++;
        }
      }
      comps.push({ pts, x0, x1, y0, y1, n: pts.length });
    }
    const main = comps.reduce((a, b2) => (b2.n > a.n ? b2 : a), comps[0]);
    // keep-by-touch: keep body-adjacent bits (within 4px of main), drop chevron
    // arrows, nameplate borders and specks
    const near = new Uint8Array(w * h);
    for (const p of main.pts) {
      const px = p % w, py = (p / w) | 0;
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const nx = px + dx, ny = py + dy;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h) near[ny * w + nx] = 1;
      }
    }
    for (const c of comps) {
      if (c === main) continue;
      const touches = c.pts.some(p => near[p]);
      if (!(touches && c.n >= 300)) for (const p of c.pts) d[p * 4 + 3] = 0;
    }
    g.putImageData(pd, 0, 0);
    const cleaned = trim(region);
    const centered = recenter(cleaned);
    savePng(centered, OUT + '/form_' + id + '.png');
    savePng(cleaned, OUT + '/hero3_' + id + '.png');
    console.log(id, 'form ' + centered.width + 'x' + centered.height, 'hero3 ' + cleaned.width + 'x' + cleaned.height);
  }
  console.log('DONE');
})();
