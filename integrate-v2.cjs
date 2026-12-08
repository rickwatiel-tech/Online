// Integrate v2 pack: form heroes, pets, gear icons + rarity frames.
// Run: NODE_PATH=/tmp/canvas-test/node_modules node integrate-v2.cjs
const napi = require('@napi-rs/canvas');
const fs = require('fs');
const path = require('path');
const { removeBg, islands, trim, cutSprite, montage, make, ctxOf, savePng } = require('./process-assets.cjs');

const V2 = path.join(__dirname, 'assets', 'v2');
const CELLS = '/tmp/v2';
const OUT = path.join(__dirname, 'public', 'assets');

async function main() {
  for (const d of ['forms', 'pets', 'gear']) {
    fs.mkdirSync(path.join(OUT, d), { recursive: true });
  }
  // ---------- 1. form heroes (cells already cut & transparent)
  const forms = {
    form_squire: 'squire_16', // brown squire Lv.1
    form_berserker: 'squire_14', // blue knight Lv.30
    form_paladin: 'squire_15', // gold paladin Lv.60
    form_mage: 'mage_02', // blue mage
    form_thief: 'thief_00',
    form_assassin: 'thief_08',
    form_phantom: 'thief_17',
    form_priest: 'priest_large_01', // acolyte
    form_bishop: 'priest_large_07', // angel bishop
    form_inquisitor: 'priest_large_13', // red inquisitor
    form_summoner: 'summoner_10',
    form_beastcaller: 'summoner_44',
    form_spirittamer: 'summoner_71',
  };
  for (const [name, cell] of Object.entries(forms)) {
    fs.copyFileSync(path.join(CELLS, cell + '.png'), path.join(OUT, 'forms', name + '.png'));
    console.log(name, '<-', cell);
  }

  // pickComponent: crop box -> keep only the largest connected figure
  function pickComponent(img, box, tol) {
    const w = box[2] - box[0] + 1, h = box[3] - box[1] + 1;
    const cv = make(w, h);
    ctxOf(cv).drawImage(img, -box[0], -box[1]);
    removeBg(cv, tol);
    const d = ctxOf(cv).getImageData(0, 0, w, h).data;
    const label = new Int32Array(w * h).fill(-1);
    let best = null;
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
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
          const ns = ny * w + nx;
          if (d[ns * 4 + 3] > 8 && label[ns] < 0) { label[ns] = 1; stack.push(ns); }
        }
      }
      if (!best || comp.n > best.n) best = comp;
    }
    if (!best) return trim(cv);
    const sub = make(best.x1 - best.x0 + 1, best.y1 - best.y0 + 1);
    ctxOf(sub).drawImage(cv, -best.x0, -best.y0);
    return sub;
  }

  // wizard + archmage: portrait out of merged groups
  const mageSheet = await napi.loadImage(path.join(V2, 'mage.png'));
  for (const [name, box] of [
    ['form_stormcaller', [520, 0, 748, 330]], // purple wizard
    ['form_pyromancer', [1026, 0, 1200, 330]], // red archmage
  ]) {
    const cv = pickComponent(mageSheet, box, 26);
    savePng(cv, path.join(OUT, 'forms', name + '.png'));
    console.log(name, cv.width + 'x' + cv.height);
  }

  // clean stray fragments on mage + summoner bases
  {
    // cells are already transparent & trimmed: plain copies
    fs.copyFileSync(path.join(CELLS, 'mage_02.png'), path.join(OUT, 'forms', 'form_mage.png'));
    fs.copyFileSync(path.join(CELLS, 'summoner_10.png'), path.join(OUT, 'forms', 'form_summoner.png'));
    console.log('form_mage/summoner copied');
  }

  // archer forms: high-res starter archer for all tiers (strip poses too small)
  for (const name of ['form_archer', 'form_ranger', 'form_sharpshooter']) {
    fs.copyFileSync(path.join(OUT, 'sprites', 'hero_archer.png'), path.join(OUT, 'forms', name + '.png'));
    console.log(name, '<- starter archer');
  }

  // ---------- 2. pets
  for (const [name, cell] of [
    ['pet_wolf', 'summoner_08'],
    ['pet_fox', 'summoner_07'],
    ['pet_golem', 'summoner_19'],
  ]) {
    fs.copyFileSync(path.join(CELLS, cell + '.png'), path.join(OUT, 'pets', name + '.png'));
    console.log(name, '<-', cell);
  }
  // griffin: largest component in top part of its merged cell
  const grif = await napi.loadImage(path.join(CELLS, 'summoner_11.png'));
  const gcv = make(grif.width, Math.round(grif.height * 0.62));
  ctxOf(gcv).drawImage(grif, 0, 0);
  removeBg(gcv, 26);
  islands(gcv, 0.05);
  savePng(trim(gcv), path.join(OUT, 'pets', 'pet_griffin.png'));
  console.log('pet_griffin done');

  // ---------- 3. gear icons (bg removed so rarity frames show behind)
  const gear = fs.readdirSync(V2).filter(
    (f) => /^(sword|axe|daggers|bow|spear|staff|holy_staff|tome|helmet|armor|gloves|boots|cloak|shield|ring|unique_)(-2|-3|-4)?\.png$/.test(f) ||
      /^unique_.*\.png$/.test(f),
  );
  const iconCells = [];
  for (const f of gear) {
    const img = await napi.loadImage(path.join(V2, f));
    const cv = make(img.width, img.height);
    ctxOf(cv).drawImage(img, 0, 0);
    removeBg(cv, 24);
    islands(cv, 0.005);
    const t = trim(cv);
    savePng(t, path.join(OUT, 'gear', f));
    iconCells.push({ name: f.replace('.png', ''), cv: t });
  }
  console.log('gear icons:', iconCells.length);
  montage(iconCells, 10, '/tmp/mont_gear.png', '');

  // ---------- 4. rarity frames (as-is)
  for (const f of ['common.png', 'rare.png', 'epic.png', 'legendary.png']) {
    fs.copyFileSync(path.join(V2, f), path.join(OUT, 'gear', 'frame_' + f));
    console.log('frame_' + f);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
