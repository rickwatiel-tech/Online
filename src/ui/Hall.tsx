import { useEffect, useState } from 'react';
import { sfx } from '../game/audio';
import { art, onArt, HERO3_ANCHOR } from '../game/art-assets';
import {
  ATTRS, ATTR_ORDER, AttrId, BaseClassId, CLASSES, CLASS_ORDER, FORMS, SHOP, ShopDef,
  WEAPONS, shopCost,
} from '../game/data';
import { Item, RARITIES, SLOTS, Slot } from '../game/gear';
import {
  SaveData, buildStats, buyShop, charProgress, charXpFor, doRebirth, equippedItems,
  levelCap, rebirthInfo, spendAttr,
} from '../game/meta';
import { CharPreview } from './CharPreview';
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

// ---------------------------------------------------------------- wing badge
function WingBadge({ rebirth, className = '' }: { rebirth: number; className?: string }) {
  if (rebirth <= 0) return null;
  const c = rebirth === 1 ? '#eaf4ff' : rebirth === 2 ? '#5ab0ff' : '#b06aff';
  return (
    <div
      className={`flex items-center gap-1 rounded-full border px-1.5 py-0.5 ${className}`}
      style={{ borderColor: c, background: 'rgba(10,6,20,0.75)', boxShadow: `0 0 10px ${c}66` }}
    >
      <Wings tier={rebirth} size={24} opacity={1} />
      <span className="text-[9px] font-bold leading-none" style={{ color: c }}>R{rebirth}</span>
    </div>
  );
}

