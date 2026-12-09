import json, os
from fpdf import FPDF

DATA = json.load(open('/tmp/pdf-data.json'))
ROOT = '/home/user/Online'
OUT = os.path.join(ROOT, 'rebirth-survivors-complete.pdf')
FDIR = '/usr/share/fonts/truetype/dejavu/'

class PDF(FPDF):
    def footer(self):
        self.set_y(-12)
        self.set_font('DejaVu', '', 8)
        self.set_text_color(130, 130, 130)
        self.cell(0, 8, f'Rebirth Survivors - complete game package - page {self.page_no()}', align='C')

pdf = PDF('P', 'mm', 'A4')
pdf.add_font('DejaVu', '', FDIR + 'DejaVuSans.ttf')
pdf.add_font('DejaVu', 'B', FDIR + 'DejaVuSans-Bold.ttf')
pdf.add_font('DejaVuMono', '', FDIR + 'DejaVuSansMono.ttf')
pdf.add_font('DejaVuMono', 'B', FDIR + 'DejaVuSansMono-Bold.ttf')
pdf.set_auto_page_break(True, margin=16)
W = 180  # content width

def h1(t):
    pdf.ln(3)
    pdf.set_font('DejaVu', 'B', 17)
    pdf.set_text_color(30, 60, 120)
    pdf.multi_cell(W, 8, t)
    pdf.set_draw_color(30, 60, 120)
    pdf.line(pdf.l_margin, pdf.get_y() + 0.5, pdf.l_margin + W, pdf.get_y() + 0.5)
    pdf.ln(3)

def h2(t):
    pdf.ln(2)
    pdf.set_font('DejaVu', 'B', 12.5)
    pdf.set_text_color(60, 60, 60)
    pdf.multi_cell(W, 6, t)
    pdf.ln(1)

def para(t):
    pdf.set_font('DejaVu', '', 10)
    pdf.set_text_color(35, 35, 35)
    pdf.multi_cell(W, 5, t)
    pdf.ln(1)

def bullet(t):
    pdf.set_font('DejaVu', '', 10)
    pdf.set_text_color(35, 35, 35)
    x = pdf.get_x()
    pdf.cell(6, 5, chr(8226))
    pdf.multi_cell(W - 6, 5, t)

def img(path, caption=None):
    pdf.ln(1)
    pdf.image(path, x=pdf.l_margin, w=W)
    if caption:
        pdf.set_font('DejaVu', '', 8.5)
        pdf.set_text_color(110, 110, 110)
        pdf.multi_cell(W, 4, caption, align='C')
    pdf.ln(2)

# ================= COVER =================
pdf.add_page()
pdf.ln(60)
pdf.set_font('DejaVu', 'B', 30)
pdf.set_text_color(25, 45, 95)
pdf.multi_cell(W, 12, 'Rebirth Survivors', align='C')
pdf.set_font('DejaVu', '', 14)
pdf.set_text_color(70, 70, 70)
pdf.multi_cell(W, 8, 'Complete Game Package', align='C')
pdf.ln(6)
pdf.set_font('DejaVu', '', 11)
pdf.multi_cell(W, 6, 'Full source code - visual asset catalog - graphics handoff specification', align='C')
pdf.ln(24)
pdf.set_font('DejaVu', '', 10)
pdf.set_text_color(100, 100, 100)
pdf.multi_cell(W, 5, 'Prepared 8 December 2026', align='C')
pdf.multi_cell(W, 5, 'GitHub: github.com/rickwatiel-tech/Online (branch arena/b3bbb85c-online)', align='C')
pdf.ln(30)
pdf.set_font('DejaVu', '', 9)
pdf.set_text_color(120, 120, 120)
pdf.multi_cell(W, 5, 'A survivor-style action RPG built with Vite + React + TypeScript, rendering procedurally to an HTML canvas. '
                     'This document contains everything a replacement graphics pipeline needs: every sprite and screen shown as rendered output, '
                     'exact palettes and dimensions, and the complete annotated source code.', align='C')

# ================= 1. OVERVIEW =================
pdf.add_page()
h1('1. Game overview')
para('Rebirth Survivors is a top-down survivor-style action RPG. The player begins in a town hub, speaks to NPCs to choose an expedition, '
     'then fights escalating waves of monsters on one of four themed maps for ten minutes. Killing the map\'s final boss at the 600-second mark wins the run.')
