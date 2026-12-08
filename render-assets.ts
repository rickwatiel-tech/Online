import { Town } from './src/game/town';
import { getBgTile, buildProps, getProp, buildPickups, pickupSprites, getLootSprite, props } from './src/game/art';
import { buildMobs, mobs } from './src/game/mobs';
import { drawCharacter } from './src/game/chars';
import { FORMS, ENEMIES } from './src/game/data';
import { SLOT_INFO, RARITIES, generateItem } from './src/game/gear';

const napi = require('@napi-rs/canvas');
const fs = require('fs');
(globalThis as any).document = {
  createElement: (tag: string) => {
    if (tag !== 'canvas') throw new Error('unexpected tag ' + tag);
    return napi.createCanvas(2, 2) as any;
  },
};

const FONT = '15px "DejaVu Sans"';
const label = (g: any, text: string, x: number, y: number, w = 180) => {
  g.font = '13px "DejaVu Sans"';
  g.fillStyle = '#e8e4dc';
  g.textAlign = 'center';
  g.fillText(text, x, y, w);
  g.textAlign = 'left';
};

// ---------- 1. characters ----------
{
  const rows = [['idle', { moving: false, cast: 0 }], ['walk', { moving: true, cast: 0 }], ['attack', { moving: false, cast: 1 }]] as [string, any][];
  const c = napi.createCanvas(1160, 820);
  const g = c.getContext('2d');
  g.fillStyle = '#20242c'; g.fillRect(0, 0, 1160, 820);
  g.font = FONT; g.fillStyle = '#ffe27a'; g.fillText('Player classes — idle / walk / attack', 24, 32);
  const ids = Object.keys(FORMS);
  ids.forEach((id, i) => {
    const f = FORMS[id];
    rows.forEach(([rname, opts], j) => {
      const x = 110 + i * 210, y = 170 + j * 230;
      g.save();
      g.translate(x, y);
      drawCharacter(g as any, f, 1.2 + i * 0.3, { ...opts, face: 1, scale: 2.6 });
      g.restore();
      if (j === 0) label(g, f.name, x, y + 40);
      if (i === 0) { g.font = '12px "DejaVu Sans"'; g.fillStyle = '#9aa4b2'; g.fillText(rname, 16, y); }
    });
    label(g, ENEMIES[id]?.name ?? '', 110 + i * 210, 800);
  });
  fs.writeFileSync('/tmp/pdf-chars.png', c.toBuffer('image/png'));
}

// ---------- 2. enemies ----------
{
  buildMobs();
  const ids = Object.keys(mobs).filter((id) => id !== 'bat_copy');
  const cols = 7, cell = 178;
  const rows = Math.ceil(ids.length / cols);
  const c = napi.createCanvas(cols * cell, rows * cell + 60);
  const g = c.getContext('2d');
  g.fillStyle = '#20242c'; g.fillRect(0, 0, c.width, c.height);
  g.font = FONT; g.fillStyle = '#ffe27a'; g.fillText('Monsters & bosses (sprite sheet, 2-frame cycles)', 24, 32);
  ids.forEach((id, i) => {
    const m = mobs[id];
    const cx = (i % cols) * cell + cell / 2, cy = Math.floor(i / cols) * cell + 60 + cell / 2;
    const spr = m.frames[0];
    const s = Math.min(120 / m.size, 2.2);
    g.drawImage(spr, cx - (m.size * s) / 2, cy - (m.size * s) / 2, m.size * s, m.size * s);
    label(g, (ENEMIES[id]?.name ?? id), cx, cy + 72);
  });
  fs.writeFileSync('/tmp/pdf-enemies.png', c.toBuffer('image/png'));
}

// ---------- 3. props ----------
{
  buildProps();
  const ids = Object.keys(props);
  const cols = 6, cell = 200;
  const c = napi.createCanvas(cols * cell, 2 * cell + 60);
  const g = c.getContext('2d');
  g.fillStyle = '#2c4222'; g.fillRect(0, 0, c.width, c.height);
  g.font = FONT; g.fillStyle = '#ffe27a'; g.fillText('Environment props (forest variants shown)', 24, 32);
  ids.forEach((id, i) => {
    const p = getProp(id, 'forest');
    const cx = (i % cols) * cell + cell / 2, cy = Math.floor(i / cols) * cell + 60 + cell / 2;
    const s = Math.min(150 / p.w, 150 / p.h, 1.6);
    g.drawImage(p.canvas, 0, 0, p.w * 2, p.h * 2, cx - (p.w * s) / 2, cy - (p.h * s) / 2 - 10, p.w * s, p.h * s);
    label(g, id, cx, cy + 82);
  });
  fs.writeFileSync('/tmp/pdf-props.png', c.toBuffer('image/png'));
}