// ---------------------------------------------------------------- hero card (290px ring stance)
function HeroCard({ clsId, rebirth }: { clsId: BaseClassId; rebirth: number }) {
  const [, tick] = useState(0);
  useEffect(() => onArt(() => tick((n) => n + 1)), []);
  const form = FORMS[clsId];
  const def = CLASSES[clsId];
  const a = art('hero3_' + clsId);
  const em = art('clsicon_' + clsId);
  const anchor = HERO3_ANCHOR[clsId] ?? 0.5;
  const shift = ((0.5 - anchor) * 100).toFixed(1);
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#b98a3a]/60" style={{ background: 'linear-gradient(160deg,#2b1b52 0%,#1c1236 100%)' }}>
      <div className="pointer-events-none absolute inset-0 opacity-40" style={{ background: `radial-gradient(circle at 50% 20%, ${form.palette.glow}33, transparent 55%)` }} />
      <div className="relative flex flex-col items-center gap-2 p-4 sm:flex-row sm:items-stretch sm:gap-5 sm:p-5">
        {/* painted hero art on the golden ring */}
        <div className="relative flex w-full shrink-0 items-end justify-center pb-9 sm:w-[44%]">
          <div className="relative">
            {/* wings centered on the body axis (unshifted), behind the art */}
            {rebirth > 0 && (
              <div className="absolute left-1/2 top-[6px] z-0 -translate-x-1/2">
                <Wings tier={rebirth} size={360} opacity={0.9} />
              </div>
            )}
            {/* shifted art so the feet axis lands on the ring center */}
            <div className="relative z-10" style={{ transform: `translateX(${shift}%)` }}>
              {a ? (
                <img
                  src={a.src}
                  alt={def.name}
                  className="block h-[290px] w-auto max-w-full object-contain object-bottom drop-shadow-[0_12px_26px_rgba(0,0,0,0.55)]"
                />
              ) : (
                <div className="h-[290px] w-[200px]" />
              )}
            </div>
            {/* glow pool + dashed ring anchored to the art's feet */}
            <div className="pointer-events-none absolute left-1/2 top-full h-24 w-52 -translate-x-1/2 -translate-y-[58px] rounded-[50%] blur-lg" style={{ background: `radial-gradient(ellipse, ${form.palette.glow}66, transparent 70%)` }} />
            <div className="pointer-events-none absolute left-1/2 top-full h-[62px] w-[210px] -translate-x-1/2 -translate-y-[31px] rounded-[50%] border-2 border-dashed border-[#e8b64c]/85 shadow-[0_0_18px_rgba(232,182,76,0.35)]" />
          </div>
        </div>

        {/* name / role */}
        <div className="relative z-10 flex min-w-0 flex-1 flex-col items-center justify-center text-center sm:items-start sm:text-left">
          <div className="flex items-center gap-3">
            {em && <img src={em.src} alt="" className="h-9 w-9 object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />}
            <h3 className="font-display text-3xl font-black uppercase leading-none tracking-wide text-white sm:text-4xl">{def.name}</h3>
          </div>
          <div className="mt-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-[#c9b8ee]">{def.role}</div>
          <div className="mt-2"><WingBadge rebirth={rebirth} /></div>
          <div className="mt-3 font-display text-sm tracking-widest" style={{ color: form.palette.glow }}>{form.title}</div>
          <p className="mt-2 max-w-sm text-sm leading-snug text-slate-300">{def.desc}</p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
            {form.start.map((id) => (
              <span key={id} className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[10px] text-slate-300">
                <IconTile name={WEAPONS[id].icon} imgKey={id} color={WEAPONS[id].color2} size={18} />
                {WEAPONS[id].name}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- class rail button
function ClassRailBtn({ clsId, active, level, rebirth, onClick }: {
  clsId: BaseClassId; active: boolean; level: number; rebirth: number; onClick: () => void;
}) {
  const def = CLASSES[clsId];
  const em = art('clsicon_' + clsId);
  const cap = levelCap(rebirth);
  return (
    <button
      onClick={() => { sfx('pick'); onClick(); }}
      className={`flex w-full items-center gap-2 rounded-2xl border p-2 text-left transition ${
        active ? 'border-[#ffd54a] bg-[#ffd54a]/10 shadow-[0_0_24px_#ffd54a33]' : 'border-white/10 bg-white/5 hover:bg-white/10'
      }`}
    >
      <CharPreview formId={clsId} size={58} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          {em && <img src={em.src} alt="" className="h-4 w-4 object-contain" />}
          <div className="truncate font-display text-sm font-bold uppercase text-white">{def.name}</div>
        </div>
        <div className="mt-0.5 flex items-center gap-1.5 text-[10px]">
          <span className="text-[#ffd166]">Lv {level}{level >= cap ? ' MAX' : ''}</span>
          {rebirth > 0 && <span style={{ color: rebirth === 1 ? '#eaf4ff' : rebirth === 2 ? '#5ab0ff' : '#b06aff' }}>R{rebirth}</span>}
        </div>
      </div>
    </button>
  );
}

// ---------------------------------------------------------------- main hall
export function Hall({
  save, mutate, onPlay, onBack, onArmory,
}: {
  save: SaveData;
  mutate: <T,>(fn: (s: SaveData) => T) => T;
  onPlay: (formId: string) => void;
  onBack: () => void;
  onArmory: () => void;
}) {
  const [sel, setSel] = useState<BaseClassId>(
    (CLASS_ORDER as string[]).includes(save.selected) ? (save.selected as BaseClassId) : 'squire',
  );
  const [ceremony, setCeremony] = useState<{ cls: BaseClassId; tier: number } | null>(null);
  const [shopOpen, setShopOpen] = useState(false);
  const cp = charProgress(save, sel);
  const info = rebirthInfo(save, sel);
  const items = equippedItems(save, sel);
  const form = FORMS[sel];
  const stats = buildStats(save, sel);

  const pick = (cls: BaseClassId) => {
    setSel(cls);
    mutate((s) => { s.selected = cls; });
  };

  const derived: [string, string][] = [
    ['Health', String(Math.round(stats.maxHp))],
    ['Speed', String(Math.round(stats.speed))],
    ['Might', `${Math.round(stats.might * 100)}%`],
    ['Phys', `+${Math.round((stats.phys - 1) * 100)}%`],
    ['Magic', `+${Math.round((stats.magic - 1) * 100)}%`],
    ['Crit', `${Math.round(stats.luck * 100)}%`],
    ['Armor', String(Math.round(stats.armor))],
    ['Cooldown', `${Math.round(stats.cooldown * 100)}%`],
    ['Dodge', `${Math.round(stats.dodge * 100)}%`],
    ['Block', `${Math.round(stats.block * 100)}%`],
  ];

  return (
    <div className="relative h-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,#2a1a5e_0%,#0d0820_55%,#07040f_100%)]">
      <div className="pointer-events-none absolute inset-0 opacity-40" style={{ background: `radial-gradient(circle at 50% 25%, ${form.palette.glow}33, transparent 55%)` }} />
      <div className="relative mx-auto max-w-[1560px] p-3 sm:p-5">
        {/* header */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <button onClick={onBack} className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-xs font-bold text-slate-200 hover:bg-white/10">← Town</button>
            <div>
              <h1 className="font-display text-2xl font-black tracking-[0.16em] text-[#ffe9a0]">HERO HALL</h1>
              <p className="text-xs text-slate-400">Raise attributes · reach the cap · rebirth for glowing wings</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => { sfx('pick'); setShopOpen(true); }} className="rounded-xl border border-[#8a6a2a] bg-[#1c1428] px-3 py-2 text-xs font-bold text-[#ffd166] hover:bg-[#241a0c]">Blessings</button>
            <button onClick={onArmory} className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-xs font-bold text-slate-200 hover:bg-white/10">Armory</button>
            <div className="rounded-xl border border-[#8a6a2a]/60 bg-black/40 px-3 py-2 text-xs">
              <span className="text-amber-300">{save.gold.toLocaleString()}</span><span className="ml-1 text-amber-100/70">gold</span>
            </div>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[210px_minmax(0,1.15fr)_minmax(0,1fr)]">
          {/* class rail */}
          <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
            {CLASS_ORDER.map((c) => (
              <div key={c} className="min-w-[168px] lg:min-w-0">
                <ClassRailBtn
                  clsId={c}
                  active={sel === c}
                  level={charProgress(save, c).level}
                  rebirth={charProgress(save, c).rebirth}
                  onClick={() => pick(c)}
                />
              </div>
            ))}
          </div>

          {/* center: hero card + level + attributes */}
          <div className="flex flex-col gap-4">
            <HeroCard clsId={sel} rebirth={cp.rebirth} />

            {/* level + xp */}
            <div className="rounded-2xl border border-white/10 bg-black/35 p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#ffd166]">Character Level {cp.level}{cp.level >= levelCap(cp.rebirth) ? ' · MAX' : ` / ${levelCap(cp.rebirth)}`}</span>
                <span className="text-slate-400">Rebirth {cp.rebirth} / 3</span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-gradient-to-r from-[#ffd166] to-[#ff9a3d]" style={{ width: `${Math.min(1, cp.xp / charXpFor(cp.level)) * 100}%` }} />
              </div>
              <div className="mt-1 text-[10px] text-slate-500">
                Character XP comes from map completion · {cp.xp} / {charXpFor(cp.level)} to next level (+5 attribute points)
              </div>
            </div>

            {/* ATTRIBUTE POINTS — the allocation section */}
            <div className={`rounded-2xl border p-3 ${cp.unspent > 0 ? 'border-[#7dff8a]/60 shadow-[0_0_26px_rgba(125,255,138,0.18)]' : 'border-white/10'} bg-black/35`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-black tracking-widest text-[#ffe9a0]">✦ ATTRIBUTE POINTS</h3>
                {cp.unspent > 0 ? (
                  <span className="animate-pulse rounded-full bg-[#7dff8a]/15 px-3 py-1 text-xs font-black text-[#7dff8a] ring-1 ring-[#7dff8a]/50">
                    {cp.unspent} POINT{cp.unspent === 1 ? '' : 'S'} TO SPEND — press + below
                  </span>
                ) : (
                  <span className="text-xs text-slate-500">All points spent · +5 per level up</span>
                )}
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
                          <span className="text-[11px] font-bold" style={{ color: a.color }}>+{v}</span>
                        </div>
                        <div className="truncate text-[9.5px] text-slate-500" title={a.desc}>{a.per} per point</div>
                      </div>
                      <button
                        disabled={cp.unspent <= 0}
                        onClick={() => { if (mutate((s) => spendAttr(s, sel, aid))) sfx('pick'); }}
                        className="rounded-lg border px-2.5 py-1 text-sm font-black transition-colors hover:scale-110 disabled:opacity-30 disabled:hover:scale-100"
                        style={{ borderColor: a.color + '66', color: a.color, background: a.color + '14' }}
                      >
                        +
                      </button>
                    </div>
                  );
                })}
              </div>
              <div className="mt-2.5 rounded-xl border border-white/8 bg-white/[0.02] p-2">
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">Combat Stats (this hero)</div>
                <div className="grid grid-cols-2 gap-1 sm:grid-cols-5">
                  {derived.map(([k, v]) => (
                    <div key={k} className="rounded-lg bg-black/30 px-1.5 py-1 text-center">
                      <div className="text-[9px] uppercase tracking-wider text-slate-500">{k}</div>
                      <div className="text-[11px] font-bold text-white">{v}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-2 text-[10px] leading-relaxed text-slate-500">
                Points are earned <b className="text-slate-300">+5 per character level</b> and <b className="text-slate-300">reset at rebirth</b> — each cycle starts
                fresh with the rebirth bonus points (100 → 300 → 500). Per-point effects are tiny so end-game totals stay balanced.
              </div>
            </div>

            <button
              onClick={() => { sfx('level'); onPlay(sel); }}
              className="rounded-2xl border-2 border-[#c9a24a] bg-gradient-to-b from-[#3a2c14] to-[#241a0c] py-3 font-display text-xl font-black tracking-widest text-[#ffd166] shadow-[0_0_28px_rgba(255,200,90,0.28)] transition-transform hover:scale-[1.01]"
            >
              BEGIN DESCENT
            </button>
          </div>

          {/* right: rebirth + arsenal + gear */}
          <div className="flex flex-col gap-4">
            {/* rebirth */}
            <div className={`rounded-2xl border p-3 ${info.can ? 'border-[#ffd54a]/60 shadow-[0_0_26px_rgba(255,213,74,0.2)]' : 'border-white/10'} bg-black/35`}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-black tracking-widest text-[#ffe9a0]">REBIRTH</h3>
                  <div className="mt-1 text-[10px] text-slate-400">
                    {info.next <= 3 ? (
                      <>Rebirth {info.next} grants <b style={{ color: info.next === 1 ? '#eaf4ff' : info.next === 2 ? '#5ab0ff' : '#b06aff' }}>
                        glowing {info.next === 1 ? 'white' : info.next === 2 ? 'blue' : 'purple'} wings</b>, +{info.starting} starting points, level cap {info.cap}.</>
                    ) : 'Final rebirth reached.'}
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
                  className={`shrink-0 rounded-2xl border-2 px-4 py-2 font-display text-sm font-black transition-all ${
                    info.can
                      ? 'border-[#c9a24a] bg-gradient-to-b from-[#3a2c14] to-[#241a0c] text-[#ffd166] shadow-[0_0_22px_rgba(255,200,90,0.25)] hover:scale-[1.03]'
                      : 'border-white/10 bg-white/[0.03] text-slate-500'
                  }`}
                >
                  {info.can ? `REBIRTH → R${info.next}` : info.reason}
                </button>
              </div>
              <div className="mt-2 flex flex-col gap-1.5">
                {[1, 2, 3].map((t) => (
                  <div key={t} className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-1.5 ${cp.rebirth >= t ? 'border-white/20 bg-white/[0.06]' : 'border-white/8 bg-white/[0.02] opacity-55'}`}>
                    <Wings tier={t} size={44} opacity={cp.rebirth >= t ? 1 : 0.5} />
                    <div className="text-[10px] leading-tight">
                      <div className="font-bold text-white">R{t} · Glowing {t === 1 ? 'White' : t === 2 ? 'Blue' : 'Purple'} Wings</div>
                      <div className="text-slate-400">{['', '+100 starting points · level cap 200', '+300 starting points · level cap 300', '+500 starting points · level cap 500'][t]}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* arsenal */}
            <div className="rounded-2xl border border-white/10 bg-black/35 p-3">
              <h3 className="font-display text-base font-black tracking-widest text-[#ffe9a0]">ARSENAL & ULTIMATE</h3>
              <div className="mt-2 flex flex-col gap-2">
                {form.start.map((id) => (
                  <div key={id} className="flex items-center gap-3 rounded-xl bg-black/30 p-2 ring-1 ring-white/10">
                    <IconTile name={WEAPONS[id].icon} imgKey={id} color={WEAPONS[id].color2} size={40} />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white">
                        {WEAPONS[id].name}
                        <span className="ml-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">{WEAPONS[id].kind}</span>
                      </div>
                      <div className="text-xs leading-snug text-slate-400">{WEAPONS[id].desc}</div>
                    </div>
                  </div>
                ))}
                <div className="flex items-center gap-2 pt-1 text-xs text-slate-400">
                  <span>Can also learn:</span>
                  {form.pool.filter((id) => !form.start.includes(id)).map((id) => (
                    <span key={id} title={WEAPONS[id].name}><IconTile name={WEAPONS[id].icon} imgKey={id} color={WEAPONS[id].color2} size={28} /></span>
                  ))}
                </div>
                <div className="flex items-start gap-3 rounded-xl p-2 ring-1" style={{ background: `${form.palette.glow}14`, borderColor: form.palette.glow, boxShadow: `inset 0 0 0 1px ${form.palette.glow}55` }}>
                  <div className="mt-0.5 rounded-lg p-2" style={{ background: `${form.palette.glow}33`, color: form.palette.accent }}>⚡</div>
                  <div>
                    <div className="text-sm font-bold text-white">Ultimate: {CLASSES[sel].ult.name} <span className="text-[11px] font-normal text-slate-400">· {CLASSES[sel].ult.cd}s</span></div>
                    <div className="text-xs leading-snug text-slate-300">{CLASSES[sel].ult.desc}</div>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-xl bg-black/20 p-2 ring-1 ring-white/10">
                  <div className="mt-0.5 rounded-lg bg-white/10 p-2 text-slate-300">✦</div>
                  <div>
                    <div className="text-sm font-bold text-white">Perk: {form.perk.name}</div>
                    <div className="text-xs leading-snug text-slate-300">{form.perk.desc}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* equipped gear */}
            <div className="rounded-2xl border border-white/10 bg-black/35 p-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-black tracking-widest text-[#ffe9a0]">EQUIPPED GEAR</h3>
                <button onClick={onArmory} className="rounded-lg border border-white/12 bg-white/[0.05] px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:bg-white/10">Armory</button>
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
          </div>
        </div>
      </div>

      {/* blessings modal */}
      {shopOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={() => setShopOpen(false)}>
          <div className="max-h-[86vh] w-full max-w-[720px] overflow-auto rounded-2xl border border-[#8a6a2a]/60 bg-[#120d1c] p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#ffd166]">Blessings</h3>
              <button onClick={() => setShopOpen(false)} className="rounded-lg border border-white/12 px-2.5 py-1 text-xs text-slate-300">Close</button>
            </div>
            <p className="mt-1 text-xs text-slate-400">Permanent, modest utility bonuses bought with gold: skill range, dodge, item rarity, inventory space and block.</p>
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
                      className="shrink-0 rounded-lg border border-[#8a6a2a]/70 bg-[#241a0c] px-2.5 py-1.5 text-[11px] font-bold text-[#ffd166] hover:bg-[#332512] disabled:opacity-35"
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
  const [, tick] = useState(0);
  useEffect(() => onArt(() => tick((n) => n + 1)), []);
  useEffect(() => {
    sfx('level');
    const t = setTimeout(onDone, 4200);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-black/85 p-4">
      <div className="relative flex flex-col items-center gap-3">
        <div className="text-xs tracking-[0.5em] text-[#ffd166]/80">REBIRTH {tier}</div>
        <div className="relative flex items-end justify-center">
          <div className="absolute left-1/2 top-[20px] -translate-x-1/2">
            <Wings tier={tier} size={560} opacity={1} />
          </div>
          <img
            src={art('hero3_' + cls) ? art('hero3_' + cls)!.src : ''}
            alt=""
            className="relative z-10 h-[320px] w-auto object-contain object-bottom"
            style={{ transform: `translateX(${((0.5 - (HERO3_ANCHOR[cls] ?? 0.5)) * 100).toFixed(1)}%)` }}
          />
        </div>
        <div className="font-display text-3xl font-black tracking-wide text-white drop-shadow-[0_0_24px_rgba(255,220,140,0.45)] sm:text-4xl">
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

// re-export for other screens that want the painted card style
export { HeroCard };
