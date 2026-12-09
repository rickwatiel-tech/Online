import { useEffect, useRef, useState } from 'react';
import { Backpack, Coins, Pause, Play, Skull, Volume2, VolumeX, Zap } from 'lucide-react';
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
          {/* XP bar */}
          <div className="absolute inset-x-0 top-0 flex items-center gap-2 bg-gradient-to-b from-black/60 to-transparent px-2 pb-3 pt-1.5">
            <div className="rounded-md border border-[#ffe27a]/60 bg-[#1a1030] px-2 py-0.5 font-display text-xs font-bold text-[#ffe27a] shadow-[0_0_10px_#ffe27a55] sm:text-sm">LV {hud.level}</div>
            <Bar value={hud.xp} max={hud.xpNext} from="#4cc9ff" to="#8a7bff" h={10} className="flex-1" />
          </div>

          {/* Left stats */}
          <div className="absolute left-2 top-[92px] flex w-[min(300px,46vw)] flex-col gap-1.5 sm:left-3 sm:top-10">
            <div className="flex items-center gap-2">
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[#ffe27a]/40 bg-[#160e2c]/90 sm:h-14 sm:w-14">
                <CharPreview formId={formId} size={56} scale={0.78} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between">
                  <span className="truncate font-display text-xs font-bold text-white drop-shadow sm:text-sm">{form.name}</span>
                  <span className="text-[11px] font-semibold tabular-nums text-rose-200">{Math.ceil(hud.hp)} / {Math.round(hud.maxHp)}</span>
                </div>
                <Bar value={hud.hp} max={hud.maxHp} from="#ff6a7a" to="#d91e48" h={13} />
              </div>
            </div>
            <div className="flex items-center gap-3 pl-1 text-sm font-bold drop-shadow">
              <span className="flex items-center gap-1 text-[#ffd54a]"><Coins size={15} /> {Math.round(hud.gold).toLocaleString()}</span>
              <span className="flex items-center gap-1 text-slate-200"><Skull size={15} /> {hud.kills}</span>
              <span className="flex items-center gap-1 text-sky-200"><Backpack size={15} /> {hud.loot}</span>
            </div>
          </div>

          {/* Timer */}
          <div className="absolute left-1/2 top-6 -translate-x-1/2 text-center sm:top-9">
            <div className="font-display text-2xl font-black tracking-wider text-white drop-shadow-[0_2px_8px_rgba(0,0,0,.9)] sm:text-4xl">{fmtTime(hud.time)}</div>
            <div className="mt-0.5 inline-block rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-bold tracking-wider" style={{ color: map.accent, border: `1px solid ${map.accent}55` }}>
              {map.name.toUpperCase()}
            </div>
          </div>

          {/* Boss bar */}
          {hud.boss && (
            <div className="absolute left-1/2 top-[150px] w-[min(520px,78vw)] -translate-x-1/2 sm:top-[88px]">
              <div className="mb-0.5 flex items-center justify-center gap-2 font-display text-sm font-bold tracking-widest text-rose-200 drop-shadow">
                <Skull size={14} /> {hud.boss.name.toUpperCase()}
              </div>
              <Bar value={hud.boss.hp} max={hud.boss.maxHp} from="#ff5a5a" to="#8a0e2a" h={14} />
            </div>
          )}

          {/* Right: loadout */}
          <div className="absolute right-2 top-[92px] flex max-w-[48vw] flex-col items-end gap-2.5 sm:right-3 sm:top-10">
            <div className="flex flex-wrap justify-end gap-2.5">
              {hud.weapons.map((w) => (
                <IconTile key={w.id} name={WEAPONS[w.id].icon} imgKey={w.id} color={WEAPONS[w.id].color2} size={52} level={w.level} />
              ))}
            </div>
            <div className="flex flex-wrap justify-end gap-2.5">
              {hud.passives.map((p) => (
                <IconTile key={p.id} name={PASSIVES[p.id].icon} color={PASSIVES[p.id].color} size={46} level={p.level} max={PASSIVES[p.id].max} />
              ))}
            </div>
          </div>

          {/* Pause / mute */}
          <div className="pointer-events-auto absolute bottom-3 left-3 flex gap-2">
            <button onClick={() => { pausedRef.current = true; setPaused(true); }} className="rounded-xl border border-white/20 bg-black/50 p-2.5 text-white hover:bg-white/15" aria-label="Pause"><Pause size={18} /></button>
            <button onClick={toggleMute} className="rounded-xl border border-white/20 bg-black/50 p-2.5 text-white hover:bg-white/15" aria-label="Mute">{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
          </div>

          {/* Ultimate */}
          <div className="pointer-events-auto absolute bottom-4 right-4 flex flex-col items-center sm:bottom-6 sm:right-8">
            {/* Dash */}
            <button
              onClick={() => { if (gameRef.current) gameRef.current.wantDash = true; }}
              className="mb-2 flex h-12 w-12 items-center justify-center rounded-full border-2 transition active:scale-95"
              style={{
                background: hud.dashCd <= 0 ? 'linear-gradient(180deg,#8a7bff,#4a35c8)' : 'rgba(20,12,40,0.85)',
                borderColor: hud.dashCd <= 0 ? '#c6b4ff' : 'rgba(255,255,255,0.25)',
                boxShadow: hud.dashCd <= 0 ? '0 0 18px rgba(140,110,255,0.6)' : undefined,
              }}
              aria-label="Dash"
            >
              <span className="font-display text-[11px] font-black tracking-wider text-white">
                {hud.dashCd <= 0 ? 'SHIFT' : `${hud.dashCd.toFixed(1)}s`}
              </span>
            </button>
            <button
              onClick={() => { if (gameRef.current) gameRef.current.wantUlt = true; }}
              className={`relative flex h-20 w-20 items-center justify-center rounded-full transition active:scale-95 sm:h-24 sm:w-24 ${ultReady ? 'animate-[ultpulse_1.2s_ease-in-out_infinite]' : ''}`}
              style={{
                background: ultReady
                  ? `radial-gradient(circle at 35% 30%, ${form.palette.accent}, ${form.palette.glow} 55%, #1a1030)`
                  : `conic-gradient(${form.palette.glow} ${ultPct * 360}deg, rgba(20,12,40,.9) 0deg)`,
                boxShadow: ultReady ? `0 0 28px ${form.palette.glow}, 0 0 0 3px #ffffff88` : '0 0 0 3px rgba(255,255,255,.25)',
              }}
              aria-label="Ultimate"
            >
              <div className="absolute inset-[5px] flex items-center justify-center rounded-full bg-[#120a24]/90">
                <Zap size={34} style={{ color: ultReady ? form.palette.accent : '#8b86a8', filter: ultReady ? `drop-shadow(0 0 8px ${form.palette.glow})` : undefined }} />
              </div>
            </button>
            <div className="mt-1 rounded-md bg-black/60 px-2 py-0.5 text-center font-display text-[11px] font-bold tracking-wide text-white">
              {hud.ultName} <span className="text-[#ffe27a]">{ultReady ? '· SPACE' : `· ${Math.ceil(hud.ultCd)}s`}</span>
            </div>
          </div>

          {/* Banner */}
          {banner && (
            <div key={banner.id} className="pointer-events-none absolute inset-x-0 top-[12%] z-20 flex flex-col items-center px-4 text-center animate-[bannerin_2.8s_ease-out_forwards]">
              <div className="max-w-[94%] truncate font-display text-lg font-black tracking-[0.06em] sm:text-3xl sm:tracking-[0.14em]" style={{ color: banner.color, textShadow: `0 0 24px ${banner.color}, 0 3px 0 #000` }}>{banner.title}</div>
              <div className="mt-0.5 font-display text-xs font-bold tracking-widest text-white/90 drop-shadow sm:text-sm">{banner.sub}</div>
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
                  <IconTile name={c.icon} imgKey={c.kind === 'weapon' ? c.id : undefined} color={c.color} size={58} />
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
