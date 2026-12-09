import { useEffect, useState } from 'react';
import { sfx } from '../game/audio';
import { art, onArt } from '../game/art-assets';
import {
  ATTRS, ATTR_ORDER, AttrId, BaseClassId, CLASSES, CLASS_ORDER, SHOP, ShopDef, WEAPONS, shopCost,
} from '../game/data';
import { Item, RARITIES, SLOTS, Slot } from '../game/gear';
import {
  RunResult, SaveData, buyShop, charProgress, charXpFor, doRebirth, equippedItems,
  levelCap, rebirthInfo, spendAttr,
} from '../game/meta';
import { IconTile } from './icons';

// ---------------------------------------------------------------- glowing wings
export function Wings({ tier, size = 300, opacity = 0.92 }: { tier: number; size?: number; opacity?: number }) {
  if (tier <= 0) return null;
  const glow = tier === 1 ? '#eaf4ff' : tier === 2 ? '#5ab0ff' : '#b06aff';
  const mid = tier === 1 ? '#ffffff' : tier === 2 ? '#3f8fff' : '#8a3fff';
  const deep = tier === 1 ? '#cfe2f7' : tier === 2 ? '#1f5fd0' : '#5a1fbf';
  const w = size, h = size * 0.62;
  return (
    <svg width={w} height={h} viewBox="0 0 300 186" style={{ opacity }} className="pointer-events-none">
      <defs>
        <radialGradient id={`wg${tier}`} cx="50%" cy="60%" r="60%">
          <stop offset="0%" stopColor={glow} stopOpacity="0.9" />
          <stop offset="60%" stopColor={mid} stopOpacity="0.35" />
          <stop offset="100%" stopColor={deep} stopOpacity="0" />
        </radialGradient>
        <filter id={`wb${tier}`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>
      <ellipse cx="150" cy="110" rx="140" ry="70" fill={`url(#wg${tier})`} />
      {/* mirrored feather fans */}
      {[0, 1].map((side) => (
        <g key={side} transform={side ? 'translate(300,0) scale(-1,1)' : undefined}>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => {
            const a = -0.95 + i * 0.21;
            const L = 118 - i * 7;
            return (
              <g key={i} transform={`translate(150,96) rotate(${(a * 180) / Math.PI})`}>
                <path
                  d={`M0,0 C14,${-L * 0.35} 12,${-L * 0.75} 0,${-L} C-12,${-L * 0.75} -14,${-L * 0.35} 0,0 Z`}
                  fill={i % 2 ? mid : deep}
                  stroke={glow}
                  strokeWidth="1.6"
                  opacity={0.92 - i * 0.06}
                />
              </g>
            );
          })}
        </g>
      ))}
      <ellipse cx="150" cy="104" rx="46" ry="30" fill={glow} opacity="0.75" filter={`url(#wb${tier})`} />
    </svg>
  );
}

// ---------------------------------------------------------------- char preview (painted)
function PaintedPreview({ size = 380, rebirth = 0 }: { size?: number; rebirth?: number }) {
  const [, tick] = useState(0);
  useEffect(() => onArt(() => tick((n) => n + 1)), []);
  const a = art('form_squire');
  return (
    <div className="relative" style={{ width: size, height: size * 0.62 }}>
      <div
        className="absolute rounded-full border-2 border-[#c9a24a]/70"
        style={{
          left: size / 2 - size * 0.155, top: size * 0.62 - size * 0.245, width: size * 0.31, height: size * 0.115,
          background: 'radial-gradient(ellipse at 50% 50%, rgba(255,210,120,0.22), rgba(255,210,120,0.03) 70%)',
          boxShadow: '0 0 38px rgba(255,205,110,0.28)',
        }}
      />
      {rebirth > 0 && (
        <div className="absolute" style={{ left: size / 2 - size * 0.34, top: size * 0.02 }}>
          <Wings tier={rebirth} size={size * 0.68} opacity={0.85} />
        </div>
      )}
      <img
        src={a ? a.src : ''}
        alt="warrior"
        className="absolute select-none"
        style={{
          height: size * 0.5, left: '50%', transform: 'translateX(-50%)',
          top: size * 0.62 - size * 0.5 - size * 0.025,
          filter: 'drop-shadow(0 0 34px rgba(255,196,92,0.35)) drop-shadow(0 12px 18px rgba(0,0,0,0.55))',
        }}
      />
    </div>
  );
}

