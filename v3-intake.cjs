// v3 intake: character sheets (painted hero art) + chibi mockup (in-game sprites + icons)
// Sources: assets/v3/sheet_*.png (2 rows x 3 cols figures), assets/v3/mockup_chibi.png (6 cards x 3 chibis)
// Output: /tmp/v3_cut/{forms,hero3,icons3}/ + review montages
const napi = require('@napi-rs/canvas');
const fs = require('fs');
const { make, ctxOf, savePng, trim, removeBg, islands, montage } = require('./process-assets.cjs');

const OUT = '/tmp/v3_cut';
for (const d of ['forms', 'hero3', 'icons3']) fs.mkdirSync(OUT + '/' + d, { recursive: true });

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

// mask morphological ops + hole fill on a canvas (alpha channel)
function morphFill(cv) {
  const w = cv.width, h = cv.height;
  const g = ctxOf(cv);
  const id = g.getImageData(0, 0, w, h);
  const d = id.data;
  let m = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) m[i] = d[i * 4 + 3] > 8 ? 1 : 0;
  // dilate 2: restore dark outlines around bright fills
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
  // interior hole fill: transparent pixels unreachable from the border become solid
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
    if (m[i]) d[i * 4 + 3] = d[i * 4 + 3] > 8 ? d[i * 4 + 3] : 255;
    else if (reach[i]) d[i * 4 + 3] = 0;
    else d[i * 4 + 3] = 255; // interior hole -> fill
  }
  g.putImageData(id, 0, 0);
  return cv;
}

// bright-core cutout: sprites/text are bright on the dark textured card; interiors hole-filled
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

