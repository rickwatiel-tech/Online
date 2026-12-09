import { Fragment, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Backpack, ChevronRight, Coins, Dumbbell, Lock, Play, RotateCcw, Sparkles, Zap } from 'lucide-react';
import {
  BaseClassId, CLASSES, CLASS_ORDER, FORMS, MAX_RANK, MAX_RANK_XP, MAX_STARS, WEAPONS, classForms, rankCost, rankFromXp, rankXp,
} from '../game/data';
import {
  SaveData, TRAIN_COST, TRAIN_XP, buildStats, doRebirth, formProgress, isUnlocked, legacyBonus, rebirthAction, train,
} from '../game/meta';
import { drawGlow, hash2 } from '../game/art';
import { drawCharacter } from '../game/chars';
import { HERO3_ANCHOR } from '../game/art-assets';
import { sfx } from '../game/audio';
import { Bar, Btn, Panel, Stars } from './kit';
import { CharPreview } from './CharPreview';
import { GameIcon, IconTile } from './icons';

interface Props {
  save: SaveData;
  mutate: <T,>(fn: (s: SaveData) => T) => T;
  onPlay: (formId: string) => void;
  onBack: () => void;
  onArmory: () => void;
}

export function Hall({ save, mutate, onPlay, onBack, onArmory }: Props) {
  const [cls, setCls] = useState<BaseClassId>(FORMS[save.selected]?.cls ?? 'squire');
  const [formId, setFormId] = useState<string>(save.selected);
  const [ceremony, setCeremony] = useState<{ formId: string; kind: 'rebirth' | 'transcend' } | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);

  const form = FORMS[formId];
  const clsDef = CLASSES[cls];
  const unlocked = isUnlocked(save, formId);
  const prog = formProgress(save, formId);
  const rank = rankFromXp(prog.xp);
  const maxed = prog.xp >= MAX_RANK_XP;
  const stats = buildStats(save, formId);
  const act = rebirthAction(save, formId);
  const legacy = legacyBonus(save, formId);
  const forms = classForms(cls);

  const selectClass = (c: BaseClassId) => {
    sfx('click');
    setCls(c);
    const ids = save.classes[c].unlocked;
    setFormId(FORMS[save.selected]?.cls === c ? save.selected : ids[ids.length - 1]);
  };

  const play = () => {
    mutate((s) => {
      s.selected = formId;
    });
    onPlay(formId);
  };

  const doTrain = () => {
    if (mutate((s) => train(s, formId))) sfx('pick');
  };

  const doReborn = (branch?: string) => {
    const kind = act.kind === 'transcend' ? 'transcend' : 'rebirth';
    const ok = mutate((s) => doRebirth(s, formId, branch));
    if (ok) {
      sfx('rebirth');
      const newId = branch ?? formId;
      setConfirm(null);
      setFormId(newId);
      setCeremony({ formId: newId, kind });
    }
  };

  const statChips: [string, string][] = [
    ['Health', String(Math.round(stats.maxHp))],
    ['Speed', String(Math.round(stats.speed))],
    ['Might', `${Math.round(stats.might * 100)}%`],
    ['Area', `${Math.round(stats.area * 100)}%`],
    ['Cooldown', `${Math.round(stats.cooldown * 100)}%`],
    ['Armor', String(Math.round(stats.armor))],
    ['Regen', stats.regen.toFixed(1) + '/s'],
    ['Crit', `${Math.round(stats.luck * 100)}%`],
  ];
  if (stats.amount > 0) statChips.push(['Amount', '+' + stats.amount]);

  return (
    <div className="relative h-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,#2a1a5e_0%,#0d0820_55%,#07040f_100%)]">
      <div className="pointer-events-none absolute inset-0 opacity-40" style={{ background: `radial-gradient(circle at 50% 30%, ${form.palette.glow}33, transparent 55%)` }} />
      <div className="relative mx-auto max-w-6xl p-3 sm:p-5">
        {/* header */}
        <div className="mb-4 flex items-center justify-between gap-2">
          <Btn variant="ghost" size="sm" onClick={onBack}><ArrowLeft size={16} /> Back</Btn>
          <div className="text-center">
            <h2 className="font-display text-2xl font-black tracking-[0.2em] text-[#ffe9a0] sm:text-3xl">CLASS HALL</h2>
            <div className="text-xs text-slate-400">Choose a path · master it · be reborn stronger</div>
          </div>
          <div className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2">
            <Btn variant="ghost" size="sm" onClick={onArmory}><Backpack size={14} /> Armory</Btn>
            <div className="flex items-center gap-1.5 rounded-xl border border-[#ffd54a]/40 bg-black/40 px-3 py-1.5 font-bold text-[#ffd54a]"><Coins size={16} /> {save.gold}</div>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[210px_minmax(0,1fr)_minmax(0,1.1fr)]">
          {/* class list */}
          <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
            {CLASS_ORDER.map((c) => {
              const cp = save.classes[c];
              const sel = c === cls;
              const top = cp.unlocked[cp.unlocked.length - 1];
              const starSum = Object.values(cp.forms).reduce((a, f) => a + f.stars, 0);
              return (
                <button
                  key={c}
                  onClick={() => selectClass(c)}
                  className={`flex min-w-[150px] items-center gap-2 rounded-2xl border p-2 text-left transition lg:min-w-0 ${sel ? 'border-[#ffd54a] bg-[#ffd54a]/10 shadow-[0_0_24px_#ffd54a33]' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
                >
                  <CharPreview formId={top} size={64} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <img src={'assets/icons3/clsicon_' + c + '.png'} alt="" className="h-4 w-4 object-contain" />
                      <div className="font-display text-sm font-bold uppercase text-white">{CLASSES[c].name}</div>
                    </div>
                    <div className="truncate text-[11px] text-slate-400">{CLASSES[c].role}</div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[#ffd54a]">
                      {cp.rebirths > 0 ? <><RotateCcw size={10} /> {cp.rebirths}</> : <span className="text-slate-500">Unreborn</span>}
                      {starSum > 0 && <span>★ {starSum}</span>}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* preview */}
          {/* hero card — REBORN style */}
          <Panel className="flex flex-col overflow-hidden p-0 ring-[#b98a3a]/60" style={{ background: 'linear-gradient(160deg,#2b1b52 0%,#1c1236 100%)' }}>
            <div className="flex flex-col items-center gap-2 p-5 sm:flex-row sm:items-stretch sm:gap-5">
              {/* painted hero art on the golden ring */}
              <div className="relative flex w-full shrink-0 items-end justify-center pb-9 sm:w-[44%]">
                <div className="relative">
                  <img
                    src={'assets/hero3/hero3_' + formId + '.png'}
                    alt={form.name}
                    className="relative z-10 block h-[290px] w-auto max-w-full object-contain object-bottom drop-shadow-[0_12px_26px_rgba(0,0,0,0.55)]"
                    style={{
                      filter: unlocked ? undefined : 'brightness(0.35) saturate(0.3)',
                      // shift the art so the character's body axis (HERO3_ANCHOR) sits on the ring center
                      transform: `translateX(${((0.5 - (HERO3_ANCHOR[formId] ?? 0.5)) * 100).toFixed(1)}%)`,
                    }}
                  />
                  {/* glow pool + dashed ring anchored to the art's feet (image bottom edge) */}
                  <div className="pointer-events-none absolute left-1/2 top-full h-24 w-52 -translate-x-1/2 -translate-y-[58px] rounded-[50%] blur-lg" style={{ background: `radial-gradient(ellipse, ${form.palette.glow}66, transparent 70%)` }} />
                  <div className="pointer-events-none absolute left-1/2 top-full h-[62px] w-[210px] -translate-x-1/2 -translate-y-[31px] rounded-[50%] border-2 border-dashed border-[#e8b64c]/85 shadow-[0_0_18px_rgba(232,182,76,0.35)]" />
                </div>
                {!unlocked && (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 text-center">
                    <Lock size={34} className="text-slate-300" />
                    <div className="rounded-lg bg-black/60 px-3 py-1 text-xs font-semibold text-slate-200">Locked — unlock by rebirthing the {clsDef.name}</div>
                  </div>
                )}
              </div>
              {/* name / role / badge */}
              <div className="flex min-w-0 flex-1 flex-col items-center justify-center text-center sm:items-start sm:text-left">
                <div className="flex items-center gap-3">
                  <img src={'assets/icons3/clsicon_' + form.cls + '.png'} alt="" className="h-9 w-9 object-contain" />
                  <h3 className="font-display text-4xl font-black uppercase leading-none tracking-wide text-white">{form.name}</h3>
                </div>
                <div className="mt-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-[#c9b8ee]">{clsDef.role}</div>
                <div className="mt-3 flex items-center gap-3">
                  <span className="rounded-md bg-gradient-to-b from-[#ffd54a] to-[#e0a020] px-2.5 py-1 text-[10px] font-black tracking-[0.18em] text-[#3a2400] shadow-[0_2px_10px_rgba(255,213,74,0.35)]">REBORN</span>
                  <Stars n={prog.stars} />
                </div>
                <div className="mt-3 font-display text-sm tracking-widest" style={{ color: form.palette.glow }}>{form.title}</div>
                <p className="mt-2 max-w-sm text-sm leading-snug text-slate-300">{form.desc}</p>
              </div>
            </div>

            {/* form chips row */}
            <div className="flex items-stretch justify-center gap-1 px-4 pb-1">
              {forms.map((f, i) => {
                const un = isUnlocked(save, f.id);
                const p = formProgress(save, f.id);
                return (
                  <Fragment key={f.id}>
                    {i > 0 && <div className="flex items-center px-1 text-[#e8b64c]"><ChevronRight size={20} /></div>}
                    <button
                      onClick={() => { sfx('click'); setFormId(f.id); }}
                      className={`relative flex w-[112px] flex-col items-center rounded-2xl border p-2 transition ${f.id === formId ? 'border-[#ffd54a] bg-[#ffd54a]/12 shadow-[0_0_22px_#ffd54a44]' : 'border-white/12 bg-black/35 hover:bg-white/10'}`}
                    >
                      <CharPreview formId={f.id} size={64} locked={!un} />
                      <div className="mt-0.5 text-xs font-bold text-white">{f.name}</div>
                      <div className="text-[10px] text-slate-400">{un ? (f.tier ? `Rank ${rankFromXp(p.xp)} · ★${p.stars}` : `Rank ${rankFromXp(p.xp)}`) : 'Locked'}</div>
                      {!un && <Lock size={12} className="absolute right-1.5 top-1.5 text-slate-400" />}
                    </button>
                  </Fragment>
                );
              })}
            </div>

            <div className="flex w-full flex-col gap-2 p-4">
              <Btn size="lg" disabled={!unlocked} onClick={play} className="w-full"><Play size={20} /> Begin Run as {form.name}</Btn>
            </div>
          </Panel>

          {/* details */}
          <div className="flex flex-col gap-4">
            <Panel className="p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-display text-sm font-bold tracking-widest text-[#ffe9a0]">ATTRIBUTES</h3>
                {legacy > 0 && <span className="text-[11px] font-semibold text-emerald-300">Legacy +{Math.round(legacy * 100)}% might & health</span>}
              </div>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                {statChips.map(([k, v]) => (
                  <div key={k} className="rounded-lg bg-black/35 px-2 py-1.5 text-center ring-1 ring-white/10">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">{k}</div>
                    <div className="text-sm font-bold text-white">{v}</div>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel className="p-4">
              <h3 className="mb-2 font-display text-sm font-bold tracking-widest text-[#ffe9a0]">ARSENAL & ABILITIES</h3>
              <div className="flex flex-col gap-2">
                {form.start.map((id) => (
                  <div key={id} className="flex items-center gap-3 rounded-xl bg-black/30 p-2 ring-1 ring-white/10">
                    <IconTile name={WEAPONS[id].icon} color={WEAPONS[id].color2} size={44} />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white">{WEAPONS[id].name} <span className="ml-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">{WEAPONS[id].kind}</span></div>
                      <div className="text-xs leading-snug text-slate-400">{WEAPONS[id].desc}</div>
                    </div>
                  </div>
                ))}
                <div className="flex items-center gap-2 pt-1 text-xs text-slate-400">
                  <span>Can also learn:</span>
                  {form.pool.filter((id) => !form.start.includes(id)).map((id) => (
                    <span key={id} title={WEAPONS[id].name}><IconTile name={WEAPONS[id].icon} color={WEAPONS[id].color2} size={30} /></span>
                  ))}
                </div>
                <div className="flex items-start gap-3 rounded-xl p-2 ring-1" style={{ background: `${form.palette.glow}14`, borderColor: form.palette.glow, boxShadow: `inset 0 0 0 1px ${form.palette.glow}55` }}>
                  <div className="mt-0.5 rounded-lg p-2" style={{ background: `${form.palette.glow}33`, color: form.palette.accent }}><Zap size={20} /></div>
                  <div>
                    <div className="text-sm font-bold text-white">Ultimate: {clsDef.ult.name} <span className="text-[11px] font-normal text-slate-400">· {clsDef.ult.cd}s</span></div>
                    <div className="text-xs leading-snug text-slate-300">{clsDef.ult.desc}{form.tier ? ' Reborn forms cast it with greater power.' : ''}</div>
                  </div>
                </div>
                <div className={`flex items-start gap-3 rounded-xl p-2 ring-1 ${form.tier ? 'bg-[#ffd54a]/10 ring-[#ffd54a]/50' : 'bg-black/20 ring-white/10'}`}>
                  <div className={`mt-0.5 rounded-lg p-2 ${form.tier ? 'bg-[#ffd54a]/25 text-[#ffd54a]' : 'bg-white/10 text-slate-400'}`}><Sparkles size={20} /></div>
                  <div>
                    <div className="text-sm font-bold text-white">Perk: {form.perk.name}</div>
                    <div className="text-xs leading-snug text-slate-300">{form.perk.desc}</div>
                  </div>
                </div>
              </div>
            </Panel>

            <Panel className="p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-display text-sm font-bold tracking-widest text-[#ffe9a0]">MASTERY</h3>
                <span className="font-display text-sm font-bold text-white">{unlocked ? (maxed ? 'RANK MAX' : `Rank ${rank} / ${MAX_RANK}`) : '—'}</span>
              </div>
              {unlocked ? (
                <>
                  <Bar value={maxed ? 1 : prog.xp - rankXp(rank)} max={maxed ? 1 : rankCost(rank)} from="#ffe27a" to="#f2a01c" h={12} />
                  <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                    <span>{maxed ? 'Fully mastered' : `${prog.xp - rankXp(rank)} / ${rankCost(rank)} XP to next rank`}</span>
                    <span>+2% might & health per rank</span>
                  </div>
                  {!maxed && (
                    <div className="mt-3">
                      <Btn variant="violet" size="sm" onClick={doTrain} disabled={save.gold < TRAIN_COST}>
                        <Dumbbell size={14} /> Train: +{TRAIN_XP} XP for {TRAIN_COST} <Coins size={12} />
                      </Btn>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-xs text-slate-400">Unlock this form first.</div>
              )}
            </Panel>

            {unlocked && (
              <Panel className="relative overflow-hidden p-4">
                <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#ffd54a]/10 blur-2xl" />
                <h3 className="mb-1 font-display text-sm font-bold tracking-widest text-[#ffe9a0]">{form.tier === 0 ? 'REBIRTH' : 'TRANSCENDENCE'}</h3>
                <p className="mb-3 text-xs leading-relaxed text-slate-400">
                  {form.tier === 0
                    ? 'At max mastery, sacrifice your rank to be reborn into an advanced class. Each path has a signature weapon and a game-changing perk. Every rebirth grants a permanent +4% might & health to the whole class.'
                    : `At max mastery, transcend to earn a star: +8% might & health per ★, and starting weapons begin at higher level at ★2 and ★4. (${prog.stars}/${MAX_STARS})`}
                </p>
                {!maxed && <div className="rounded-lg bg-black/30 p-2 text-center text-xs text-slate-300">Reach <b className="text-[#ffe9a0]">Rank MAX</b> to unlock ({rank}/{MAX_RANK}).</div>}
                {maxed && act.kind === 'none' && <div className="rounded-lg bg-black/30 p-2 text-center text-xs text-emerald-300">{act.reason}</div>}
                {maxed && act.kind === 'rebirth' && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {act.branches.map((b) => (
                      <div key={b} className="flex flex-col items-center rounded-xl border border-[#ffd54a]/40 bg-black/30 p-2 text-center">
                        <CharPreview formId={b} size={96} />
                        <div className="font-display text-sm font-bold text-white">{FORMS[b].name}</div>
                        <div className="mb-2 text-[11px] leading-snug text-slate-400">{FORMS[b].perk.name}: {FORMS[b].perk.desc}</div>
                        <Btn size="sm" disabled={save.gold < act.cost} onClick={() => setConfirm(b)}>Rebirth · {act.cost} <Coins size={12} /></Btn>
                      </div>
                    ))}
                  </div>
                )}
                {maxed && act.kind === 'transcend' && (
                  <Btn disabled={save.gold < act.cost} onClick={() => doReborn()} className="w-full">
                    <Sparkles size={16} /> Transcend to ★{prog.stars + 1} · {act.cost} <Coins size={12} />
                  </Btn>
                )}
              </Panel>
            )}
          </div>
        </div>
      </div>

      {confirm && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <Panel className="w-full max-w-md p-6 text-center">
            <div className="font-display text-2xl font-black tracking-widest text-[#ffe9a0]">BEGIN REBIRTH?</div>
            <div className="my-3 flex items-center justify-center gap-4">
              <CharPreview formId={formId} size={110} locked />
              <GameIcon name="sparkles" size={30} className="text-[#ffd54a]" />
              <CharPreview formId={confirm} size={130} />
            </div>
            <p className="text-sm text-slate-300">
              Your <b>{FORMS[formId].name}</b> mastery resets to Rank 1. You will be reborn as a <b style={{ color: FORMS[confirm].palette.glow }}>{FORMS[confirm].name}</b> and keep a permanent legacy bonus.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Btn variant="ghost" onClick={() => setConfirm(null)}>Not yet</Btn>
              <Btn onClick={() => doReborn(confirm)}><Sparkles size={16} /> Be Reborn</Btn>
            </div>
          </Panel>
        </div>
      )}

      {ceremony && <Ceremony formId={ceremony.formId} kind={ceremony.kind} onDone={() => setCeremony(null)} stars={formProgress(save, ceremony.formId).stars} />}
    </div>
  );
}

function Ceremony({ formId, kind, onDone, stars }: { formId: string; kind: 'rebirth' | 'transcend'; onDone: () => void; stars: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const form = FORMS[formId];
  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let W = 0, H = 0;
    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      cv.width = W * dpr;
      cv.height = H * dpr;
      cv.style.width = W + 'px';
      cv.style.height = H + 'px';
    };
    resize();
    window.addEventListener('resize', resize);
    const t0 = performance.now();
    const pal = form.palette;
    let raf = 0;
    const timer = setTimeout(() => setReady(true), 2600);
    const loop = (now: number) => {
      const t = (now - t0) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      const bg = ctx.createRadialGradient(W / 2, H * 0.55, 10, W / 2, H * 0.55, Math.max(W, H) * 0.7);
      bg.addColorStop(0, '#1a1040');
      bg.addColorStop(1, '#030208');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      const cx = W / 2, cy = H * 0.58;
      ctx.globalCompositeOperation = 'lighter';
      // light pillar
      const pw = Math.min(1, t / 1.2) * 90 + Math.sin(t * 8) * 4;
      const pg = ctx.createLinearGradient(cx - pw, 0, cx + pw, 0);
      pg.addColorStop(0, 'rgba(0,0,0,0)');
      pg.addColorStop(0.5, pal.glow + 'cc');
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = pg;
      ctx.fillRect(cx - pw, 0, pw * 2, cy + 20);
      ctx.globalAlpha = 1;
      drawGlow(ctx, pal.glow, cx, cy - 40, 260 + Math.sin(t * 4) * 20, 0.5);
      // rings
      for (let i = 0; i < 5; i++) {
        const r = ((t * 160 + i * 90) % 450);
        ctx.strokeStyle = pal.accent;
        ctx.globalAlpha = (1 - r / 450) * 0.7;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 20, r, r * 0.3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      // rising motes
      for (let i = 0; i < 90; i++) {
        const hx = hash2(i, 1, 5), hy = hash2(i, 2, 5);
        const x = cx + (hx - 0.5) * 520 * (0.4 + Math.min(1, t / 2));
        const y = cy + 60 - ((t * (60 + hy * 140) + hy * H) % (H * 0.9));
        drawGlow(ctx, i % 3 ? pal.glow : '#ffffff', x, y, 4 + hy * 6, 0.6 * hy);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      // character
      if (t > 1.0) {
        const k = Math.min(1, (t - 1.0) * 1.6);
        ctx.save();
        ctx.translate(cx, cy + 90);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath(); ctx.ellipse(0, 2, 70, 16, 0, 0, Math.PI * 2); ctx.fill();
        const sc = Math.min(W, H) / 150 * (0.7 + 0.3 * k);
        ctx.translate(0, -Math.sin(t * 2) * 6);
        drawCharacter(ctx, form, t, { moving: false, face: 1, cast: Math.pow(Math.max(0, Math.sin(t * 2.2)), 8), alpha: k, scale: Math.min(4.2, sc) });
        ctx.restore();
      }
      // flash
      const fl = t > 0.95 && t < 1.7 ? 1 - (t - 0.95) / 0.75 : t < 0.95 ? Math.max(0, (t - 0.55) * 1.5) * 0.7 : 0;
      if (fl > 0.01) {
        ctx.globalAlpha = fl;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      window.removeEventListener('resize', resize);
    };
  }, [form]);
  return (
    <div className="fixed inset-0 z-50">
      <canvas ref={ref} className="absolute inset-0" />
      <div className="absolute inset-x-0 top-[8%] text-center">
        <div className="animate-[fadeup_1s_ease-out_1.4s_backwards] font-display text-5xl font-black tracking-[0.3em] text-white sm:text-6xl" style={{ textShadow: `0 0 30px ${form.palette.glow}, 0 0 60px ${form.palette.glow}` }}>
          {kind === 'rebirth' ? 'REBORN' : 'TRANSCENDED'}
        </div>
        <div className="mt-2 animate-[fadeup_1s_ease-out_1.8s_backwards] font-display text-2xl font-bold tracking-widest" style={{ color: form.palette.accent }}>
          {form.name} <span className="text-white/70">— {form.title}</span>
        </div>
        {kind === 'transcend' && <div className="mt-2 flex animate-[fadeup_1s_ease-out_2s_backwards] justify-center"><Stars n={stars} size={22} /></div>}
      </div>
      <div className="absolute inset-x-0 bottom-[6%] flex flex-col items-center gap-3 px-4 text-center">
        <div className="max-w-md animate-[fadeup_1s_ease-out_2.2s_backwards] rounded-xl bg-black/50 px-4 py-2 text-sm text-slate-200">
          <b className="text-[#ffe9a0]">{form.perk.name}:</b> {form.perk.desc}
        </div>
        {ready && <Btn size="lg" onClick={onDone}>Continue</Btn>}
      </div>
    </div>
  );
}
