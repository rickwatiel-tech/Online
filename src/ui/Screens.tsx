import { useState } from 'react';
import {
  ArrowLeft, Backpack, CircleHelp, Coins, Crown, Home, MapPin, Play, Recycle, RotateCcw, Skull, Sparkles, Timer, Trophy, User, Volume2, VolumeX, X,
} from 'lucide-react';
import { CLASSES, FORMS, SHOP, shopCost } from '../game/data';
import { FIRST_CLEAR_GOLD, MAPS, mapDef } from '../game/maps';
import { RunResult, RunReward, SaveData, buyShop, charProgress, charXpFor, levelCap, rebirthInfo } from '../game/meta';
import { sfx } from '../game/audio';
import { Backdrop } from './Backdrop';
import { CharPreview } from './CharPreview';
import { IconTile } from './icons';
import { ItemTile } from './ItemUI';
import { Bar, Btn, Panel, fmtTime } from './kit';

// ---------------------------------------------------------------- How to play
function HowTo({ onClose }: { onClose: () => void }) {
  const rows: [string, string][] = [
    ['Town', 'You start in Havenfall Town. Walk up to an NPC and press E (or tap Talk) to interact with them.'],
    ['Maps', 'Talk to Wayfinder Elowen by the gate to choose which map to play — harder maps pay more gold and character XP, and each map has a first-clear bonus.'],
    ['Move', 'WASD / arrow keys, or drag on touch screens. Your weapons fire automatically.'],
    ['Dash', 'Press Shift (or the Dash button) to surge forward with brief invulnerability. Great for escaping crowds.'],
    ['Level up', 'Kills grant experience and gold automatically. Your in-map level rises fast — pick weapons and attribute passives (press 1 / 2 / 3) that last only for this run.'],
    ['Ultimate', 'Press Space (or tap the big button) to unleash your class ultimate when it is charged.'],
    ['Gear', 'Monsters drop equipment. Elites and bosses drop better rarities. Everything you collect is kept after the run.'],
    ['Armory', 'Equip gear per class and upgrade it with gold and scrap (salvage spare items for scrap).'],
    ['Attributes', 'Character levels are earned from map completion and grant +5 attribute points: Power, Alacrity, Health, Luck, Knowledge, Wisdom and Charisma. Points reset at rebirth.'],
    ['Rebirth', 'At the level cap (100), rebirth in the Hero Hall: you restart with 100/300/500 bonus points, a higher cap (up to 500), and glowing wings — white, blue, then purple.'],
    ['Win', 'Survive until 10:00 and slay the Reaper. Bosses appear along the way — watch the skies for hazards, too.'],
  ];
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm">
      <Panel className="relative my-auto w-full max-w-lg p-5">
        <button onClick={onClose} className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Close"><X size={18} /></button>
        <div className="mb-3 font-display text-2xl font-black tracking-[0.2em] text-[#ffe9a0]">HOW TO PLAY</div>
        <div className="flex flex-col gap-2">
          {rows.map(([k, v]) => (
            <div key={k} className="flex gap-3 rounded-xl bg-black/30 p-2.5 ring-1 ring-white/10">
              <div className="w-20 shrink-0 font-display text-sm font-bold text-[#ffd54a]">{k}</div>
              <div className="text-sm leading-snug text-slate-300">{v}</div>
            </div>
          ))}
        </div>
        <Btn className="mt-4 w-full" onClick={onClose}>Got it</Btn>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------- Title
export function TitleScreen({
  save, user, onTown, onHall, onShop, onArmory, onAccount, onToggleMute,
}: {
  save: SaveData; user: string; onTown: () => void; onHall: () => void; onShop: () => void; onArmory: () => void; onAccount: () => void; onToggleMute: () => void;
}) {
  const form = FORMS[save.selected];
  const dest = MAPS[save.selectedMap] ?? MAPS.forest;
  const [help, setHelp] = useState(false);
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#07040f]">
      <Backdrop />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(7,4,15,0.12)_0%,rgba(7,4,15,0.62)_78%)]" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#07040f]/45 via-transparent to-[#07040f]/70" />
      <button onClick={onAccount} className="absolute left-4 top-4 z-20 flex items-center gap-2 rounded-xl border border-white/20 bg-black/45 py-1.5 pl-2 pr-3 text-sm font-semibold text-white hover:bg-white/15" aria-label="Account">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-b from-[#ffe9a0] to-[#c27a10] text-[#2a1a00]"><User size={15} /></span>
        {user === 'guest' ? 'Guest' : user}
      </button>
      <div className="absolute right-4 top-4 z-20 flex gap-2">
        <button onClick={() => setHelp(true)} className="rounded-xl border border-white/20 bg-black/45 p-2.5 text-white hover:bg-white/15" aria-label="How to play"><CircleHelp size={18} /></button>
        <button onClick={onToggleMute} className="rounded-xl border border-white/20 bg-black/45 p-2.5 text-white hover:bg-white/15" aria-label="Toggle sound">
          {save.muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
      </div>
      <div className="relative z-10 flex h-full flex-col items-center justify-center gap-5 overflow-y-auto px-4 py-16 text-center">
        <div className="animate-[fadeup_.8s_ease-out]">
          <div className="font-display text-sm font-bold tracking-[0.6em] text-[#c6b4ff] sm:text-base">DIE · ASCEND · BE</div>
          <h1
            className="font-display text-5xl font-black leading-[1.05] tracking-[0.08em] sm:text-7xl md:text-8xl"
            style={{
              background: 'linear-gradient(180deg,#fff7d0 0%,#ffd54a 45%,#c27a10 100%)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
              filter: 'drop-shadow(0 0 22px rgba(255,190,60,.45)) drop-shadow(0 4px 0 rgba(60,30,0,.8))',
            }}
          >
            REBIRTH
          </h1>
          <h1 className="-mt-1 font-display text-3xl font-black tracking-[0.5em] text-white drop-shadow-[0_0_18px_rgba(150,120,255,.8)] sm:text-5xl md:text-6xl">SURVIVORS</h1>
        </div>
        <p className="max-w-md animate-[fadeup_1s_ease-out] text-sm text-slate-300 sm:text-base">
          Survive the endless night. Master your class, then be <b className="text-[#ffe9a0]">reborn</b> into a legend — and forge it with the gear you plunder.
        </p>
        <div className="flex w-full max-w-sm animate-[fadeup_1.2s_ease-out] flex-col gap-3">
          <Btn size="lg" onClick={onTown}>
            <Play size={20} /> Enter Town — {form.name}
          </Btn>
          <div className="flex items-center justify-center gap-2 text-xs text-slate-300">
            <MapPin size={13} style={{ color: dest.accent }} />
            Destination: <b style={{ color: dest.accent }}>{dest.name}</b>
            <span className="text-slate-500">· talk to the Wayfinder to change</span>
          </div>
          <Btn variant="violet" size="lg" onClick={onHall}>
            <Sparkles size={18} /> Class Hall & Rebirth
          </Btn>
          <div className="grid grid-cols-2 gap-3">
            <Btn variant="ghost" onClick={onArmory}>
              <Backpack size={16} /> Armory <span className="rounded-md bg-white/15 px-1.5 text-xs">{save.inventory.length}</span>
            </Btn>
            <Btn variant="ghost" onClick={onShop}>
              <Crown size={16} /> Blessings
            </Btn>
          </div>
          <div className="flex items-center justify-center gap-4 text-sm font-bold">
            <span className="flex items-center gap-1 text-[#ffd54a]"><Coins size={14} /> {save.gold}</span>
            <span className="flex items-center gap-1 text-sky-200"><Recycle size={14} /> {save.scrap}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-400">
          <span className="flex items-center gap-1"><Trophy size={13} className="text-[#ffd54a]" /> Victories {save.wins}</span>
          <span className="flex items-center gap-1"><Timer size={13} /> Best {fmtTime(save.bestTime)}</span>
          <span className="flex items-center gap-1"><Skull size={13} /> Slain {save.totalKills}</span>
          <span>Runs {save.runs}</span>
        </div>
        <div className="text-[11px] text-slate-500">Move: WASD / Arrows / drag · Ultimate: Space · Dash: Shift · Pause: Esc · Weapons fire automatically</div>
      </div>
      {help && <HowTo onClose={() => setHelp(false)} />}
    </div>
  );
}

