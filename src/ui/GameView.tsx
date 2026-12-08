import { useEffect, useRef, useState } from 'react';
import { Backpack, Coins, Pause, Play, Skull, Volume2, VolumeX } from 'lucide-react';
import { Choice, Game, HudState } from '../game/engine';
import { render, JoyState } from '../game/render';
import { RunResult, SaveData } from '../game/meta';
import { PASSIVES, WEAPONS, FORMS, CLASSES } from '../game/data';
import { mapDef } from '../game/maps';
import { initAudio, setMuted as setAudioMuted } from '../game/audio';
import { Bar, Btn, Panel, fmtTime } from './kit';
import { GameIcon, IconTile } from './icons';
import { CharPreview } from './CharPreview';

interface Props {
  save: SaveData;
  formId: string;
  mapId: string;
  onEnd: (r: RunResult) => void;
}

export function GameView({ save, formId, mapId, onEnd }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const cvRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const pausedRef = useRef(false);
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;
  const [hud, setHud] = useState<HudState | null>(null);
  const [choices, setChoices] = useState<Choice[] | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(save.muted);
  const [banner, setBanner] = useState<{ id: number; title: string; sub: string; color: string } | null>(null);
  const form = FORMS[formId];
  const cls = CLASSES[form.cls];
  const map = mapDef(mapId);

  useEffect(() => {
    initAudio();
    setAudioMuted(save.muted);
    let alive = true;
    let bannerId = 0;
    const wrap = wrapRef.current!;
    const cv = cvRef.current!;
    const ctx = cv.getContext('2d')!;
    let W = 800, H = 600, dpr = 1;
    const resize = () => {
      const r = wrap.getBoundingClientRect();
      W = Math.max(1, r.width);
      H = Math.max(1, r.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      cv.style.width = W + 'px';
      cv.style.height = H + 'px';
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const game = new Game({
      save,
      formId,
      mapId,
      onHud: (h) => alive && setHud(h),
      onLevelUp: (c) => alive && setChoices(c.slice()),
      onEnd: (r) => alive && onEndRef.current(r),
      onBanner: (title, sub, color) => alive && setBanner({ id: ++bannerId, title, sub, color }),
    });
    gameRef.current = game;
    if (localStorage.getItem('rs-debug')) (window as unknown as { __game?: Game }).__game = game;
    game.emitHud();
    if (alive) setBanner({ id: ++bannerId, title: map.name, sub: map.tag, color: map.accent });

    const keys: Record<string, boolean> = {};
    const joy: JoyState & { vx: number; vy: number; id: number } = { active: false, ox: 0, oy: 0, x: 0, y: 0, vx: 0, vy: 0, id: -1 };

    const togglePause = () => {
      if (game.state !== 'play') return;
      pausedRef.current = !pausedRef.current;
      setPaused(pausedRef.current);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (k === ' ' && !e.repeat) game.wantUlt = true;
      if (k === 'shift' && !e.repeat) game.wantDash = true;
      if (k === 'escape' || k === 'p') {
        if (!e.repeat) togglePause();
        return;
      }
      keys[k] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = false;
    };
    const onBlur = () => {
      for (const k of Object.keys(keys)) keys[k] = false;
      if (game.state === 'play' && !pausedRef.current) {
        pausedRef.current = true;
        setPaused(true);
      }
    };
    const onVis = () => {
      if (document.hidden) onBlur();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVis);

    const onPointerDown = (e: PointerEvent) => {
      if (joy.active) return;
      const r = cv.getBoundingClientRect();
      joy.active = true;
      joy.id = e.pointerId;
      joy.ox = joy.x = e.clientX - r.left;
      joy.oy = joy.y = e.clientY - r.top;
      joy.vx = joy.vy = 0;
      cv.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!joy.active || e.pointerId !== joy.id) return;
      const r = cv.getBoundingClientRect();
      let dx = e.clientX - r.left - joy.ox, dy = e.clientY - r.top - joy.oy;
      const m = Math.hypot(dx, dy);
      const max = 54;
      if (m > max) { dx = (dx / m) * max; dy = (dy / m) * max; }
      joy.x = joy.ox + dx;
      joy.y = joy.oy + dy;
      joy.vx = dx / max;
      joy.vy = dy / max;
      if (Math.hypot(joy.vx, joy.vy) < 0.15) { joy.vx = 0; joy.vy = 0; }
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId !== joy.id) return;
      joy.active = false;
      joy.vx = joy.vy = 0;
    };
    cv.addEventListener('pointerdown', onPointerDown);
    cv.addEventListener('pointermove', onPointerMove);
    cv.addEventListener('pointerup', onPointerUp);
    cv.addEventListener('pointercancel', onPointerUp);

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      let ix = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
      let iy = (keys['s'] || keys['arrowdown'] ? 1 : 0) - (keys['w'] || keys['arrowup'] ? 1 : 0);
      if (ix === 0 && iy === 0) { ix = joy.vx; iy = joy.vy; }
      game.input.x = ix;
      game.input.y = iy;
      if (!pausedRef.current) game.update(dt);
      try {
        render(ctx, game, W, H, dpr, now / 1000, joy);
      } catch {
        /* skip a bad frame rather than killing the loop */
      }
    };
    raf = requestAnimationFrame(loop);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVis);
      cv.removeEventListener('pointerdown', onPointerDown);
      cv.removeEventListener('pointermove', onPointerMove);
      cv.removeEventListener('pointerup', onPointerUp);
      cv.removeEventListener('pointercancel', onPointerUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner((b) => (b && b.id === banner.id ? null : b)), 2800);
    return () => clearTimeout(t);
  }, [banner]);

  // number keys choose upgrade
  useEffect(() => {
    if (!choices) return;
    const h = (e: KeyboardEvent) => {
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= choices.length) pick(n - 1);
      if (e.key.toLowerCase() === 'r') reroll();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choices]);

  const pick = (i: number) => {
    const g = gameRef.current;
    if (!g) return;
    setChoices(null);
    g.choose(i);
  };
  const reroll = () => {
    const g = gameRef.current;
    if (!g || g.rerolls <= 0) return;
    g.reroll();
  };
  const resume = () => {
    pausedRef.current = false;
    setPaused(false);
  };
  const toggleMute = () => {
    const m = !muted;
    setMuted(m);
    setAudioMuted(m);
    save.muted = m;
  };

  const ultReady = hud ? hud.ultCd <= 0 : false;
  const ultPct = hud ? 1 - Math.max(0, hud.ultCd) / hud.ultMax : 0;

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden bg-[#0b0716] touch-none">
      <canvas ref={cvRef} className="absolute inset-0 block touch-none" />

      {hud && (
        <div className="pointer-events-none absolute inset-0 select-none">
          {/* Top-center: timer + map plaque */}
          <div className="absolute left-1/2 top-4 -translate-x-1/2 text-center sm:top-6">
            <div className="rounded-lg border-2 border-[#6b5a36] bg-[#171209]/85 px-5 py-1 shadow-[0_4px_16px_rgba(0,0,0,.6),inset_0_1px_0_rgba(255,220,160,.2)]">
              <div className="font-display text-2xl font-black tracking-wider text-[#f2e2c0] drop-shadow-[0_2px_6px_rgba(0,0,0,.9)] sm:text-3xl">{fmtTime(hud.time)}</div>
              <div className="font-display text-[9px] font-bold tracking-[0.22em]" style={{ color: map.accent }}>{map.name.toUpperCase()}</div>
            </div>
          </div>

          {/* Boss bar */}
          {hud.boss && (
            <div className="absolute left-1/2 top-[104px] w-[min(520px,78vw)] -translate-x-1/2 sm:top-[92px]">
              <div className="mb-0.5 flex items-center justify-center gap-2 font-display text-sm font-bold tracking-widest text-rose-200 drop-shadow">
                <Skull size={14} /> {hud.boss.name.toUpperCase()}
              </div>
              <Bar value={hud.boss.hp} max={hud.boss.maxHp} from="#ff5a5a" to="#8a0e2a" h={14} />
            </div>
          )}

          {/* Top-right: square minimap */}
          <div className="absolute right-3 top-3 h-[128px] w-[128px] rounded-[10px] border-2 border-[#6b5a36] bg-[#0e0b07]/90 shadow-[0_4px_16px_rgba(0,0,0,.65),inset_0_0_18px_rgba(0,0,0,.85)] sm:h-[148px] sm:w-[148px]">
            <div className="absolute inset-[3px] overflow-hidden rounded-[7px] bg-[radial-gradient(circle_at_50%_50%,#241d12_0%,#120d08_100%)]">
              {/* grid */}
              <div className="absolute inset-0 opacity-25" style={{ backgroundImage: 'linear-gradient(rgba(200,170,110,.25) 1px, transparent 1px), linear-gradient(90deg, rgba(200,170,110,.25) 1px, transparent 1px)', backgroundSize: '25% 25%' }} />
              {hud.minimap.map((b, i) => {
                const player = hud.minimap[0];
                const R = 680;
                const dx = (b.x - player.x) / R, dy = (b.y - player.y) / R;
                if (Math.abs(dx) > 1.05 || Math.abs(dy) > 1.05) return null;
                const left = 50 + dx * 50, top = 50 + dy * 50;
                if (b.kind === 'player') {
                  return (
                    <div key={i} className="absolute h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_8px_#fff]" style={{ left: left + '%', top: top + '%' }} />
                  );
                }
                const style = b.kind === 'boss'
                  ? 'h-[9px] w-[9px] rounded-full bg-[#ff4a5a] shadow-[0_0_8px_#ff4a5a]'
                  : b.kind === 'elite'
                    ? 'h-[6px] w-[6px] rounded-full bg-[#ffb02e] shadow-[0_0_6px_#ffb02e]'
                    : 'h-[4px] w-[4px] rounded-full bg-[#ffe27a]';
                return <div key={i} className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${style}`} style={{ left: left + '%', top: top + '%' }} />;
              })}
            </div>
            <div className="absolute left-1 top-0.5 font-display text-[8px] font-bold tracking-[0.2em] text-[#c8b48c]">MAP</div>
          </div>

          {/* Bottom-left: scrolling chat box */}
          <div className="pointer-events-none absolute bottom-[118px] left-3 hidden w-[258px] rounded-lg border border-[#4a3c24] bg-black/45 px-2.5 py-1.5 shadow-[inset_0_0_10px_rgba(0,0,0,.6)] sm:block">
            {hud.log.length === 0 && <div className="font-display text-[10px] italic text-[#8a7c60]">— expedition log —</div>}
            {hud.log.map((m) => (
              <div key={m.id} className="truncate font-display text-[10.5px] leading-[1.45] drop-shadow-[0_1px_2px_rgba(0,0,0,.9)]" style={{ color: m.color }}>
                <span className="text-[#7a6c50]">» </span>{m.text}
              </div>
            ))}
          </div>

          {/* Bottom: ornate metallic HUD bar */}
          <div className="pointer-events-auto absolute inset-x-0 bottom-0 h-[108px]" style={{ background: 'linear-gradient(180deg,#2c2419 0%,#1b140c 52%,#0d0906 100%)', borderTop: '3px solid #6b5a36', boxShadow: '0 -8px 26px rgba(0,0,0,.72), inset 0 1px 0 rgba(255,220,160,.22)' }}>
            {/* brushed metal texture */}
            <div className="absolute inset-0 opacity-[0.12]" style={{ backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 3px, rgba(255,230,180,.08) 3px 4px), repeating-linear-gradient(0deg, transparent 0 5px, rgba(0,0,0,.14) 5px 6px)' }} />
            {/* gold trim lines */}
            <div className="absolute inset-x-0 top-[6px] h-px bg-[#5a4a2c]/80" />
            <div className="absolute inset-x-0 top-[8px] h-px bg-[#3a2e1a]/70" />

            <div className="relative flex h-full items-center gap-2 px-2 sm:gap-4 sm:px-4">
              {/* portrait + orbs */}
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="relative hidden h-[78px] w-[62px] shrink-0 rounded-[6px] border-2 border-[#6b5a36] bg-[#120c20] shadow-[inset_0_0_10px_rgba(0,0,0,.9)] sm:block">
                  <div className="absolute inset-[3px] overflow-hidden rounded-[4px]">
                    <CharPreview formId={formId} size={56} scale={0.82} />
                  </div>
                  <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded border border-[#6b5a36] bg-[#171209] px-1.5 font-display text-[9px] font-black text-[#ffe27a]">LV {hud.level}</div>
                </div>
                {/* HP orb */}
                <Orb pct={hud.hp / hud.maxHp} color="#e0324e" glow="#ff6a7a" label="HP" value={`${Math.ceil(hud.hp)}`} />
                {/* Ult energy orb */}
                <Orb pct={ultPct} color="#2f7de0" glow="#6ab8ff" label="ULT" value={ultReady ? 'READY' : `${Math.ceil(hud.ultCd)}s`} />
                {/* XP orb */}
                <Orb pct={hud.xp / hud.xpNext} color="#e0a020" glow="#ffd54a" label="XP" value={`${hud.xp}/${hud.xpNext}`} />
              </div>

              {/* skill slots */}
              <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5 overflow-hidden sm:gap-2">
                <SkillSlot name="wind" color="#8a7bff" size={46} cd={hud.dashCd / hud.dashMax} label="DASH" onClick={() => { if (gameRef.current) gameRef.current.wantDash = true; }} />
                <SkillSlot name="zap" color={form.palette.glow} size={58} cd={1 - ultPct} ready={ultReady} label={hud.ultName} onClick={() => { if (gameRef.current) gameRef.current.wantUlt = true; }} />
                {hud.weapons.map((w) => (
                  <SkillSlot key={w.id} name={WEAPONS[w.id].icon} color={WEAPONS[w.id].color2} size={46} level={w.level} label={WEAPONS[w.id].name} />
                ))}
                {hud.passives.map((p) => (
                  <SkillSlot key={p.id} name={PASSIVES[p.id].icon} color={PASSIVES[p.id].color} size={36} level={p.level} small />
                ))}
              </div>

              {/* counters + buttons */}
              <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                <div className="flex flex-col gap-1 rounded-[6px] border border-[#4a3c24] bg-black/35 px-2.5 py-1.5 font-display text-[11px] font-bold leading-tight">
                  <span className="flex items-center gap-1 text-[#ffd54a]"><Coins size={12} /> {hud.gold}</span>
                  <span className="flex items-center gap-1 text-slate-200"><Skull size={12} /> {hud.kills}</span>
                  <span className="flex items-center gap-1 text-sky-200"><Backpack size={12} /> {hud.loot}</span>
                </div>
                <div className="flex flex-col gap-1.5">
                  <button onClick={() => { pausedRef.current = true; setPaused(true); }} className="rounded-[6px] border border-[#5a4a2c] bg-[#241c10] p-1.5 text-[#e8d8b0] hover:bg-[#332818]" aria-label="Pause"><Pause size={14} /></button>
                  <button onClick={toggleMute} className="rounded-[6px] border border-[#5a4a2c] bg-[#241c10] p-1.5 text-[#e8d8b0] hover:bg-[#332818]" aria-label="Mute">{muted ? <VolumeX size={14} /> : <Volume2 size={14} />}</button>
                </div>
              </div>
            </div>
          </div>

          {/* Banner */}
          {banner && (
            <div key={banner.id} className="absolute left-1/2 top-[22%] w-[90vw] -translate-x-1/2 animate-[bannerin_2.8s_ease-out_forwards] text-center">
              <div className="font-display text-2xl font-black tracking-[0.1em] sm:text-5xl sm:tracking-[0.2em]" style={{ color: banner.color, textShadow: `0 0 24px ${banner.color}, 0 3px 0 #000` }}>{banner.title}</div>
              <div className="mt-1 font-display text-sm font-bold tracking-widest text-white/90 drop-shadow sm:text-base">{banner.sub}</div>
            </div>
          )}
        </div>
      )}

      {/* Level up */}
      {choices && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 overflow-y-auto bg-black/40 p-4 backdrop-blur-[2px]">
          <div className="animate-[fadeup_.35s_ease-out] text-center">
            <div className="font-display text-3xl font-black tracking-[0.25em] text-[#ffe27a] drop-shadow-[0_0_18px_#ffcf40] sm:text-4xl">LEVEL UP!</div>
            <div className="mt-1 text-sm text-slate-300">Choose your upgrade <span className="text-slate-500">(press 1 / 2 / 3)</span></div>
          </div>
          <div className="flex w-full max-w-4xl flex-col gap-3 sm:flex-row">
            {choices.map((c, i) => (
              <button
                key={c.kind + c.id + i}
                onClick={() => pick(i)}
                className="group relative flex-1 animate-[fadeup_.4s_ease-out_backwards] overflow-hidden rounded-2xl border bg-gradient-to-b from-[#2a1f52] to-[#120b28] p-4 text-left transition hover:-translate-y-1.5 hover:brightness-125 sm:min-h-[220px]"
                style={{ borderColor: c.color + 'aa', animationDelay: `${i * 80}ms`, boxShadow: `0 0 26px ${c.color}33` }}
              >
                <div className="absolute inset-x-0 top-0 h-1" style={{ background: `linear-gradient(90deg, transparent, ${c.color}, transparent)` }} />
                <div className="mb-3 flex items-center gap-3">
                  <IconTile name={c.icon} color={c.color} size={58} />
                  <div className="min-w-0">
                    <div className="font-display text-base font-bold leading-tight text-white">{c.name}</div>
                    <div className="mt-1 flex items-center gap-1.5">
                      {c.isNew ? (
                        <span className="rounded bg-emerald-400 px-1.5 py-0.5 text-[10px] font-black text-emerald-950">NEW</span>
                      ) : c.level > 0 ? (
                        <span className="rounded px-1.5 py-0.5 text-[10px] font-black" style={{ background: c.level >= 8 ? '#ffd54a' : c.color + '44', color: c.level >= 8 ? '#3a2400' : '#fff' }}>
                          {c.level >= 8 ? 'AWAKEN' : `LV ${c.level}`}
                        </span>
                      ) : null}
                      <span className="text-[11px] uppercase tracking-wider text-slate-400">{c.tag}</span>
                    </div>
                  </div>
                </div>
                <p className="text-sm leading-snug text-slate-200">{c.desc}</p>
                <div className="absolute bottom-2 right-3 font-display text-3xl font-black text-white/10 group-hover:text-white/30">{i + 1}</div>
              </button>
            ))}
          </div>
          {hud && hud.rerolls > 0 && (
            <Btn variant="ghost" size="sm" onClick={reroll}>
              <GameIcon name="dice" size={16} /> Reroll ({hud.rerolls}) [R]
            </Btn>
          )}
        </div>
      )}

      {/* Pause */}
      {paused && !choices && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <Panel className="w-full max-w-sm p-6 text-center">
            <div className="font-display text-3xl font-black tracking-[0.2em] text-[#ffe27a]">PAUSED</div>
            <div className="mt-1 text-sm text-slate-400">{form.name} — {map.name}</div>
            <div className="text-xs text-slate-500">{cls.ult.name} ready in {hud ? Math.ceil(hud.ultCd) : 0}s · Dash: Shift</div>
            <div className="mt-5 flex flex-col gap-3">
              <Btn onClick={resume} size="lg"><Play size={18} /> Resume</Btn>
              <Btn variant="ghost" onClick={toggleMute}>{muted ? <VolumeX size={16} /> : <Volume2 size={16} />} Sound: {muted ? 'Off' : 'On'}</Btn>
              <Btn variant="danger" onClick={() => { const g = gameRef.current; if (g) onEnd(g.result(false)); }}>End Run (keep loot)</Btn>
            </div>
            <div className="mt-4 text-xs leading-relaxed text-slate-500">Move: WASD / Arrows / drag · Ultimate: Space · Dash: Shift · Pause: Esc</div>
          </Panel>
        </div>
      )}
    </div>
  );
}

