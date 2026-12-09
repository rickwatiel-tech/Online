// Clean hero3 arts: keep only the character cluster, drop painted ring/boot/flame fragments, trim to ink.
const napi = require('@napi-rs/canvas');
const fs = require('fs');

const SRC = '/tmp/v3_cut/hero3';
const OUT = '/tmp/hero3_clean';

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const offsets = {};
  const files = fs.readdirSync(SRC).filter((f) => f.endsWith('.png'));
  for (const f of files) {
    const img = await napi.loadImage(SRC + '/' + f);
    const w = img.width, h = img.height;
    const cv = napi.createCanvas(w, h);
    const g = cv.getContext('2d');
    g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, w, h);
    const d = px.data;
    const alpha = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) alpha[i] = d[i * 4 + 3] > 8 ? 1 : 0;

    // 1. flood comps with pixel lists
    const lab = new Int32Array(w * h).fill(-1);
    const comps = [];
    const qx = new Int32Array(w * h), qy = new Int32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!alpha[i] || lab[i] >= 0) continue;
      const id = comps.length;
      let head = 0, tail = 0;
      qx[tail] = x; qy[tail] = y; tail++; lab[i] = id;
      const pts = [];
      let x0 = x, x1 = x, y0 = y, y1 = y;
      while (head < tail) {
        const cx = qx[head], cy = qy[head]; head++;
        pts.push(cy * w + cx);
        if (cx < x0) x0 = cx; if (cx > x1) x1 = cx;
        if (cy < y0) y0 = cy; if (cy > y1) y1 = cy;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const ni = ny * w + nx;
          if (!alpha[ni] || lab[ni] >= 0) continue;
          lab[ni] = id; qx[tail] = nx; qy[tail] = ny; tail++;
        }
      }
      comps.push({ pts, x0, x1, y0, y1, n: pts.length });
    }

    // 2. union comps whose bboxes are within 8px (character parts)
    const parent = comps.map((_, i) => i);
    const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    for (let a = 0; a < comps.length; a++) for (let b = a + 1; b < comps.length; b++) {
      const A = comps[a], B = comps[b];
      if (!(A.x0 > B.x1 + 8 || A.x1 < B.x0 - 8 || A.y0 > B.y1 + 8 || A.y1 < B.y0 - 8)) parent[find(a)] = find(b);
    }
    const clusters = new Map();
    for (let i = 0; i < comps.length; i++) {
      const r = find(i);
      if (!clusters.has(r)) clusters.set(r, { n: 0, x0: 1e9, x1: -1, y0: 1e9, y1: -1, members: [] });
      const cl = clusters.get(r);
      const c = comps[i];
      cl.n += c.n; cl.members.push(i);
      cl.x0 = Math.min(cl.x0, c.x0); cl.x1 = Math.max(cl.x1, c.x1);
      cl.y0 = Math.min(cl.y0, c.y0); cl.y1 = Math.max(cl.y1, c.y1);
    }
    const cls = [...clusters.values()];
    const main = cls.reduce((a, b) => (b.n > a.n ? b : a), cls[0]);
    const keep = (m) => {
      if (m === main) return true;
      const flat = m.x1 - m.x0 > 2.2 * (m.y1 - m.y0) && m.y1 - m.y0 < 50; // painted ring arcs
      if (flat) return false;
      const overlaps = !(m.x0 > main.x1 || m.x1 < main.x0 || m.y0 > main.y1 || m.y1 < main.y0);
      return overlaps && m.n >= 0.02 * main.n;
    };

    // 3. clear dropped clusters' pixels + ring-arc fragments merged into the main cluster's bottom zone
    //    confident arc drops (n >= 150) teach us the ring color; tiny comps drop ONLY if they match it
    //    (tiny dark comps at the feet are body parts — boot cuffs, robe tabs — never remove them blindly)
    let dropped = 0;
    const mainH = main.y1 - main.y0 + 1;
    const compColor = comps.map((c) => {
      let r = 0, g2 = 0, b = 0;
      for (const p of c.pts) { r += d[p * 4]; g2 += d[p * 4 + 1]; b += d[p * 4 + 2]; }
      return [r / c.n, g2 / c.n, b / c.n];
    });
    const isFlat = (c) => {
      const cw = c.x1 - c.x0 + 1, chh = c.y1 - c.y0 + 1;
      return ((cw >= 1.3 * chh && chh <= 45) || chh <= 16) && c.n <= 6000;
    };
    const isBottom = (c) => {
      const chh = c.y1 - c.y0 + 1;
      return c.y0 + chh / 2 >= main.y0 + 0.62 * mainH;
    };
    // learn the ring color from confident (n >= 150) flat drops
    let ringR = 0, ringG = 0, ringB = 0, ringN = 0;
    for (const cl of cls) {
      if (!keep(cl)) continue;
      for (const mi of cl.members) {
        const c = comps[mi];
        if (c.n >= 150 && isFlat(c) && isBottom(c)) {
          ringR += compColor[mi][0] * c.n; ringG += compColor[mi][1] * c.n; ringB += compColor[mi][2] * c.n; ringN += c.n;
        }
      }
    }
    const ringC = ringN ? [ringR / ringN, ringG / ringN, ringB / ringN] : null;
    for (const cl of cls) {
      const clKeep = keep(cl);
      for (const mi of cl.members) {
        const c = comps[mi];
        let drop = !clKeep;
        if (!drop && isBottom(c)) {
          if (c.n < 60 && c.y0 >= main.y0 + 0.9 * mainH) drop = true; // bottom-edge dust
          else if (c.n >= 150 && isFlat(c)) drop = true;
          else if (c.n < 150 && ringC && isFlat(c)) {
            const col = compColor[mi];
            const dist = Math.hypot(col[0] - ringC[0], col[1] - ringC[1], col[2] - ringC[2]);
            drop = dist < 55;
          }
        }
        if (drop) {
          dropped++;
          for (const p of c.pts) d[p * 4 + 3] = 0;
        }
      }
    }

    // 4. trim to ink
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      if (d[(yy * w + xx) * 4 + 3] > 8) {
        if (xx < x0) x0 = xx; if (xx > x1) x1 = xx;
        if (yy < y0) y0 = yy; if (yy > y1) y1 = yy;
      }
    }
    const tw = x1 - x0 + 1, th = y1 - y0 + 1;
    const out = napi.createCanvas(tw, th);
    out.getContext('2d').putImageData(px, -x0, -y0); // px holds the cleared pixels; putImageData clips to canvas
    let final = out;
    let fx0 = x0, fy0 = y0, ftw = tw, fth = th;

    // 5. surgical ring trim: painted gold platform rings that TOUCH the boots (same component) — fractional coords on the trimmed art
    const RING_TRIM = {
      'hero3_priest.png': { bodyX: [0.235, 0.760], sideFrom: 0.805, allFrom: 0.928, bottomCut: 0.9655 },
      'hero3_bishop.png': { bodyX: [0.076, 0.929], sideFrom: 0.838, allFrom: 0.900, bottomCut: 0.9424 },
    };
    const rt = RING_TRIM[f];
    if (rt) {
      const og = final.getContext('2d');
      const od = og.getImageData(0, 0, tw, th);
      const odata = od.data;
      const sideY = Math.floor(th * rt.sideFrom), allY = Math.floor(th * rt.allFrom);
      for (let y = sideY; y < th; y++) {
        for (let x = 0; x < tw; x++) {
          const i = (y * tw + x) * 4 + 3;
          if (odata[i] <= 8) continue;
          if (y >= allY || x < rt.bodyX[0] * tw || x > rt.bodyX[1] * tw) odata[i] = 0;
        }
      }
      let rx0 = 1e9, ry0 = 1e9, rx1 = -1, ry1 = -1;
      for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
        if (odata[(y * tw + x) * 4 + 3] > 8) {
          if (x < rx0) rx0 = x; if (x > rx1) rx1 = x;
          if (y < ry0) ry0 = y; if (y > ry1) ry1 = y;
        }
      }
      const out2 = napi.createCanvas(rx1 - rx0 + 1, ry1 - ry0 + 1);
      out2.getContext('2d').putImageData(od, -rx0, -ry0);
      final = out2;
      fx0 = x0 + rx0; fy0 = y0 + ry0; ftw = rx1 - rx0 + 1; fth = ry1 - ry0 + 1;
    }
    // 5b. bottom-cut pass (fractions measured on the ring-trimmed frame): removes the ring's inner arc below the soles
    if (rt && rt.bottomCut) {
      const fw = final.width, fh = final.height;
      const og2 = final.getContext('2d');
      const od2 = og2.getImageData(0, 0, fw, fh);
      const cutY = Math.floor(fh * rt.bottomCut);
      for (let y = cutY; y < fh; y++) for (let x = 0; x < fw; x++) od2.data[(y * fw + x) * 4 + 3] = 0;
      let rx0 = 1e9, ry0 = 1e9, rx1 = -1, ry1 = -1;
      for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
        if (od2.data[(y * fw + x) * 4 + 3] > 8) {
          if (x < rx0) rx0 = x; if (x > rx1) rx1 = x;
          if (y < ry0) ry0 = y; if (y > ry1) ry1 = y;
        }
      }
      const out3 = napi.createCanvas(rx1 - rx0 + 1, ry1 - ry0 + 1);
      out3.getContext('2d').putImageData(od2, -rx0, -ry0);
      final = out3;
      fx0 += rx0; fy0 += ry0; ftw = rx1 - rx0 + 1; fth = ry1 - ry0 + 1;
    }
    offsets[f] = { x0: fx0, y0: fy0, tw: ftw, th: fth };
    fs.writeFileSync(OUT + '/' + f, final.toBuffer('image/png'));
    console.log(f, w + 'x' + h, '->', ftw + 'x' + fth, 'clusters:', cls.length, 'dropped:', dropped);
  }
  fs.writeFileSync('/tmp/hero3_offsets.json', JSON.stringify(offsets));
  console.log('DONE');
})();