// ---------------------------------------------------------------- Shop
export function ShopScreen({ save, mutate, onBack }: { save: SaveData; mutate: <T,>(fn: (s: SaveData) => T) => T; onBack: () => void }) {
  return (
    <div className="relative h-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,#2a1a5e_0%,#0d0820_55%,#07040f_100%)]">
      <div className="mx-auto max-w-5xl p-3 sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <Btn variant="ghost" size="sm" onClick={onBack}><ArrowLeft size={16} /> Back</Btn>
          <div className="text-center">
            <h2 className="font-display text-2xl font-black tracking-[0.2em] text-[#ffe9a0] sm:text-3xl">BLESSINGS</h2>
            <div className="text-xs text-slate-400">Permanent upgrades for every class</div>
          </div>
          <div className="flex items-center gap-1.5 rounded-xl border border-[#ffd54a]/40 bg-black/40 px-3 py-1.5 font-bold text-[#ffd54a]"><Coins size={16} /> {save.gold}</div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SHOP.map((d) => {
            const lvl = save.shop[d.id] || 0;
            const maxed = lvl >= d.max;
            const cost = shopCost(d, lvl);
            return (
              <Panel key={d.id} className="flex flex-col gap-3 p-4">
                <div className="flex items-center gap-3">
                  <IconTile name={d.icon} color="#ffd54a" size={50} />
                  <div className="min-w-0">
                    <div className="font-display text-base font-bold text-white">{d.name}</div>
                    <div className="text-xs text-slate-400">{d.desc}</div>
                  </div>
                </div>
                <div className="flex gap-1">
                  {Array.from({ length: d.max }).map((_, i) => (
                    <div key={i} className="h-2 flex-1 rounded-full" style={{ background: i < lvl ? 'linear-gradient(90deg,#ffe27a,#f2a01c)' : 'rgba(255,255,255,.12)', boxShadow: i < lvl ? '0 0 8px #f2a01c88' : undefined }} />
                  ))}
                </div>
                <Btn
                  size="sm"
                  disabled={maxed || save.gold < cost}
                  onClick={() => {
                    if (mutate((s) => buyShop(s, d.id))) sfx('pick');
                  }}
                >
                  {maxed ? 'MAXED' : (<>Upgrade · {cost} <Coins size={12} /></>)}
                </Btn>
              </Panel>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Result
export function ResultScreen({
  save, result, reward, onRetry, onHall, onTitle, onArmory, onTown,
}: { save: SaveData; result: RunResult; reward: RunReward; onRetry: () => void; onHall: () => void; onTitle: () => void; onArmory: () => void; onTown: () => void }) {
  const form = FORMS[result.formId];
  const map = mapDef(result.mapId);
  const cp = charProgress(save, form.cls);
  const info = rebirthInfo(save, form.cls);
  const levelCapNow = levelCap(cp.rebirth);
  const leveled = reward.levelsGained > 0;
  const loot = [...reward.loot].sort((a, b) => b.rarity - a.rarity);
  return (
    <div className="relative h-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,#2a1a5e_0%,#0d0820_55%,#07040f_100%)]">
      <div className="pointer-events-none absolute inset-0 opacity-50" style={{ background: `radial-gradient(circle at 50% 20%, ${result.win ? '#ffd54a' : '#ff3a5a'}33, transparent 60%)` }} />
      <div className="relative mx-auto flex min-h-full max-w-xl flex-col items-center justify-center gap-4 p-4">
        <div className="animate-[fadeup_.6s_ease-out] text-center">
          <div
            className="font-display text-5xl font-black tracking-[0.18em] sm:text-6xl"
            style={{ color: result.win ? '#ffe27a' : '#ff5a6a', textShadow: `0 0 30px ${result.win ? '#ffb020' : '#c8102e'}, 0 4px 0 #000` }}
          >
            {result.win ? 'VICTORY' : 'YOU FELL'}
          </div>
          <div className="mt-1 text-sm text-slate-300">{result.win ? 'The night is yours. The waystone carries you home.' : 'Death claims another soul… but the cycle continues.'}</div>
          <div className="mt-2 flex items-center justify-center gap-2">
            <span className="rounded-full px-3 py-1 text-[11px] font-bold" style={{ background: map.accent + '22', color: map.accent, border: `1px solid ${map.accent}55` }}>
              {map.name}
            </span>
            {reward.firstClear && (
              <span className="animate-pulse rounded-full bg-[#ffd54a] px-3 py-1 text-[11px] font-black text-[#3a2400] shadow">
                FIRST CLEAR! +{FIRST_CLEAR_GOLD} GOLD
              </span>
            )}
          </div>
        </div>
        <Panel className="w-full animate-[fadeup_.8s_ease-out] p-5">
          <div className="flex items-center gap-4">
            <CharPreview formId={result.formId} size={110} />
            <div className="grid flex-1 grid-cols-2 gap-2 text-center">
              {[
                ['Survived', fmtTime(result.time), <Timer key="a" size={14} />],
                ['Slain', String(result.kills), <Skull key="b" size={14} />],
                ['Level', String(result.level), <Sparkles key="c" size={14} />],
                ['Gold', '+' + reward.gold, <Coins key="d" size={14} />],
              ].map(([k, v, i]) => (
                <div key={k as string} className="rounded-lg bg-black/35 px-2 py-2 ring-1 ring-white/10">
                  <div className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-wider text-slate-400">{i}{k}</div>
                  <div className="font-display text-xl font-bold text-white">{v}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 rounded-xl bg-black/30 p-3 ring-1 ring-white/10">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-display text-xs font-bold tracking-widest text-[#ffe9a0]">LOOT KEPT</span>
              <span className="text-[11px] text-slate-400">{loot.length} item{loot.length === 1 ? '' : 's'}{reward.autoScrap > 0 ? ` · inventory full, +${reward.autoScrap} scrap` : ''}</span>
            </div>
            {loot.length === 0 ? (
              <div className="text-xs text-slate-500">No equipment dropped this time. Elites and bosses drop the best gear!</div>
            ) : (
              <div className="flex flex-wrap gap-2.5">
                {loot.map((it) => <ItemTile key={it.id} item={it} size={46} />)}
              </div>
            )}
          </div>

          <div className="mt-4">
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-display font-bold tracking-wider text-[#ffe9a0]">{CLASSES[form.cls].name} — Character XP</span>
              <span className="font-bold text-white">+{reward.charXp} XP</span>
            </div>
            <Bar value={cp.level >= levelCapNow ? 1 : cp.xp} max={cp.level >= levelCapNow ? 1 : charXpFor(cp.level)} from="#ffe27a" to="#f2a01c" h={12} />
            <div className="mt-1 flex justify-between text-[11px] text-slate-400">
              <span>Character Level {cp.level} / {levelCapNow}</span>
              <span>Rebirth {cp.rebirth} / 3</span>
            </div>
            {leveled && (
              <div className="mt-2 rounded-lg bg-emerald-400/15 p-2 text-center text-sm font-bold text-emerald-300 ring-1 ring-emerald-300/40">
                LEVEL UP! +{reward.levelsGained * 5} attribute points — spend them in the Hall.
              </div>
            )}
            {info.can && (
              <div className="mt-2 animate-pulse rounded-lg bg-[#ffd54a]/15 p-2 text-center text-sm font-bold text-[#ffe27a] ring-1 ring-[#ffd54a]/60">
                REBIRTH AVAILABLE — visit the Hero Hall for glowing wings!
              </div>
            )}
          </div>
          {reward.newBest && <div className="mt-3 text-center text-xs font-bold text-[#ffd54a]">New personal best time!</div>}
        </Panel>
        <div className="grid w-full animate-[fadeup_1s_ease-out] grid-cols-2 gap-2 sm:grid-cols-4">
          <Btn onClick={onTown}><Home size={16} /> Town</Btn>
          <Btn variant="violet" onClick={onRetry}><RotateCcw size={16} /> Again</Btn>
          <Btn variant="violet" onClick={onHall}><Sparkles size={16} /> Hall</Btn>
          <Btn variant="ghost" onClick={onArmory}><Backpack size={16} /> Armory</Btn>
        </div>
        <button onClick={onTitle} className="text-xs text-slate-400 underline-offset-2 hover:text-white hover:underline">Back to title</button>
        <div className="text-[11px] text-slate-500">{CLASSES[form.cls].name} line · gold {save.gold} · scrap {save.scrap}</div>
      </div>
    </div>
  );
}