/** Glowing liquid-filled resource orb (HP / energy / XP) for the HUD bar. */
function Orb({ pct, color, glow, label, value }: { pct: number; color: string; glow: string; label: string; value: string }) {
  const p = Math.max(0, Math.min(1, pct));
  return (
    <div className="relative h-[68px] w-[68px] shrink-0 sm:h-[78px] sm:w-[78px]">
      <div className="absolute inset-0 rounded-full" style={{ boxShadow: `0 0 ${10 + p * 16}px ${glow}${p > 0.15 ? '88' : '22'}` }} />
      <div className="absolute inset-[3px] overflow-hidden rounded-full border-2 border-[#6b5a36] bg-[#140c0c] shadow-[inset_0_0_14px_rgba(0,0,0,.9)]">
        <div
          className="absolute inset-x-0 bottom-0 transition-[height] duration-200"
          style={{ height: `${p * 100}%`, background: `linear-gradient(180deg, ${glow}, ${color} 55%, ${color})`, boxShadow: `0 0 12px ${color}` }}
        >
          <div className="absolute inset-x-0 top-0 h-[3px] bg-white/40" />
        </div>
        <div className="absolute left-3 top-2 h-3 w-6 rounded-full bg-white/25 blur-[2px]" />
      </div>
      <div className="absolute inset-x-0 top-1 text-center font-display text-[9px] font-black tracking-[0.18em] text-white/85 drop-shadow-[0_1px_2px_rgba(0,0,0,.9)]">{label}</div>
      <div className="absolute inset-x-0 bottom-1 text-center font-display text-[9px] font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,.9)]">{value}</div>
    </div>
  );
}