h2('Core loop')
for t in ['Town hub: walk to an NPC (yellow-highlighted proximity) and open their dialog.',
          'Prepare: pick a map at Wayfinder Elowen (or the Preparation screen), equip gear at the Armorer, buy blessings at the Quartermaster, change class at the Mentor.',
          'Expedition: survive timed spawn rings, elites every 56-80 s, mid-bosses at 180/360/540 s and the final boss at 600 s.',
          'Level up: auto-attacking weapons fire on their own; XP gems grant levels and a choice of 3 upgrades (weapons, passives, heal, gold).',
          'Return: loot is kept on death or victory; gold buys permanent blessings; scrap salvages items and upgrades gear.']:
    bullet(t)
h2('Content implemented')
for t in ['5 classes (Squire, Mage, Thief, Archer, Priest) with forms, tiers and unique ultimates; rebirth system for permanent class progression.',
          '4 maps (Whispering Forest, frozen tundra, Ashlands, Sunken Crypt), each with its own monster roster, elite variants, horde events, hazards, theme palette and boss pair.',
          '26 enemy types including 8 bosses with scripted ability AI (projectiles, hazards, summons, charges, teleports).',
          'Items in 5 slots (weapon, helm, armor, boots, trinket) across 5 rarity tiers - Common, Rare, Epic, Legendary, Unique - with class restrictions (a Squire cannot equip a bow, a Mage cannot use a sword).',
          'Weapons and passives that level up during a run (max 8, with an "Awaken" tier), a reroll mechanic, dash (Shift) with invulnerability frames, ultimates (Space).',
          'Permanent meta: blessings shop, gear salvage/upgrade inventory (Armory), class unlocks, first-clear bonuses, run statistics.',
          'Audio: procedural sound effects (attack, hit, pickup, boss, win, lose...), mute toggle.',
          'Input: WASD/arrows, mouse/touch drag joystick, hotkeys 1-3 for level-ups.']:
    bullet(t)

# ================= 2. HOW TO RUN =================
pdf.add_page()
h1('2. How to run')
para('Requirements: Node.js 18+ and npm.')
pdf.set_font('DejaVuMono', '', 9)
for line in ['unzip rebirth-survivors.zip', 'cd <project folder>', 'npm install', 'npm run dev        # development server (Vite)',
             'npm run build      # production build into dist/', 'npm run preview    # serve the production build']:
    pdf.cell(W, 5, line)
    pdf.ln(5.2)
pdf.ln(3)
para('The game is a single-page app; all graphics are drawn procedurally to one HTML canvas element. There are no external image files - '
     'every sprite in this document is generated by the source code in src/game/art.ts, chars.ts and mobs.ts.')

# ================= 3. STRUCTURE =================
pdf.add_page()
h1('3. Project structure')
files_desc = [
 ('index.html', 'Page shell; mounts the React app'),
 ('package.json', 'Vite 7 + React 19 + Tailwind 4 + TypeScript (strict)'),
 ('vite.config.ts', 'Vite config; single-file build plugin'),
 ('src/main.tsx / src/App.tsx', 'React entry and screen router (auth, town, run, results)'),
 ('src/game/engine.ts', 'Run simulation: player, enemies, weapons, projectiles, spawns, level-ups, loot, win/loss'),
 ('src/game/render.ts', 'Canvas renderer for the run: tiles, props, sprites, particles, effects'),
 ('src/game/town.ts', 'Town world: static scene painting, NPC placement, town renderer'),
 ('src/game/chars.ts', 'Player character drawing - all 5 class figures, poses, wings/adornments'),
 ('src/game/mobs.ts', 'Monster sprite painting - every enemy type, 2-frame cycles'),
 ('src/game/art.ts', 'Drawing helpers, ground tiles, prop sprites, pickup/loot icons, glows'),
 ('src/game/data.ts', 'Forms, classes, weapons, passives, enemy stat definitions'),
 ('src/game/maps.ts', 'Map definitions: themes, palettes, rosters, boss schedules, multipliers'),
 ('src/game/gear.ts', 'Item generation, rarity tiers, bases, class restrictions'),
 ('src/game/meta.ts', 'Save data, equipment, shop/blessings, inventory operations'),
 ('src/game/audio.ts', 'Procedural sound effects'),
 ('src/game/auth.ts', 'Guest/local account state'),
 ('src/game/bot.ts', 'Auto-play bot for testing'),
 ('src/ui/GameView.tsx', 'Run screen + HUD (React overlay over the canvas)'),
 ('src/ui/TownView.tsx', 'Town screen, NPC dialogs, map select (Preparation), class hall, shop'),
 ('src/ui/Armory.tsx', 'Inventory / gear management screen'),
 ('src/ui/Screens.tsx / Hall.tsx / Account.tsx / Auth.tsx', 'Menu, class hall, account, login screens'),
 ('src/ui/ItemUI.tsx / icons.tsx / kit.tsx / CharPreview.tsx', 'Item components, icon set, UI kit, character portrait widget'),
]
pdf.set_font('DejaVuMono', '', 8.5)
for f, d in files_desc:
    pdf.set_font('DejaVuMono', 'B', 8.5)
    pdf.set_text_color(20, 20, 20)
    pdf.cell(72, 4.8, f)
    pdf.set_font('DejaVu', '', 8.5)
    pdf.set_text_color(80, 80, 80)
    pdf.multi_cell(W - 72, 4.8, d)

