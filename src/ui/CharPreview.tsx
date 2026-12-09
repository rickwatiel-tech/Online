import { useEffect, useRef } from 'react';
import { FORMS } from '../game/data';
import { drawGlow } from '../game/art';
import { art } from '../game/art-assets';
import { drawCharacter } from '../game/chars';

export function CharPreview({
  formId, size = 160, moving = false, locked = false, className = '', scale, weaponBase, worn,
}: { formId: string; size?: number; moving?: boolean; locked?: boolean; className?: string; scale?: number; weaponBase?: string | null; worn?: Partial<Record<'helm' | 'armor' | 'boots' | 'trinket', string | null>> }) {
  const wornKey = worn ? Object.values(worn).join('|') : '';
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = size * dpr;
    c.height = size * dpr;
    const ctx = c.getContext('2d')!;
    const form = FORMS[formId];
    const sc = scale ?? size * 0.0118;
    let raf = 0;
    const t0 = performance.now() + Math.random() * 3000;
    const loop = (now: number) => {
      const t = (now - t0) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.save();
      ctx.translate(size / 2, size * 0.86);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, form.palette.glow, 0, -size * 0.3, size * 0.5, 0.22);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.ellipse(0, 2, size * 0.2, size * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();
      const cast = Math.pow(Math.max(0, Math.sin(t * 1.4)), 10);
      drawCharacter(ctx, form, t, {
        moving, face: 1, cast, scale: sc,
        weapon: weaponBase ? art('held_' + weaponBase) : null, weaponBase,
        worn: {
          helm: worn?.helm ? art(worn.helm) : null,
          armor: worn?.armor ? art(worn.armor) : null,
          boots: worn?.boots ? art(worn.boots) : null,
          trinket: worn?.trinket ? art(worn.trinket) : null,
        },
      });
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [formId, size, moving, scale, weaponBase, wornKey]);
  return (
    <canvas
      ref={ref}
      className={className}
      style={{ width: size, height: size, filter: locked ? 'brightness(0.35) saturate(0.3)' : undefined }}
    />
  );
}