/** Square pixel-art skill slot with cooldown sweep. */
function SkillSlot({ name, color, size = 46, cd = 0, ready = false, level, label, small = false, onClick }: {
  name: string; color: string; size?: number; cd?: number; ready?: boolean; level?: number; label?: string; small?: boolean; onClick?: () => void;
}) {
  const sweep = Math.max(0, Math.min(1, cd));
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      title={label}
      className={`relative shrink-0 rounded-[6px] border-2 transition active:scale-95 ${onClick ? 'cursor-pointer' : 'cursor-default'}`}
      style={{
        width: size, height: size,
        borderColor: ready ? color : '#5a4a2c',
        background: 'linear-gradient(180deg,#2a2115,#171006)',
        boxShadow: ready ? `0 0 14px ${color}88, inset 0 0 8px rgba(0,0,0,.85)` : 'inset 0 0 8px rgba(0,0,0,.85)',
      }}
    >
      <div className="absolute inset-[3px] flex items-center justify-center overflow-hidden rounded-[3px]">
        <IconTile name={name} color={color} size={size - 12} level={level} />
      </div>
      {sweep > 0.02 && (
        <div
          className="absolute inset-[2px] rounded-[4px]"
          style={{ background: `conic-gradient(rgba(4,2,8,0.78) ${sweep * 360}deg, transparent 0deg)` }}
        />
      )}
      {sweep > 0.02 && (
        <div className="absolute inset-0 flex items-center justify-center font-display text-[11px] font-black text-white/90 drop-shadow">
          {Math.ceil(sweep * (label === 'DASH' ? 2.1 : 1) * 10) / 10}
        </div>
      )}
      {level !== undefined && !small && (
        <div className="absolute -bottom-1 right-0 rounded border border-[#6b5a36] bg-[#171209] px-1 font-display text-[8px] font-black text-[#ffe27a]">{level}</div>
      )}
    </button>
  );
}