# ================= 4. VISUAL CATALOG =================
pdf.add_page()
h1('4. Visual asset catalog')
para('Every graphic currently in the game, rendered from the live code. These are the assets a replacement graphics pipeline would redraw.')
img('/tmp/pdf-chars.png', 'Player classes: 5 classes x 3 poses (idle, walk, attack). Figures are drawn procedurally in src/game/chars.ts.')
img('/tmp/pdf-enemies.png', 'Monsters and bosses, first animation frame of each 2-frame cycle (src/game/mobs.ts).')
img('/tmp/pdf-props.png', 'Environment props (src/game/art.ts). Tinted per map theme at runtime (snow, ember, gloom).')
img('/tmp/pdf-pickups.png', 'Pickup tokens and item icons by slot x rarity (src/game/art.ts).')
img('/tmp/pdf-town.png', 'Town hub - central plaza view (src/game/town.ts).')
img('/tmp/pdf-town2.png', 'Town hub - northern view with the hall, fountain and statue.')
img('/tmp/pdf-grounds.png', 'Map ground tiles: one 512x512 world-unit sample per theme (src/game/art.ts getBgTile).')

# ================= 5. SPEC =================
pdf.add_page()
h1('5. Graphics handoff specification')
h2('Rendering pipeline')
para('All visuals are painted with the Canvas 2D API. Sprites are baked once into offscreen canvases ("pre-rendered bitmaps") and blitted per frame. '
     'A replacement renderer only has to keep these entry points:')
pdf.set_font('DejaVuMono', '', 8.5)
for line in ['drawCharacter(ctx, form, time, { moving, face, cast, alpha, scale })   // chars.ts',
             'mobs[id].frames[0..1] / .size                                       // mobs.ts (MobSprite)',
             'getProp(id, themeId)  -> { canvas, w, h, ax, ay }                    // art.ts',
             'getBgTile(themeId)    -> 1024px canvas (512 world units, tiles)      // art.ts',
             'getLootSprite(slot, rarity, color), pickupSprites[k]                 // art.ts']:
    pdf.cell(W, 4.6, line); pdf.ln(4.8)
pdf.ln(2)
h2('Dimensions')
para('Game canvas fills the viewport; camera zoom = clamp(min(W/880, H/560), 0.7, 1.45). '
     'Character figure is ~46 units tall plus head (~10.5 radius) drawn from a feet-origin, scaled x1.12 in combat and x1.2 in town. '
     'Enemy sprite canvas = 2 x r x k pixels (k = silhouette multiplier, quality q x supersample). Mob walk cycles have 2 frames at 3-12 fps depending on type. '
     'Town world is 1500x1050 units. Props carry an anchor (ax, ay) for their ground contact point.')
h2('Character poses')
para('idle: gentle vertical bob + periodic blink; walk: 2-frame leg swing with bob; attack (cast=1): weapon raised, glow flare. '
     'Facing is mirrored horizontally (left/right). Some forms have back adornments (wings, halos, scarves) drawn before/after the body.')
h2('Rarity tiers (item icons, text colors)')
pdf.set_font('DejaVuMono', '', 8.5)
pdf.set_text_color(20, 20, 20)
pdf.cell(W, 4.8, f'{"Tier":<12}{"Color":<12}{"Stat mult":<11}{"Scrap":<8}{"Drop weight"}')
pdf.ln(5)
for r in DATA['rarities']:
    pdf.cell(W, 4.8, f'{r["name"]:<12}{r["color"]:<12}{r["mult"]:<11}{r["scrap"]:<8}{r["weight"]}')
    pdf.ln(5)
