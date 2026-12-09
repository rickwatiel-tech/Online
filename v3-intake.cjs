// v3 intake: character sheets (painted hero art) + chibi mockup (in-game sprites + icons)
// Sources: assets/v3/sheet_*.png (2 rows x 3 cols figures), assets/v3/mockup_chibi.png (6 cards x 3 chibis)
// Output: /tmp/v3_cut/{forms,hero3,icons3,pets3}/ + review montages
const napi = require('@napi-rs/canvas');
const fs = require('fs');
const { make, ctxOf, savePng, trim, removeBg, islands, montage } = require('./process-assets.cjs');

const OUT = '/tmp/v3_cut';
for (const d of ['forms', 'hero3', 'icons3', 'pets3']) fs.mkdirSync(OUT + '/' + d, { recursive: true });

function cutCell(img, box, tol) {
  const w = box[2] - box[0] + 1, h = box[3] - box[1] + 1;
  const cv = make(w, h);
  ctxOf(cv).drawImage(img, -box[0], -box[1]);
  removeBg(cv, tol);
  islands(cv, 0.0015);
  return trim(cv);
}

function cluster(comps, gap) {
  const parent = comps.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < comps.length; i++)
    for (let j = i + 1; j < comps.length; j++) {
      const a = comps[i], b = comps[j];
      const gx = Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1);
      const gy = Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1);
      if (gx < gap && gy < gap) parent[find(i)] = find(j);
    }
  const groups = new Map();
  comps.forEach((c, i) => {
    const r = find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(c);
  });
  return [...groups.values()].map((gs) => ({
    x0: Math.min(...gs.map((s) => s.x0)), x1: Math.max(...gs.map((s) => s.x1)),
    y0: Math.min(...gs.map((s) => s.y0)), y1: Math.max(...gs.map((s) => s.y1)),
    n: gs.reduce((a, s) => a + s.n, 0),
  }));
}

function compsOf(cv, minN) {
  const w = cv.width, h = cv.height;
  const d = ctxOf(cv).getImageData(0, 0, w, h).data;
  const label = new Int32Array(w * h).fill(-1);
  const comps = [];
  for (let i = 0; i < w * h; i++) {
    if (d[i * 4 + 3] <= 8 || label[i] >= 0) continue;
    const comp = { n: 0, x0: w, x1: 0, y0: h, y1: 0, pts: [] };
    const stack = [i];
    label[i] = 1;
    while (stack.length) {
      const cur = stack.pop();
      comp.pts.push(cur);
      comp.n++;
      const cx = cur % w, cy = (cur / w) | 0;
      if (cx < comp.x0) comp.x0 = cx; if (cx > comp.x1) comp.x1 = cx;
      if (cy < comp.y0) comp.y0 = cy; if (cy > comp.y1) comp.y1 = cy;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
        const ns = ny * w + nx;
        if (d[ns * 4 + 3] > 8 && label[ns] < 0) { label[ns] = 1; stack.push(ns); }
      }
    }
    comps.push(comp);
  }
  return comps.filter((c) => c.n >= (minN || 30));
}

function crop(cv, box) {
  const w = box.x1 - box.x0 + 1, h = box.y1 - box.y0 + 1;
  const out = make(w, h);
  ctxOf(out).drawImage(cv, -box.x0, -box.y0);
  return out;
}

// gradient/texture-safe cutout: heavy smooth, floodfill bg with tight tol (edge ramps block), apply mask to original
function cutout(region) {
  const w = region.width, h = region.height;
  const g2 = ctxOf(region);
  const orig = g2.getImageData(0, 0, w, h);
  const od = orig.data;
  const sm = make(w, h);
  const gsm = ctxOf(sm);
  const id = gsm.createImageData(w, h);
  const sd = id.data;
  // two passes of 3x3 median ~= 5x5 median: kills card texture, keeps sprite edges
  let buf = new Uint8ClampedArray(od);
  for (let pass = 0; pass < 2; pass++) {
    const next = new Uint8ClampedArray(buf.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      for (let base = 0; base < 3; base++) {
        const vals = [];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = Math.min(w - 1, Math.max(0, x + dx)), yy = Math.min(h - 1, Math.max(0, y + dy));
          vals.push(buf[(yy * w + xx) * 4 + base]);
        }
        vals.sort((a, b) => a - b);
        next[(y * w + x) * 4 + base] = vals[4];
      }
      next[(y * w + x) * 4 + 3] = buf[(y * w + x) * 4 + 3];
    }
    buf = next;
  }
  sd.set(buf);
  gsm.putImageData(id, 0, 0);
  removeBg(sm, 16);
  const md = gsm.getImageData(0, 0, w, h).data;
  for (let i = 0; i < w * h; i++) if (md[i * 4 + 3] <= 8) orig.data[i * 4 + 3] = 0;
  g2.putImageData(orig, 0, 0);
  return region;
}

