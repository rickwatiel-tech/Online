import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Coins, Map as MapIcon, Recycle, ScrollText, Sparkles, User, Volume2, VolumeX, X } from 'lucide-react';
import { CLASSES, ENEMIES, FORMS } from '../game/data';
import { SaveData } from '../game/meta';
import { MAPS, MAP_ORDER, MapDef, mapMods } from '../game/maps';
import { Town, TownNpc } from '../game/town';
import { initAudio, sfx } from '../game/audio';
import { CharPreview } from './CharPreview';
import { Btn, Stars, fmtTime } from './kit';

interface Props {
  save: SaveData;
  mutate: <T,>(fn: (s: SaveData) => T) => T;
  onEmbark: (mapId: string) => void;
  onHall: () => void;
  onShop: () => void;
  onArmory: () => void;
  onTitle: () => void;
  onAccount: () => void;
  onToggleMute: () => void;
}

// ---------------------------------------------------------------- preparation screen
function MapCard({ map, stats, selected, firstClear, onPick }: {
  map: MapDef;
  stats: { wins: number; bestTime: number; bestKills: number };
  selected: boolean;
  firstClear: boolean;
  onPick: () => void;
}) {
  const mods = mapMods(map);
  return (
    <button
      onClick={() => { sfx('click'); onPick(); }}
      className={`group relative flex flex-col gap-2 overflow-hidden rounded-xl border p-3 text-left transition hover:-translate-y-0.5 ${selected ? 'bg-[#fff8e8]' : 'bg-white'}`}
      style={{
        borderColor: selected ? '#d8a838' : '#e2dcd0',
        boxShadow: selected ? '0 4px 14px rgba(216,168,56,.28)' : '0 1px 4px rgba(60,50,30,.08)',
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-display text-sm font-black text-[#2c261c]">{map.name}</div>
          <div className="text-[10px] italic text-[#8a7c64]">{map.tag}</div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Stars n={map.danger} max={4} size={11} />
          {firstClear && (
            <span className="rounded bg-[#e85028] px-1.5 py-0.5 text-[9px] font-black text-white shadow">FIRST CLEAR +400</span>
          )}
        </div>
      </div>
      <p className="text-[11px] leading-snug text-[#6c604c]">{map.desc}</p>
      <div className="flex flex-wrap gap-1">
        {mods.map((m) => (
          <span key={m} className="rounded-full border border-[#e2dcd0] bg-[#f6f2e8] px-1.5 py-0.5 text-[9px] font-bold text-[#7c6c4c]">{m}</span>
        ))}
      </div>
      <div className="mt-auto flex items-center gap-2.5 border-t border-[#eee8dc] pt-1.5 text-[9px] text-[#8a7c64]">
        <span>Victories <b className="text-[#2c261c]">{stats.wins}</b></span>
        <span>Best <b className="text-[#2c261c]">{stats.bestTime > 0 ? fmtTime(stats.bestTime) : '—'}</b></span>
        <span>Slain <b className="text-[#2c261c]">{stats.bestKills || '—'}</b></span>
      </div>
      {selected && (
        <div className="absolute right-2 top-2 rounded-full bg-[#d8a838] px-2 py-0.5 text-[9px] font-black text-white">SELECTED</div>
      )}
    </button>
  );
}

function MapSelect({ save, onClose, onEmbark }: {
  save: SaveData;
  onClose: () => void;
  onEmbark: (mapId: string) => void;
}) {
  const [pick, setPick] = useState(save.selectedMap);
  const map = MAPS[pick] ?? MAPS.forest;
  const form = FORMS[save.selected];
  const finalBoss = ENEMIES[map.bosses[map.bosses.length - 1][1]];
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm">
      <div className="relative my-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-[#d8d2c6] bg-[#f6f4ef] shadow-[0_18px_50px_rgba(0,0,0,.5)]">
        {/* header */}
        <div className="flex items-center justify-between border-b border-[#e4ddd0] px-5 py-3">
          <div>
            <div className="font-display text-lg font-black tracking-wide text-[#2c261c]">Preparation</div>
            <div className="text-xs text-[#8a7c64]">{form.name} · {map.name}</div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-[#a89878] hover:bg-[#e8e2d4] hover:text-[#2c261c]" aria-label="Close"><X size={18} /></button>
        </div>

        <div className="grid gap-4 p-5 sm:grid-cols-[210px_1fr]">
          {/* character card */}
          <div className="rounded-xl border border-[#e2dcd0] bg-white p-4 text-center shadow-sm">
            <div className="mx-auto mb-2 h-[120px] w-[92px] overflow-hidden rounded-lg border border-[#e8e2d4] bg-[#f0ece2]">
              <CharPreview formId={save.selected} size={116} scale={1.25} />
            </div>
            <div className="font-display text-base font-black text-[#2c261c]">{form.name}</div>
            <div className="text-[11px] text-[#8a7c64]">{CLASSES[form.cls].name}</div>
            <div className="mx-auto mt-1.5 w-fit rounded-full bg-[#e85028] px-2.5 py-0.5 text-[10px] font-black text-white">CLASS LEVEL {50 + (save.classes[form.cls]?.rebirths ?? 0) * 10}</div>
            <div className="mt-3 rounded-lg bg-[#f6f2e8] p-2 text-left">
              <div className="text-[9px] font-bold uppercase tracking-wider text-[#a89878]">Ultimate art</div>
              <div className="text-[11px] font-bold text-[#2c261c]">{CLASSES[form.cls].ult.name}</div>
              <div className="mt-1.5 text-[9px] font-bold uppercase tracking-wider text-[#a89878]">Form</div>
              <div className="text-[11px] text-[#6c604c]">{form.title}</div>
            </div>
          </div>

          {/* destinations */}
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#8a7c64]">Destination</div>
            <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
              {MAP_ORDER.map((id) => (
                <MapCard
                  key={id}
                  map={MAPS[id]}
                  stats={save.mapStats[id] ?? { wins: 0, bestTime: 0, bestKills: 0 }}
                  selected={pick === id}
                  firstClear={(save.mapStats[id]?.wins ?? 0) === 0}
                  onPick={() => setPick(id)}
                />
              ))}
            </div>
          </div>
        </div>

        {/* destination summary + actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e4ddd0] bg-white/70 px-5 py-3.5">
          <div>
            <div className="text-[9px] font-bold uppercase tracking-wider text-[#a89878]">Destination</div>
            <div className="font-display text-sm font-black text-[#2c261c]">{map.name} · MVP: {finalBoss.name}</div>
            <div className="mt-0.5 flex items-center gap-2">
              <span className="rounded bg-[#e85028] px-1.5 py-0.5 text-[9px] font-black text-white">DANGER {map.danger}</span>
              {(save.mapStats[pick]?.wins ?? 0) > 0 && <span className="rounded bg-[#3c9c50] px-1.5 py-0.5 text-[9px] font-black text-white">QUEST DONE</span>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Btn variant="ghost" onClick={onClose}>Back</Btn>
            <Btn size="lg" onClick={() => onEmbark(pick)}>
              <Sparkles size={17} /> To adventure!
            </Btn>
          </div>
        </div>
        <div className="pb-2 text-center text-[10px] text-[#a89878]">Enter: adventure · Esc: back</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- NPC dialog
function NpcDialog({ npc, onClose, onAction }: {
  npc: TownNpc;
  onClose: () => void;
  onAction: () => void;
}) {
  const action: Record<TownNpc['id'], { label: string; icon: ReactNode }> = {
    wayfinder: { label: 'Choose destination', icon: <MapIcon size={16} /> },
    quartermaster: { label: 'Browse blessings', icon: <Coins size={16} /> },
    armorer: { label: 'Open the armory', icon: <Sparkles size={16} /> },
    mentor: { label: 'Enter the Class Hall', icon: <ScrollText size={16} /> },
  };
  const a = action[npc.id];
  return (
    <div className="pointer-events-auto absolute inset-x-0 bottom-0 z-30 flex justify-center p-3 sm:bottom-4">
      <div className="w-full max-w-xl animate-[fadeup_.25s_ease-out] rounded-2xl border border-white/15 bg-[#140c28]/95 p-4 shadow-[0_12px_40px_rgba(0,0,0,.6)] backdrop-blur-sm">
        <div className="flex items-start gap-3">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-black/40">
            <CharPreview formId={npc.formId} size={64} scale={0.92} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-display text-base font-bold text-[#ffe9a0]">{npc.name}</div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">{npc.role}</div>
            <p className="mt-1.5 text-sm leading-snug text-slate-200">“{npc.greet}”</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Close"><X size={16} /></button>
        </div>
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          <Btn variant="ghost" size="sm" onClick={onClose}>Farewell</Btn>
          <Btn size="sm" onClick={onAction}>{a.icon} {a.label}</Btn>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- town view
export function TownView({ save, mutate, onEmbark, onHall, onShop, onArmory, onTitle, onAccount, onToggleMute }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const cvRef = useRef<HTMLCanvasElement>(null);
  const townRef = useRef<Town | null>(null);
  const nearRef = useRef<TownNpc | null>(null);
  const busyRef = useRef(false);
  const [near, setNear] = useState<TownNpc | null>(null);
  const [dialog, setDialog] = useState<TownNpc | null>(null);
  const [picking, setPicking] = useState(false);
  busyRef.current = !!dialog || picking;

  const talk = useCallback(() => {
    const n = nearRef.current;
    if (!n || busyRef.current) return;
    initAudio();
    sfx('talk');
    setDialog(n);
  }, []);

  const npcAction = useCallback((npc: TownNpc) => {
    setDialog(null);
    if (npc.id === 'wayfinder') setPicking(true);
    else if (npc.id === 'quartermaster') onShop();
    else if (npc.id === 'armorer') onArmory();
    else onHall();
  }, [onShop, onArmory, onHall]);

  const embark = useCallback((mapId: string) => {
    mutate((s) => { s.selectedMap = mapId; });
    setPicking(false);
    onEmbark(mapId);
  }, [mutate, onEmbark]);

  useEffect(() => {
    initAudio();
    let alive = true;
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

    const town = new Town('#7dff8a');
    town.formId = save.selected;
    townRef.current = town;

    const keys: Record<string, boolean> = {};
    const joy: { active: boolean; ox: number; oy: number; x: number; y: number; vx: number; vy: number; id: number } =
      { active: false, ox: 0, oy: 0, x: 0, y: 0, vx: 0, vy: 0, id: -1 };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if ((k === 'e' || k === 'enter' || k === ' ') && !e.repeat) talk();
      keys[k] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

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
      if (m > max) {
        dx = (dx / m) * max;
        dy = (dy / m) * max;
      }
      joy.x = joy.ox + dx;
      joy.y = joy.oy + dy;
      joy.vx = dx / max;
      joy.vy = dy / max;
      if (Math.hypot(joy.vx, joy.vy) < 0.15) {
        joy.vx = 0;
        joy.vy = 0;
      }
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
      if (ix === 0 && iy === 0) {
        ix = joy.vx;
        iy = joy.vy;
      }
      town.update(dt, ix, iy);
      if (town.nearNpc !== nearRef.current) {
        nearRef.current = town.nearNpc;
        if (alive) setNear(town.nearNpc);
      }
      try {
        town.render(ctx, W, H, dpr, now / 1000);
        if (joy.active) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.globalAlpha = 0.5;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(joy.ox, joy.oy, 54, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.2)';
          ctx.beginPath();
          ctx.arc(joy.ox, joy.oy, 54, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.beginPath();
          ctx.arc(joy.x, joy.y, 24, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      } catch {
        /* skip a bad frame */
      }
    };
    raf = requestAnimationFrame(loop);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      cv.removeEventListener('pointerdown', onPointerDown);
      cv.removeEventListener('pointermove', onPointerMove);
      cv.removeEventListener('pointerup', onPointerUp);
      cv.removeEventListener('pointercancel', onPointerUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const form = FORMS[save.selected];
  const dest = MAPS[save.selectedMap] ?? MAPS.forest;

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden bg-[#0e1c14] touch-none">
      <canvas ref={cvRef} className="absolute inset-0 block touch-none" />

      {/* top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 bg-gradient-to-b from-black/55 to-transparent p-2 sm:p-3">
        <div className="pointer-events-auto flex gap-2">
          <button onClick={onTitle} className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-black/50 px-2.5 py-2 text-sm font-semibold text-white hover:bg-white/15">
            <ArrowLeft size={16} /> <span className="hidden sm:inline">Title</span>
          </button>
          <button onClick={onAccount} className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-black/50 px-2.5 py-2 text-sm font-semibold text-white hover:bg-white/15">
            <User size={15} /> <span className="hidden sm:inline">Account</span>
          </button>
        </div>
        <div className="flex flex-col items-center gap-1">
          <div className="rounded-xl border border-[#ffd54a]/40 bg-black/55 px-3 py-1 font-display text-sm font-bold tracking-wide text-[#ffe9a0]">
            HAVENFALL TOWN
          </div>
          <div className="rounded-full bg-black/45 px-2.5 py-0.5 text-[10px] text-slate-300">
            Destination: <span style={{ color: dest.accent }}>{dest.name}</span> · {form.name}
          </div>
        </div>
        <div className="pointer-events-auto flex gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-[#ffd54a]/40 bg-black/55 px-2.5 py-2 font-bold text-[#ffd54a]">
            <Coins size={15} /> {save.gold}
          </div>
          <div className="hidden items-center gap-1.5 rounded-xl border border-white/20 bg-black/55 px-2.5 py-2 font-bold text-sky-200 sm:flex">
            <Recycle size={15} /> {save.scrap}
          </div>
          <button onClick={onToggleMute} className="rounded-xl border border-white/20 bg-black/50 p-2 text-white hover:bg-white/15" aria-label="Toggle sound">
            {save.muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
        </div>
      </div>

      {/* interact prompt / button */}
      {!dialog && !picking && (
        <div className="absolute bottom-5 right-4 flex flex-col items-center gap-2">
          {near && (
            <button
              onClick={talk}
              className="flex h-16 w-16 animate-[ultpulse_1.4s_ease-in-out_infinite] flex-col items-center justify-center rounded-full border-2 border-[#ffe9a0]/80 bg-gradient-to-b from-[#ffd54a] to-[#c27a10] text-[#2a1a00] shadow-[0_0_24px_rgba(255,210,74,.5)] active:scale-95"
              aria-label="Talk"
            >
              <span className="font-display text-lg font-black leading-none">E</span>
              <span className="text-[9px] font-black uppercase tracking-wider">Talk</span>
            </button>
          )}
          <div className="rounded-full bg-black/55 px-3 py-1 text-[10px] text-slate-300">
            {near ? `Talk to ${near.name}` : 'Walk with WASD / arrows / drag'}
          </div>
        </div>
      )}

      {/* NPC dialog */}
      {dialog && <NpcDialog npc={dialog} onClose={() => setDialog(null)} onAction={() => npcAction(dialog)} />}

      {/* map select */}
      {picking && <MapSelect save={save} onClose={() => setPicking(false)} onEmbark={embark} />}
    </div>
  );
}