pdf.ln(2)
h2('Form palettes (main / sub / accent / glow / skin)')
pdf.set_font('DejaVuMono', '', 8)
for f in DATA['forms']:
    p = f['palette']
    pdf.cell(W, 4.4, f'{f["name"]:<14}{p["main"]:<9}{p["sub"]:<9}{p["accent"]:<9}{p["glow"]:<9}{p["skin"]}')
    pdf.ln(4.6)
pdf.ln(2)
h2('Map themes (ground base + accent)')
pdf.set_font('DejaVuMono', '', 8)
for m in DATA['maps']:
    pdf.cell(W, 4.4, f'{m["name"]:<22}{m["theme"]["base"]:<10}accent {m["accent"]:<10}danger {m["danger"]}')
    pdf.ln(4.6)
pdf.ln(2)
h2('Enemy roster (name / hp / dmg / speed / xp)')
pdf.set_font('DejaVuMono', '', 7.6)
for i, e in enumerate(DATA['enemies']):
    tag = 'BOSS' if e['boss'] else ''
    pdf.cell(W / 2, 4.3, f'{e["name"]:<18}{e["hp"]:>6}{e["dmg"]:>6}{e["speed"]:>7}{e["xp"]:>6}  {tag}')
    pdf.ln(4.4) if i % 2 == 1 else pdf.set_x(pdf.l_margin + W / 2)
pdf.ln(3)
h2('Equipment: bases and allowed classes')
pdf.set_font('DejaVuMono', '', 8)
for s in DATA['slots']:
    for b in s['bases']:
        pdf.cell(W, 4.3, f'{s["slot"]:<9}{b["name"]:<10}{",".join(b["classes"])}')
        pdf.ln(4.5)
pdf.ln(2)
h2('Current UI layout')
para('Town: NPC name plates (yellow boxes) above each character; dialog panel per NPC (maps, shop, class hall, armory). '
     'Run screen: canvas gameplay with a React overlay - top-left player status and HP bar, top-center timer and boss bar, right-side weapon/passive tiles, '
     'bottom-right ultimate + dash buttons, level-up modal with 3 upgrade cards. A replacement HUD can draw over the same canvas or replace this overlay.')
h2('Where to plug in replacement art')
for t in ['Characters: replace the drawing functions in src/game/chars.ts (each class paints into a translated context at the feet origin).',
          'Monsters: replace the per-type paint functions in src/game/mobs.ts (each paints at center origin, radius r).',
          'Terrain/props: replace getBgTile and the prop painters in src/game/art.ts, or swap in <img> bitmaps.',
          'UI: the HUD is React (src/ui/GameView.tsx) - free to restyle or redraw onto the canvas.']:
    bullet(t)

# ================= 6. SOURCE CODE =================
CODE_FILES = []
for sub, exts in [('', ('.html',)), ('', ('.json',)), ('', ('.ts',)), ('src/game', ('.ts',)), ('src/ui', ('.tsx',)), ('src', ('.ts', '.tsx'))]:
    d = os.path.join(ROOT, sub) if sub else ROOT
    if not os.path.isdir(d):
        continue
    for fn in sorted(os.listdir(d)):
        p = os.path.join(d, fn)
        if os.path.isfile(p) and fn.endswith(exts) and fn != 'package-lock.json':
            if p not in CODE_FILES:
                CODE_FILES.append(p)
CODE_FILES = sorted(set(CODE_FILES), key=lambda p: (0 if os.path.dirname(p) == ROOT else 1, p))

pdf.add_page()
h1('6. Complete source code')
para('Every source file in the project, in full.')
for p in CODE_FILES:
    rel = os.path.relpath(p, ROOT)
    text = open(p, encoding='utf-8').read().replace('\t', '    ')
    lines = text.split('\n')
    need = max(12, len(lines) * 2.6 + 12)
    if pdf.get_y() + min(need, 240) > 278:
        pdf.add_page()
    pdf.set_font('DejaVuMono', 'B', 10)
    pdf.set_text_color(25, 45, 95)
    pdf.cell(W, 6, rel)
    pdf.ln(6.5)
    pdf.set_font('DejaVuMono', '', 6.8)
    pdf.set_text_color(25, 25, 25)
    for ln in lines:
        while len(ln) > 118:
            pdf.cell(W, 3.5, ln[:118])
            pdf.ln(3.6)
            ln = '    ' + ln[118:]
        pdf.cell(W, 3.5, ln)
        pdf.ln(3.6)
    pdf.ln(4)

pdf.output(OUT)
print('PDF written:', OUT, os.path.getsize(OUT), 'bytes')
