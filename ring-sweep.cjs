#!/usr/bin/env node
// strip leftover ring-arc fragments from hero3 arts (the card draws its own ring).
// hero3_summoner: old ring remnant at the bottom-right (staff ornament ends x<=150).
const napi = require('@napi-rs/canvas');
const fs = require('fs');

(async () => {
  const path = 'public/assets/hero3/hero3_summoner.png';
  const img = await napi.loadImage(fs.readFileSync(path));
  const w = img.width, h = img.height;
  const cv = napi.createCanvas(w, h);
  const g = cv.getContext('2d');
  g.drawImage(img, 0, 0);
  const id = g.getImageData(0, 0, w, h);
  const d = id.data;
  let n = 0;
  for (let y = Math.floor(0.80 * h); y < h; y++) {
    for (let x = Math.floor(0.57 * w); x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] > 8) { d[i + 3] = 0; n++; }
    }
  }
  g.putImageData(id, 0, 0);
  // re-trim transparent margins
  let bx0 = w, by0 = h, bx1 = 0, by1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (d[(y * w + x) * 4 + 3] > 8) {
      if (x < bx0) bx0 = x; if (x > bx1) bx1 = x;
      if (y < by0) by0 = y; if (y > by1) by1 = y;
    }
  }
  const out = napi.createCanvas(bx1 - bx0 + 1, by1 - by0 + 1);
  out.getContext('2d').drawImage(cv, bx0, by0, bx1 - bx0 + 1, by1 - by0 + 1, 0, 0, bx1 - bx0 + 1, by1 - by0 + 1);
  fs.writeFileSync(path, out.toBuffer('image/png'));
  console.log('summoner: erased', n, 'px →', out.width + 'x' + out.height);
})();