// horizontally re-center a trimmed sprite on the head/body axis (top 28% of ink rows)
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

  // ---- 2. chibi sprites + class icons from mockup_chibi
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
    const yTop = 31, yBot = 976;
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
      const card = trim(cutout(crop(cv0, { x0: cx[0], y0: cy[0], x1: cx[1], y1: cy[1] })));
      const iconSrc = crop(card, { x0: 0, y0: 0, x1: card.width - 1, y1: card.height - 1 });
      const w = card.width, h = card.height;
      // strip deco divider lines + label letters so the row profile sees only title/chibis
      for (const c of compsOf(card, 40)) {
        const cw2 = c.x1 - c.x0, ch2 = c.y1 - c.y0;
        if ((ch2 < 18 && cw2 > 36) || (cw2 < 16 && ch2 > 60) || (ch2 < 30 && c.n < 2500) || (cw2 * ch2 > 3000 && c.n < 6000 && c.n / (cw2 * ch2) < 0.22)) {
          const d = ctxOf(card).getImageData(0, 0, w, h);
          for (const pt of c.pts) d.data[pt * 4 + 3] = 0;
          ctxOf(card).putImageData(d, 0, 0);
        }
      }
      const gd = ctxOf(card).getImageData(0, 0, w, h).data;

      // row ink profile -> chibi band = the largest dense run, expanded through contiguous ink (hats, feet)
      const rowN = [];
      for (let y = 0; y < h; y++) {
        let n = 0;
        for (let x = 0; x < w; x++) if (gd[(y * w + x) * 4 + 3] > 8) n++;
        rowN.push(n);
      }
      const maxN = Math.max(...rowN);
      let by0 = 0, by1 = 0, run = 0, bestLen = 0, cur0 = 0;
      for (let y = 0; y < h; y++) {
        if (rowN[y] > maxN * 0.22) {
          if (run === 0) cur0 = y;
          run++;
          if (run > bestLen) { bestLen = run; by0 = cur0; by1 = y; }
        } else run = 0;
      }
      // expand through nearby ink rows (hat tips, feet) — only meaningful rows, small gap tolerance
      const expand = (start, dir) => {
        let y = start, gap = 0, last = start;
        while (y >= 0 && y < h && gap <= 2 && Math.abs(y - start) <= 40) {
          if (rowN[y] > maxN * 0.05) { gap = 0; last = y; } else gap++;
          y += dir;
        }
        return last;
      };
      by0 = Math.max(0, expand(by0 - 1, -1));
      by1 = Math.min(h - 1, expand(by1 + 1, 1));
      console.log(clsIds[ci], 'card', w + 'x' + h, 'chibi band y', by0 + '-' + by1);

      // column profile within band -> 2 split minima near thirds
      const colN = [];
      for (let x = 0; x < w; x++) {
        let n = 0;
        for (let y = by0; y <= by1; y++) if (gd[(y * w + x) * 4 + 3] > 8) n++;
        colN.push(n);
      }
      const splits = [];
      for (const target of [Math.floor(w / 3), Math.floor((2 * w) / 3)]) {
        let best = target, bv = 1e9;
        for (let x = Math.max(8, target - 42); x <= Math.min(w - 9, target + 42); x++) {
          if (colN[x] < bv) { bv = colN[x]; best = x; }
        }
        splits.push(best);
      }
      const bounds = [[0, splits[0]], [splits[0] + 1, splits[1]], [splits[1] + 1, w - 1]];

      // icon from the title band (top region above the chibi band)
      const head = crop(iconSrc, { x0: 0, y0: 0, x1: w - 1, y1: Math.max(1, by0 - 20) });
      const headGroups = cluster(compsOf(head, 250), 18)
        .filter((c) => c.x1 - c.x0 >= 30 && c.y1 - c.y0 >= 30 && c.n / ((c.x1 - c.x0 + 1) * (c.y1 - c.y0 + 1)) > 0.12)
        .sort((a, b) => a.x0 - b.x0);
      if (headGroups[0]) {
        const gW = headGroups[0].x1 - headGroups[0].x0;
        const glyphs = compsOf(crop(head, headGroups[0]), 60)
          .filter((gl) => gl.x1 - gl.x0 >= 8 && gl.y1 - gl.y0 >= 14 && gl.x0 > 4 && gl.x1 < gW - 4 && gl.x1 - gl.x0 < gW * 0.5) // drops frame lines, slivers, thin flourishes
          .sort((a, b) => a.x0 - b.x0);
        // icon = leading glyph chain (gap <= 13), capped at 84px total width so title letters stop the chain
        const iconGlyphs = [];
        if (glyphs.length) {
          iconGlyphs.push(glyphs[0]);
          for (let k = 1; k < glyphs.length; k++) {
            const gl = glyphs[k], last = iconGlyphs[iconGlyphs.length - 1];
            const totalW = Math.max(...iconGlyphs.map((s) => s.x1), gl.x1) - Math.min(...iconGlyphs.map((s) => s.x0), gl.x0);
            if (gl.x0 - last.x1 <= 13 && totalW <= 84) iconGlyphs.push(gl);
            else break;
          }
        }
        if (iconGlyphs.length) {
          const bb = {
            x0: Math.min(...iconGlyphs.map((s) => s.x0)), x1: Math.max(...iconGlyphs.map((s) => s.x1)),
            y0: Math.min(...iconGlyphs.map((s) => s.y0)), y1: Math.max(...iconGlyphs.map((s) => s.y1)),
          };
          if (bb.x1 - bb.x0 > 18 && bb.x1 - bb.x0 < 130 && bb.y1 - bb.y0 < 110) {
            const icon = trim(crop(head, bb));
            savePng(icon, OUT + '/icons3/clsicon_' + clsIds[ci] + '.png');
            review.push({ name: 'i:' + clsIds[ci] + ' ' + icon.width + 'x' + icon.height, cv: icon });
          }
        }
      }

      // per-slot: crop band region, drop thin deco lines + tiny letters, keep the chibi cluster, recenter
      for (let t = 0; t < 3; t++) {
        const sub = crop(card, { x0: bounds[t][0], y0: by0, x1: bounds[t][1], y1: by1 });
        // clear thin horizontal lines and small letters (labels) inside the slot
        for (const c of compsOf(sub, 40)) {
          const cw2 = c.x1 - c.x0, ch2 = c.y1 - c.y0;
          if ((ch2 < 18 && cw2 > 36) || (cw2 < 16 && ch2 > 60) || (ch2 < 30 && c.n < 2500) || (cw2 * ch2 > 3000 && c.n < 6000 && c.n / (cw2 * ch2) < 0.22)) {
            const d = ctxOf(sub).getImageData(0, 0, sub.width, sub.height);
            for (const pt of c.pts) d.data[pt * 4 + 3] = 0;
            ctxOf(sub).putImageData(d, 0, 0);
          }
        }
        const groups = cluster(compsOf(sub, 350), 10).filter((c) => c.y1 - c.y0 > 50);
        groups.sort((a, b) => b.n - a.n);
        if (!groups[0]) continue;
        const b = groups[0];
        let out = crop(sub, {
          x0: Math.max(0, b.x0 - 4), y0: Math.max(0, b.y0 - 4),
          x1: Math.min(sub.width - 1, b.x1 + 4), y1: Math.min(sub.height - 1, b.y1 + 4),
        });
        // drop detached satellites (bracket arcs, chevrons, letters) far from the main body
        const oc = compsOf(out, 60);
        if (oc.length > 1) {
          oc.sort((a, b) => b.n - a.n);
          const main = oc[0];
          const od2 = ctxOf(out).getImageData(0, 0, out.width, out.height);
          for (const c of oc.slice(1)) {
            const gx = Math.max(main.x0, c.x0) - Math.min(main.x1, c.x1);
            const gy = Math.max(main.y0, c.y0) - Math.min(main.y1, c.y1);
            if (gx > 12 || gy > 12) {
              for (const pt of c.pts) od2.data[pt * 4 + 3] = 0;
            }
          }
          ctxOf(out).putImageData(od2, 0, 0);
          out = trim(out);
        }
        out = recenter(out);
        savePng(out, OUT + '/forms/form_' + chipIds[ci][t] + '.png');
        review.push({ name: 'c:' + chipIds[ci][t] + ' ' + out.width + 'x' + out.height, cv: out });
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