// ---------------------------------------------------------------- wing badge on class card
function WingBadge({ rebirth }: { rebirth: number }) {
  if (rebirth <= 0) return null;
  const c = rebirth === 1 ? '#eaf4ff' : rebirth === 2 ? '#5ab0ff' : '#b06aff';
  return (
    <div className="absolute left-1.5 top-1.5 z-10 flex items-center gap-1 rounded-full border px-1.5 py-0.5"
      style={{ borderColor: c, background: 'rgba(10,6,20,0.75)', boxShadow: `0 0 10px ${c}66` }}>
      <Wings tier={rebirth} size={17} opacity={1} />
      <span className="text-[9px] font-bold" style={{ color: c }}>R{rebirth}</span>
    </div>
  );
}

// ---------------------------------------------------------------- class card
function ClassCard({
  clsId, active, level, xp, rebirth, onClick,
}: {
  clsId: BaseClassId; active: boolean; level: number; xp: number; rebirth: number; onClick: () => void;
}) {
  const [, tick] = useState(0);
  useEffect(() => onArt(() => tick((n) => n + 1)), []);
  const f = `form_${clsId}`;
  const a = art('hero3_' + clsId) || art(f);
  const em = art('clsicon_' + clsId);
  const def = CLASSES[clsId];
  const cap = levelCap(rebirth);
  const pct = Math.min(1, xp / charXpFor(level));
  return (
    <button
      onClick={() => { sfx('pick'); onClick(); }}
      className={`relative overflow-hidden rounded-2xl border-2 text-left transition-all ${
        active ? 'border-[#d9b34a] shadow-[0_0_26px_rgba(217,179,74,0.45)]' : 'border-white/10 hover:border-white/25'
      }`}
      style={{ minWidth: 148, background: 'linear-gradient(180deg, rgba(20,14,26,0.95), rgba(10,7,16,0.95))' }}
    >
      <WingBadge rebirth={rebirth} />
      <div className="relative h-[168px] overflow-hidden">
        {a && (
          <img
            src={a.src}
            alt={def.name}
            className="absolute"
            style={{
              height: 150, left: '50%', transform: 'translateX(-50%)',
              top: 168 - 150 - 2, objectFit: 'contain',
              filter: active ? 'drop-shadow(0 0 16px rgba(255,205,110,0.4))' : 'brightness(0.86)',
            }}
          />
        )}
        {em && <img src={em.src} alt="" className="absolute right-1.5 top-1.5 h-7 w-7 object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />}
      </div>
      <div className="px-2.5 pb-2.5 pt-1.5">
        <div className="font-display text-sm font-bold text-white">{def.name}</div>
        <div className="text-[10px] text-slate-400">{def.role}</div>
        <div className="mt-1.5 flex items-center justify-between text-[10px]">
          <span className="text-[#ffd166]">Lv {level}{level >= cap ? ' MAX' : ` / ${cap}`}</span>
          <span className="text-slate-500">{rebirth > 0 ? `Rebirth ${rebirth}` : 'No rebirth'}</span>
        </div>
        <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-r from-[#ffd166] to-[#ff9a3d]" style={{ width: `${pct * 100}%` }} />
        </div>
      </div>
    </button>
  );
}

// ---------------------------------------------------------------- main hall view
export function Hall({
  save, mutate, onPlay, onBack, onArmory, result,
}: {
  save: SaveData;
  mutate: <T,>(fn: (s: SaveData) => T) => T;
  onPlay: (formId: string) => void;
  onBack: () => void;
  onArmory: () => void;
  result?: RunResult | null;
}) {
  const [sel, setSel] = useState<BaseClassId>(
    (CLASS_ORDER as string[]).includes(save.selected) ? (save.selected as BaseClassId) : 'squire',
  );
  const [ceremony, setCeremony] = useState<{ cls: BaseClassId; tier: number } | null>(null);
  const [shopOpen, setShopOpen] = useState(false);
  const cp = charProgress(save, sel);
  const info = rebirthInfo(save, sel);
  const items = equippedItems(save, sel);

  const pick = (cls: BaseClassId) => {
    setSel(cls);
    mutate((s) => {
      s.selected = cls;
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-[1560px] flex-col gap-4 px-4 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-xs font-bold text-slate-200">← Town</button>
          <img src={art('logo') ? art('logo')!.src : ''} alt="logo" className="h-10 w-auto" />
          <div>
            <h1 className="font-display text-2xl font-black tracking-wide text-white">HERO HALL</h1>
            <p className="text-xs text-slate-400">Choose your hero, raise their attributes, and rebirth for glowing wings.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => { sfx('pick'); setShopOpen(true); }} className="rounded-xl border border-[#8a6a2a] bg-[#1c1428] px-3 py-2 text-xs font-bold text-[#ffd166]">Blessings</button>
          <button onClick={onArmory} className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-xs font-bold text-slate-200">Armory</button>
          <div className="rounded-xl border border-[#8a6a2a]/60 bg-black/40 px-3 py-2 text-xs">
            <span className="text-amber-300">{save.gold.toLocaleString()}</span><span className="ml-1 text-amber-100/70">gold</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4 lg:flex-row">
        <div className="flex gap-3 overflow-x-auto pb-1 lg:w-[240px] lg:flex-col lg:overflow-visible">
          {CLASS_ORDER.map((c) => (
            <div key={c} className="min-w-[148px]">
              <ClassCard
                clsId={c}
                active={sel === c}
                level={charProgress(save, c).level}
                xp={charProgress(save, c).xp}
                rebirth={charProgress(save, c).rebirth}
                onClick={() => pick(c)}
              />
            </div>
          ))}
        </div>

        <div className="relative flex min-w-0 flex-1 flex-col gap-4 rounded-3xl border border-white/10 bg-gradient-to-b from-[#150f22] to-[#0b0814] p-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <img src={art('clsicon_' + sel) ? art('clsicon_' + sel)!.src : ''} alt="" className="h-8 w-8 object-contain" />
                <div>
                  <h2 className="font-display text-2xl font-black text-white">{CLASSES[sel].name}</h2>
                  <p className="text-xs text-slate-400">{CLASSES[sel].role}</p>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {CLASSES[sel].pool.map((w) => (
                  <span key={w} className="rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[10px] text-slate-300">
                    {WEAPONS[w].name}
                  </span>
                ))}
              </div>
              <div className="mt-2 text-[11px] text-slate-400">{CLASSES[sel].ult.name} · {CLASSES[sel].ult.desc}</div>
            </div>
            <PaintedPreview size={330} rebirth={cp.rebirth} />
          </div>

          {/* level + xp */}
          <div className="rounded-2xl border border-white/8 bg-black/25 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#ffd166]">Character Level {cp.level}{cp.level >= levelCap(cp.rebirth) ? ' · MAX' : ` / ${levelCap(cp.rebirth)}`}</span>
              <span className="text-slate-400">Rebirth {cp.rebirth} / 3</span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-[#ffd166] to-[#ff9a3d]" style={{ width: `${Math.min(1, cp.xp / charXpFor(cp.level)) * 100}%` }} />
            </div>
            <div className="mt-1 text-[10px] text-slate-500">
              Character XP is earned from map completion — {cp.xp} / {charXpFor(cp.level)} to next level.
              {result && <span className="ml-2 text-[#7dff8a]">Last run: +{result.kills} kills, {Math.floor(result.time / 60)}:{String(Math.floor(result.time % 60)).padStart(2, '0')}</span>}
            </div>
          </div>

          {/* attribute allocation */}
          <div className="rounded-2xl border border-white/8 bg-black/25 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-display text-sm font-bold text-white">Attributes</div>
              <div className={`text-xs font-bold ${cp.unspent > 0 ? 'text-[#7dff8a]' : 'text-slate-500'}`}>
                {cp.unspent} point{cp.unspent === 1 ? '' : 's'} unspent · +{5} per level
              </div>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-1.5 xl:grid-cols-2">
              {ATTR_ORDER.map((aid: AttrId) => {
                const a = ATTRS[aid];
                const v = cp.attrs[aid] || 0;
                return (
                  <div key={aid} className="flex items-center gap-2 rounded-xl border border-white/8 bg-white/[0.03] px-2.5 py-2">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-sm font-black" style={{ background: a.color + '22', color: a.color }}>
                      {a.short}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-xs font-bold text-white">{a.name}</span>
                        <span className="text-[11px]" style={{ color: a.color }}>+{v}</span>
                      </div>
                      <div className="truncate text-[9.5px] text-slate-500">{a.per} per point</div>
                    </div>
                    <button
                      disabled={cp.unspent <= 0}
                      onClick={() => { if (mutate((s) => spendAttr(s, sel, aid))) sfx('pick'); }}
                      className="rounded-lg border px-2.5 py-1 text-sm font-black transition-colors disabled:opacity-30"
                      style={{ borderColor: a.color + '66', color: a.color, background: a.color + '14' }}
                    >
                      +
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 text-[10px] leading-relaxed text-slate-500">
              Attribute points are earned +5 per character level and <b className="text-slate-300">reset at rebirth</b> — each rebirth cycle starts fresh with the
              rebirth bonus points. Per-point effects are tiny; they stack enormously at end game.
            </div>
          </div>

          {/* rebirth */}
          <div className="rounded-2xl border border-white/8 bg-black/25 p-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-display text-sm font-bold text-white">Rebirth</div>
                <div className="text-[10px] text-slate-500">
                  Rebirth {info.next <= 3 ? info.next : 3} unlocks <b style={{ color: info.next === 1 ? '#eaf4ff' : info.next === 2 ? '#5ab0ff' : '#b06aff' }}>
                    glowing {info.next === 1 ? 'white' : info.next === 2 ? 'blue' : 'purple'} wings</b>
                  {info.next <= 3 ? `, +${info.starting} starting attribute points, and a level cap of ${info.cap}.` : '.'}
                </div>
              </div>
              <button
                disabled={!info.can}
                onClick={() => {
                  if (mutate((s) => doRebirth(s, sel))) {
                    sfx('level');
                    setCeremony({ cls: sel, tier: info.next });
                  }
                }}
                className={`rounded-2xl border-2 px-4 py-2 font-display text-sm font-black transition-all ${
                  info.can
                    ? 'border-[#c9a24a] bg-gradient-to-b from-[#3a2c14] to-[#241a0c] text-[#ffd166] shadow-[0_0_22px_rgba(255,200,90,0.25)] hover:scale-[1.03]'
                    : 'border-white/10 bg-white/[0.03] text-slate-500'
                }`}
              >
                {info.can ? `REBIRTH → R${info.next}` : info.reason}
              </button>
            </div>
            <div className="mt-2 flex items-center gap-3">
              {[1, 2, 3].map((t) => (
                <div key={t} className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 ${cp.rebirth >= t ? 'border-white/20 bg-white/[0.06]' : 'border-white/8 bg-white/[0.02] opacity-55'}`}>
                  <Wings tier={t} size={36} opacity={cp.rebirth >= t ? 1 : 0.5} />
                  <div className="text-[10px] leading-tight">
                    <div className="font-bold text-white">R{t} {t === 1 ? 'White' : t === 2 ? 'Blue' : 'Purple'}</div>
                    <div className="text-slate-400">{['', '+100 pts · cap 200', '+300 pts · cap 300', '+500 pts · cap 500'][t]}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* equipped gear */}
          <div className="rounded-2xl border border-white/8 bg-black/25 p-3">
            <div className="flex items-center justify-between">
              <div className="font-display text-sm font-bold text-white">Equipped Gear</div>
              <button onClick={onArmory} className="rounded-lg border border-white/12 bg-white/[0.05] px-2.5 py-1 text-[11px] font-bold text-slate-200">Armory</button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SLOTS.map((s: Slot) => {
                const it = items.find((i: Item) => i.slot === s);
                return (
                  <div key={s} className="flex items-center gap-1.5 rounded-lg border border-white/8 bg-white/[0.03] px-2 py-1.5 text-[10px]">
                    <span className="text-slate-500">{s}</span>
                    {it ? <span style={{ color: RARITIES[it.rarity].color }}>{it.name}</span> : <span className="text-slate-600">—</span>}
                  </div>
                );
              })}
            </div>
          </div>

          <button
            onClick={() => { sfx('level'); onPlay(sel); }}
            className="rounded-2xl border-2 border-[#c9a24a] bg-gradient-to-b from-[#3a2c14] to-[#241a0c] py-3 font-display text-xl font-black tracking-widest text-[#ffd166] shadow-[0_0_28px_rgba(255,200,90,0.28)] transition-transform hover:scale-[1.01]"
          >
            BEGIN DESCENT
          </button>
        </div>
      </div>

      {shopOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={() => setShopOpen(false)}>
          <div className="max-h-[86vh] w-full max-w-[720px] overflow-auto rounded-2xl border border-[#8a6a2a]/60 bg-[#120d1c] p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#ffd166]">Blessings</h3>
              <button onClick={() => setShopOpen(false)} className="rounded-lg border border-white/12 px-2.5 py-1 text-xs text-slate-300">Close</button>
            </div>
            <p className="mt-1 text-xs text-slate-400">Permanent, modest utility bonuses bought with gold. Skill range, dodge, item rarity, inventory space and block.</p>
            <div className="mt-3 grid gap-2">
              {SHOP.map((d: ShopDef) => {
                const lvl = save.shop[d.id] || 0;
                const maxed = lvl >= d.max;
                const cost = shopCost(d, lvl);
                return (
                  <div key={d.id} className="flex items-center gap-3 rounded-xl border border-white/8 bg-white/[0.03] p-2.5">
                    <span className="grid h-9 w-9 place-items-center rounded-lg bg-white/[0.06]">
                      <IconTile name={d.icon} color="#ffd166" size={30} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white">{d.name} <span className="text-[#ffd166]">{lvl}/{d.max}</span></div>
                      <div className="truncate text-[10px] text-slate-400">{d.desc}</div>
                    </div>
                    <button
                      disabled={maxed || save.gold < cost}
                      onClick={() => { if (mutate((s) => buyShop(s, d.id))) sfx('pick'); }}
                      className="shrink-0 rounded-lg border border-[#8a6a2a]/70 bg-[#241a0c] px-2.5 py-1.5 text-[11px] font-bold text-[#ffd166] disabled:opacity-35"
                    >
                      {maxed ? 'MAX' : cost + 'g'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {ceremony && <Ceremony cls={ceremony.cls} tier={ceremony.tier} onDone={() => setCeremony(null)} />}
    </div>
  );
}

function Ceremony({ cls, tier, onDone }: { cls: BaseClassId; tier: number; onDone: () => void }) {
  useEffect(() => {
    sfx('level');
    const t = setTimeout(onDone, 4200);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/85">
      <div className="relative flex flex-col items-center gap-3">
        <div className="text-xs tracking-[0.5em] text-[#ffd166]/80">REBIRTH {tier}</div>
        <div className="relative">
          <Wings tier={tier} size={520} opacity={1} />
          <img src={art('hero3_' + cls) ? art('hero3_' + cls)!.src : ''} alt="" className="absolute left-1/2 top-1/2 h-[300px] -translate-x-1/2 -translate-y-[52%] object-contain" />
        </div>
        <div className="font-display text-4xl font-black tracking-wide text-white drop-shadow-[0_0_24px_rgba(255,220,140,0.45)]">
          {tier === 1 ? 'GLOWING WHITE WINGS' : tier === 2 ? 'GLOWING BLUE WINGS' : 'GLOWING PURPLE WINGS'}
        </div>
        <div className="max-w-[520px] text-center text-sm text-slate-300">
          Attributes and level have been reset. You begin this cycle with{' '}
          <b className="text-[#ffd166]">{['', '100', '300', '500'][tier]} attribute points</b> and a level cap of{' '}
          <b className="text-[#ffd166]">{['', '200', '300', '500'][tier]}</b>.
        </div>
      </div>
    </div>
  );
}
