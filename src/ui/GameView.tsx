import { useEffect, useRef, useState } from 'react';
import { Backpack, Coins, Play, Skull, Volume2, VolumeX } from 'lucide-react';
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
          {/* Top-left: system chat box */}
          <div className="absolute left-2 top-2 hidden w-[252px] rounded-[3px] border border-white/15 bg-black/45 px-2 py-1.5 shadow-[inset_0_0_8px_rgba(0,0,0,.5)] sm:block">
            {hud.log.length === 0 && <div className="font-display text-[10px] italic text-white/45">— system —</div>}
            {hud.log.map((m) => (
              <div key={m.id} className="truncate font-display text-[10px] leading-[1.5] drop-shadow-[0_1px_2px_rgba(0,0,0,.9)]" style={{ color: m.color }}>
                {m.text}
              </div>
            ))}
          </div>

          {/* Top-center: timer */}
          <div className="absolute left-1/2 top-3 -translate-x-1/2 text-center">
            <div className="font-display text-2xl font-black tracking-wider text-white drop-shadow-[0_2px_8px_rgba(0,0,0,.9)] sm:text-3xl">{fmtTime(hud.time)}</div>
            <div className="mt-0.5 inline-block rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-bold tracking-wider" style={{ color: map.accent, border: `1px solid ${map.accent}55` }}>
              {map.name.toUpperCase()}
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

          {/* Top-right: framed minimap */}
          <div className="absolute right-2 top-2 h-[118px] w-[118px] rounded-[3px] border-2 border-[#7c8494] bg-[#0c0f14] shadow-[0_3px_12px_rgba(0,0,0,.7)] sm:h-[136px] sm:w-[136px]">
            <div className="absolute inset-[3px] overflow-hidden rounded-[2px] bg-[#1c2416]">
              <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'radial-gradient(circle at 30% 40%, #2e3c22 0%, transparent 55%), radial-gradient(circle at 75% 70%, #2a3620 0%, transparent 50%)' }} />
              {hud.minimap.map((b, i) => {
                const player = hud.minimap[0];
                const R = 660;
                const dx = (b.x - player.x) / R, dy = (b.y - player.y) / R;
                if (Math.abs(dx) > 1.02 || Math.abs(dy) > 1.02) return null;
                const left = 50 + dx * 50, top = 50 + dy * 50;
                if (b.kind === 'player') {
                  return <div key={i} className="absolute h-[6px] w-[6px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_6px_#fff]" style={{ left: left + '%', top: top + '%' }} />;
                }
                const cls = b.kind === 'boss'
                  ? 'h-[8px] w-[8px] rounded-full bg-[#ff4a5a] shadow-[0_0_6px_#ff4a5a]'
                  : b.kind === 'elite'
                    ? 'h-[5px] w-[5px] rounded-full bg-[#ff9a2e] shadow-[0_0_5px_#ff9a2e]'
                    : 'h-[3.5px] w-[3.5px] rounded-full bg-[#ffe27a]';
                return <div key={i} className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${cls}`} style={{ left: left + '%', top: top + '%' }} />;
              })}
            </div>
            <div className="absolute inset-x-0 bottom-0 truncate bg-black/70 px-1 py-[1px] text-center font-display text-[8px] font-bold tracking-wider text-[#c8d0dc]">{map.name}</div>
          </div>

          {/* Bottom: classic ornate RPG HUD bar */}
          <div className="pointer-events-auto absolute inset-x-0 bottom-0 h-[104px]" style={{ background: 'linear-gradient(180deg,#2b3340 0%,#1b222c 46%,#0c1016 100%)', borderTop: '3px solid #6b7484', boxShadow: '0 -8px 24px rgba(0,0,0,.7), inset 0 1px 0 rgba(190,205,225,.25)' }}>
            {/* metallic bevel trim */}
            <div className="pointer-events-none absolute inset-x-0 top-[5px] h-px bg-[#8a94a4]/50" />
            <div className="pointer-events-none absolute inset-x-0 top-[7px] h-px bg-black/50" />
            <div className="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-gradient-to-r from-[#8a94a4]/40 to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-[3px] bg-gradient-to-l from-[#8a94a4]/40 to-transparent" />

            <div className="relative flex h-full items-center gap-2 px-2 sm:gap-3 sm:px-3">
              {/* HP + SP orbs */}
              <div className="flex shrink-0 items-center gap-1.5">
                <Orb pct={hud.hp / hud.maxHp} color="#d8283c" glow="#ff5a6a" label="HP" value={`${Math.ceil(hud.hp)}/${Math.round(hud.maxHp)}`} />
                <Orb pct={ultPct} color="#2466c8" glow="#5aa8ff" label="SP" value={ultReady ? 'MAX' : `${Math.ceil(hud.ultCd)}s`} />
              </div>

              {/* portrait + level */}
              <div className="relative hidden h-[62px] w-[52px] shrink-0 rounded-[3px] border-2 border-[#5a6474] bg-[#10141c] sm:block">
                <div className="absolute inset-[2px] overflow-hidden rounded-[2px]">
                  <CharPreview formId={formId} size={48} scale={0.72} />
                </div>
                <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-[2px] border border-[#7c8494] bg-[#141a22] px-1.5 font-display text-[9px] font-black text-[#ffe27a]">LV {hud.level}</div>
              </div>

              {/* skill grid + exp bar */}
              <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <div className="flex items-center gap-1">
                  <SkillSlot name="zap" color={form.palette.glow} size={44} cdText={ultReady ? '' : `${Math.ceil(hud.ultCd)}`} ready={ultReady} label={hud.ultName} hotkey="SPC" onClick={() => { if (gameRef.current) gameRef.current.wantUlt = true; }} />
                  <SkillSlot name="wind" color="#8a7bff" size={44} cdText={hud.dashCd > 0 ? `${Math.ceil(hud.dashCd)}` : ''} label="Dash" hotkey="SFT" onClick={() => { if (gameRef.current) gameRef.current.wantDash = true; }} />
                  <div className="mx-0.5 h-[38px] w-px bg-[#4a5462]" />
                  {hud.weapons.map((w) => (
                    <SkillSlot key={w.id} name={WEAPONS[w.id].icon} color={WEAPONS[w.id].color2} size={44} level={w.level} label={WEAPONS[w.id].name} />
                  ))}
                  {[...Array(Math.max(0, 8 - hud.weapons.length - 2))].map((_, i) => <EmptySlot key={'e' + i} size={44} />)}
                </div>
                <div className="flex items-center gap-1">
                  {hud.passives.map((p) => (
                    <SkillSlot key={p.id} name={PASSIVES[p.id].icon} color={PASSIVES[p.id].color} size={32} level={p.level} label={PASSIVES[p.id].name} />
                  ))}
                  {[...Array(Math.max(0, 10 - hud.passives.length))].map((_, i) => <EmptySlot key={'p' + i} size={32} />)}
                </div>
                {/* EXP bar */}
                <div className="flex w-full max-w-[520px] items-center gap-1.5">
                  <div className="flex-1 overflow-hidden rounded-[2px] border border-[#4a5462] bg-[#0a0d12]">
                    <div className="h-[9px] transition-[width] duration-200" style={{ width: `${Math.min(100, (hud.xp / hud.xpNext) * 100)}%`, background: 'linear-gradient(180deg,#ffe27a,#c8901e)', boxShadow: '0 0 6px rgba(255,210,90,.5)' }} />
                  </div>
                  <span className="w-[46px] shrink-0 font-display text-[9px] font-bold text-[#ffd54a]">{Math.floor((hud.xp / hud.xpNext) * 100)}% EXP</span>
                </div>
              </div>

              {/* info plaque + menu buttons */}
              <div className="flex shrink-0 items-center gap-2">
                <div className="hidden flex-col gap-0.5 rounded-[3px] border border-[#4a5462] bg-black/35 px-2 py-1 font-display text-[10px] font-bold leading-tight md:flex">
                  <span className="flex items-center gap-1 text-[#ffd54a]"><Coins size={11} /> {hud.gold} z</span>
                  <span className="flex items-center gap-1 text-slate-200"><Skull size={11} /> {hud.kills}</span>
                  <span className="flex items-center gap-1 text-sky-200"><Backpack size={11} /> {hud.loot}</span>
                </div>
                <div className="flex flex-col gap-1">
                  <button onClick={() => { pausedRef.current = true; setPaused(true); }} className="rounded-[3px] border border-[#5a6474] bg-[#202834] px-2 py-1 font-display text-[9px] font-bold tracking-wide text-[#c8d0dc] hover:bg-[#2a3442]" aria-label="Pause">MENU</button>
                  <button onClick={toggleMute} className="rounded-[3px] border border-[#5a6474] bg-[#202834] px-2 py-1 font-display text-[9px] font-bold tracking-wide text-[#c8d0dc] hover:bg-[#2a3442]" aria-label="Mute">{muted ? 'MUTE' : 'SND'}</button>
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

/** Glossy liquid-filled resource orb (HP red / SP blue) — classic RPG HUD. */
function Orb({ pct, color, glow, label, value }: { pct: number; color: string; glow: string; label: string; value: string }) {
  const p = Math.max(0, Math.min(1, pct));
  return (
    <div className="relative h-[58px] w-[58px] shrink-0 sm:h-[66px] sm:w-[66px]">
      <div className="absolute inset-0 rounded-full" style={{ boxShadow: `0 0 ${8 + p * 12}px ${glow}${p > 0.15 ? '77' : '22'}` }} />
      <div className="absolute inset-[2px] overflow-hidden rounded-full border-2 border-[#5a6474] bg-[#0e1218] shadow-[inset_0_0_12px_rgba(0,0,0,.9)]">
        <div
          className="absolute inset-x-0 bottom-0 transition-[height] duration-200"
          style={{ height: `${p * 100}%`, background: `linear-gradient(180deg, ${glow}, ${color} 55%, ${color})`, boxShadow: `0 0 10px ${color}` }}
        >
          <div className="absolute inset-x-0 top-0 h-[3px] bg-white/40" />
        </div>
        <div className="absolute left-2.5 top-1.5 h-2.5 w-5 rounded-full bg-white/25 blur-[2px]" />
      </div>
      <div className="absolute inset-x-0 top-1 text-center font-display text-[8px] font-black tracking-[0.15em] text-white/85 drop-shadow-[0_1px_2px_rgba(0,0,0,.9)]">{label}</div>
      <div className="absolute inset-x-0 bottom-0.5 text-center font-display text-[8px] font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,.9)]">{value}</div>
    </div>
  );
}

/** Square beveled skill slot with cooldown number — classic hotbar look. */
function SkillSlot({ name, color, size = 44, cdText = '', ready = false, level, label, hotkey, onClick }: {
  name: string; color: string; size?: number; cdText?: string; ready?: boolean; level?: number; label?: string; hotkey?: string; onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      title={label}
      className={`relative shrink-0 rounded-[3px] border transition active:scale-95 ${onClick ? 'cursor-pointer' : 'cursor-default'}`}
      style={{
        width: size, height: size,
        borderColor: ready ? '#ffd54a' : '#5a6474',
        background: 'linear-gradient(180deg,#141a24,#0b0f16)',
        boxShadow: ready ? '0 0 10px rgba(255,213,74,.55), inset 0 0 6px rgba(0,0,0,.8)' : 'inset 0 1px 0 rgba(170,190,215,.18), inset 0 0 6px rgba(0,0,0,.8)',
      }}
    >
      <div className="absolute inset-[2px] flex items-center justify-center overflow-hidden rounded-[2px]">
        <IconTile name={name} color={color} size={size - 10} level={level} />
      </div>
      {cdText && <div className="absolute inset-0 flex items-center justify-center rounded-[3px] bg-black/60 font-display text-[13px] font-black text-white/95 drop-shadow">{cdText}</div>}
      {hotkey && <div className="absolute bottom-0 right-[2px] font-display text-[7px] font-bold text-white/60">{hotkey}</div>}
      {level !== undefined && <div className="absolute bottom-0 left-[2px] font-display text-[7px] font-black text-[#ffe27a]">{level}</div>}
    </button>
  );
}

/** Empty dark slot to fill out the hotbar grid. */
function EmptySlot({ size = 44 }: { size?: number }) {
  return (
    <div
      className="shrink-0 rounded-[3px] border"
      style={{
        width: size, height: size,
        borderColor: '#3a4452',
        background: 'linear-gradient(180deg,#0e1218,#090c11)',
        boxShadow: 'inset 0 1px 0 rgba(140,160,185,.1), inset 0 0 6px rgba(0,0,0,.8)',
      }}
    />
  );
}