// ---------- 4. pickups & item icons ----------
{
  buildPickups();
  const keys = Object.keys(pickupSprites);
  const c = napi.createCanvas(1180, 320);
  const g = c.getContext('2d');
  g.fillStyle = '#20242c'; g.fillRect(0, 0, c.width, c.height);
  g.font = FONT; g.fillStyle = '#ffe27a'; g.fillText('Pickups', 24, 32);
  keys.forEach((k, i) => {
    const s = pickupSprites[k];
    const cx = 60 + i * 80, cy = 110;
    g.drawImage(s.canvas, cx - s.size / 2, cy - s.size / 2, s.size, s.size);
    label(g, k, cx, cy + 40);
  });
  g.font = FONT; g.fillStyle = '#ffe27a'; g.fillText('Item icons — slot × rarity', 24, 200);
  const slots = Object.keys(SLOT_INFO);
  slots.forEach((slot, si) => {
    for (let r = 0; r < 5; r++) {
      const it = generateItem({ time: 300, luck: 0, minRarity: r, slot: slot as any });
      const spr = getLootSprite(slot, r, RARITIES[r].color);
      const cx = 70 + si * 220 + r * 42, cy = 260;
      g.drawImage(spr.canvas, cx - spr.size / 2, cy - spr.size / 2, spr.size, spr.size);
      if (r === 0) label(g, slot, cx + 84, cy + 34);
    }
  });
  fs.writeFileSync('/tmp/pdf-pickups.png', c.toBuffer('image/png'));
}

// ---------- 5. town overview ----------
{
  const town = new Town();
  town.formId = 'mage';
  town.player.x = 750; town.player.y = 690; town.player.moving = true;
  town.cam.x = 750; town.cam.y = 560;
  const W = 1280, H = 800;
  const tc = napi.createCanvas(W, H);
  const tg = tc.getContext('2d');
  town.render(tg as any, W, H, 1, 3.1);
  fs.writeFileSync('/tmp/pdf-town.png', tc.toBuffer('image/png'));
  const tc2 = napi.createCanvas(W, H);
  const tg2 = tc2.getContext('2d');
  town.cam.y = 300;
  town.render(tg2 as any, W, H, 1, 2.0);
  fs.writeFileSync('/tmp/pdf-town2.png', tc2.toBuffer('image/png'));
}

// ---------- 6. map grounds ----------
{
  const c = napi.createCanvas(1024, 1024);
  const g = c.getContext('2d');
  const ids = ['forest', 'tundra', 'ashlands', 'crypt'];
  ids.forEach((id, i) => {
    const tile = getBgTile(id) as any;
    g.drawImage(tile, 0, 0, 512, 512, (i % 2) * 512, Math.floor(i / 2) * 512, 512, 512);
  });
  g.font = '16px "DejaVu Sans"';
  ids.forEach((id, i) => {
    g.fillStyle = '#fff';
    g.fillText(id, (i % 2) * 512 + 16, Math.floor(i / 2) * 512 + 30);
  });
  fs.writeFileSync('/tmp/pdf-grounds.png', c.toBuffer('image/png'));
}

console.log('catalog rendered');

// ---------- 7. data dump for the spec section ----------
{
  const forms = Object.values(FORMS).map((f: any) => ({ id: f.id, cls: f.cls, name: f.name, title: f.title, tier: f.tier, palette: f.palette, perk: f.perk, start: f.start }));
  const enemies = Object.entries(ENEMIES).map(([id, e]: any) => ({ id, name: e.name, hp: e.hp, dmg: e.dmg, speed: e.speed, xp: e.xp, boss: !!e.boss, ai: e.ai }));
  const rarities = RARITIES.map((r: any) => ({ name: r.name, color: r.color, mult: r.mult, scrap: r.scrap, weight: r.weight }));
  const slots = Object.entries(SLOT_INFO).map(([slot, info]: any) => ({
    slot,
    bases: info.bases.map((b: any) => ({ name: b.name, classes: b.classes })),
  }));
  const maps = ['forest', 'tundra', 'ashlands', 'crypt'].map((id) => {
    const m = (require('./src/game/maps') as any).MAPS[id];
    return { id, name: m.name, tag: m.tag, danger: m.danger, accent: m.accent, enemies: m.enemies, bosses: m.bosses, theme: m.theme, hpMul: m.hpMul, dmgMul: m.dmgMul, xpMul: m.xpMul, rewardMul: m.rewardMul };
  });
  fs.writeFileSync('/tmp/pdf-data.json', JSON.stringify({ forms, enemies, rarities, slots, maps }, null, 1));
  console.log('data dumped');
}