(async () => {
  const review = [];

  // ---- 1. painted hero art from sheets: 3 cols x 2 rows of 512x512 cells, inset 18px against neighbor bleed
  const sheets = [
    ['sheet_squire', 0, ['squire', 'paladin', 'berserker']],
    ['sheet_mage', 0, ['mage', 'pyromancer', 'stormcaller']],
    ['sheet_thief', 0, ['thief', 'assassin', 'phantom']],
    ['sheet_archer', 1, ['archer', 'ranger', 'sharpshooter']],
    ['sheet_priest', 1, ['priest', 'bishop', 'inquisitor']],
    ['sheet_summoner', 0, ['summoner', 'beastcaller', 'spirittamer']],
  ];
  for (const [file, row, ids] of sheets) {
    const img = await napi.loadImage('assets/v3/' + file + '.png');
    for (let c = 0; c < 3; c++) {
      const box = [c * 512 + 18, row * 512 + 18, c * 512 + 511 - 18, row * 512 + 511 - 18];
      const cv = cutCell(img, box, 22);
      savePng(cv, OUT + '/hero3/hero3_' + ids[c] + '.png');
      review.push({ name: 'h:' + ids[c] + ' ' + cv.width + 'x' + cv.height, cv });
    }
  }

  // ---- 2. chibi sprites + class icons from mockup_chibi (textured opaque cards on semi-transparent sheet)
  {
    const img = await napi.loadImage('assets/v3/mockup_chibi.png');
    const W = img.width, H = img.height;
    const cv0 = make(W, H);
    ctxOf(cv0).drawImage(img, 0, 0);
    const g = ctxOf(cv0);
    const d0 = g.getImageData(0, 0, W, H).data;
    const colOp = [];
    for (let x = 0; x < W; x++) {
      let n = 0;
      for (let y = 0; y < H; y += 4) if (d0[(y * W + x) * 4 + 3] > 120) n++;
      colOp.push(n > 8);
    }
    const runsX = [];
    {
      let s = -1;
      for (let i = 0; i < W; i++) {
        if (colOp[i] && s < 0) s = i;
        else if (!colOp[i] && s >= 0) { if (i - s > 60) runsX.push([s, i - 1]); s = -1; }
      }
      if (s >= 0) runsX.push([s, W - 1]);
    }
    let bestY = -1, bestN = 1e9;
    const yTop = 31, yBot = 976; // tight card-row bounds from the opaque run
    for (let y = Math.floor(yTop + (yBot - yTop) * 0.35); y < Math.floor(yTop + (yBot - yTop) * 0.65); y++) {
      let n = 0;
      for (let x = 0; x < W; x += 2) if (d0[(y * W + x) * 4 + 3] > 120) n++;
      if (n < bestN) { bestN = n; bestY = y; }
    }
    const cardX = runsX;
    const cardY = [[yTop, bestY - 1], [bestY + 1, yBot]];
    console.log('cards x:', JSON.stringify(cardX), 'y:', JSON.stringify(cardY), 'split at', bestY);

    const clsIds = ['squire', 'mage', 'thief', 'archer', 'priest', 'summoner'];
    const chipIds = [
      ['squire', 'paladin', 'berserker'],
      ['mage', 'pyromancer', 'stormcaller'],
      ['thief', 'assassin', 'phantom'],
      ['archer', 'ranger', 'sharpshooter'],
      ['priest', 'bishop', 'inquisitor'],
      ['summoner', 'beastcaller', 'spirittamer'],
    ];
    for (let ci = 0; ci < 6; ci++) {
      const cx = cardX[ci % 3], cy = cardY[Math.floor(ci / 3)];
      const box = { x0: cx[0], y0: cy[0], x1: cx[1], y1: cy[1] };
      const card = trim(cutout(crop(cv0, box)));
      islands(card, 0.0004);
      const w = card.width, h = card.height;

      // header: icon = leftmost glyph of the title cluster (letters follow it in x)
      const head = cutout(crop(card, { x0: 0, y0: Math.floor(h * 0.08), x1: w - 1, y1: Math.floor(h * 0.4) }));
      const headGroups = cluster(compsOf(head, 250), 18).sort((a, b) => a.x0 - b.x0);
      if (headGroups[0]) {
        const glyphs = compsOf(crop(head, headGroups[0]), 60).sort((a, b) => a.x0 - b.x0);
        // icon = leading glyph strokes until the first x-gap > 14 (then the title letters begin)
        const iconGlyphs = [];
        for (const gl of glyphs) {
          if (iconGlyphs.length && gl.x0 - iconGlyphs[iconGlyphs.length - 1].x1 > 14) break;
          iconGlyphs.push(gl);
        }
        if (iconGlyphs.length) {
          const bb = {
            x0: Math.min(...iconGlyphs.map((s) => s.x0)), x1: Math.max(...iconGlyphs.map((s) => s.x1)),
            y0: Math.min(...iconGlyphs.map((s) => s.y0)), y1: Math.max(...iconGlyphs.map((s) => s.y1)),
          };
          if (bb.x1 - bb.x0 > 18 && bb.x1 - bb.x0 < 95 && bb.y1 - bb.y0 < 95) {
            const icon = trim(crop(head, bb));
            savePng(icon, OUT + '/icons3/clsicon_' + clsIds[ci] + '.png');
            review.push({ name: 'i:' + clsIds[ci] + ' ' + icon.width + 'x' + icon.height, cv: icon });
          }
        }
      }

      // chibi band: title-free strip, cut into 3 x-thirds with overlap; largest comp per third = chibi
      const band = cutout(crop(card, { x0: 0, y0: Math.floor(h * 0.4), x1: w - 1, y1: Math.floor(h * 0.8) }));
      // drop thin horizontal deco lines
      for (const c of compsOf(band, 40)) {
        if (c.y1 - c.y0 < 16 && c.x1 - c.x0 > 40) {
          const d = ctxOf(band).getImageData(0, 0, band.width, band.height);
          for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) d.data[(y * band.width + x) * 4 + 3] = 0;
          ctxOf(band).putImageData(d, 0, 0);
        }
      }
      for (let t = 0; t < 3; t++) {
        const x0 = Math.max(0, Math.floor((w * t) / 3) - (t > 0 ? 20 : 0));
        const x1 = Math.min(w - 1, Math.floor((w * (t + 1)) / 3) + (t < 2 ? 20 : 0));
        const sub = cutout(crop(band, { x0, y0: 0, x1, y1: band.height - 1 }));
        const groups = cluster(compsOf(sub, 400), 26).filter((c) => c.y1 - c.y0 > 55);
        groups.sort((a, b) => b.n - a.n);
        if (!groups[0]) continue;
        const b = groups[0];
        const out = trim(crop(sub, {
          x0: Math.max(0, b.x0 - 6), y0: Math.max(0, b.y0 - 6),
          x1: Math.min(sub.width - 1, b.x1 + 6), y1: Math.min(sub.height - 1, b.y1 + 6),
        }));
        if (out.width > 20 && out.height > 20) {
          savePng(out, OUT + '/forms/form_' + chipIds[ci][t] + '.png');
          review.push({ name: 'c:' + chipIds[ci][t] + ' ' + out.width + 'x' + out.height, cv: out });
        }
        console.log(clsIds[ci], 't' + t, 'groups:', groups.slice(0, 2).map((c) => `n${c.n}`).join(' '), '->', out.width + 'x' + out.height);
      }
    }
  }

  // ---- montages (skip empty)
  const groups = [
    ['h:', 6, '/tmp/v3_review_hero.png'],
    ['c:', 6, '/tmp/v3_review_chips.png'],
  ];
  for (const [pre, cols, path] of groups) {
    const items = review.filter((r) => r.name.startsWith(pre) && r.cv.width > 1 && r.cv.height > 1);
    if (items.length) montage(items, cols, path, '');
  }
  const rest = review.filter((r) => !r.name.startsWith('h:') && !r.name.startsWith('c:') && r.cv.width > 1 && r.cv.height > 1);
  if (rest.length) montage(rest, 5, '/tmp/v3_review_rest.png', '');
  console.log('DONE', review.length, 'sprites');
})();
