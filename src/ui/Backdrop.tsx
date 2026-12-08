import { useEffect, useRef } from 'react';
import { Game } from '../game/engine';
import { defaultSave } from '../game/meta';
import { render } from '../game/render';
import { FORMS } from '../game/data';
import { botInput } from '../game/bot';

// Attract-mode: a bot plays the real game behind the menus.
export function Backdrop({ className = '' }: { className?: string }) {
  const cvRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = cvRef.current!;
    const ctx = cv.getContext('2d')!;
    let W = 800, H = 600;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const resize = () => {
      const r = cv.parentElement!.getBoundingClientRect();
      W = Math.max(1, r.width);
      H = Math.max(1, r.height);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      cv.style.width = W + 'px';
      cv.style.height = H + 'px';
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv.parentElement!);
    const ids = Object.keys(FORMS);
    let idx = Math.floor(Math.random() * ids.length);
    let game: Game;
    const make = () => {
      game = new Game({ save: defaultSave(), formId: ids[idx % ids.length] });
      idx++;
      for (let i = 0; i < 30 * 70; i++) {
        botInput(game);
        game.player.hp = game.player.maxHp;
        game.update(1 / 30);
      }
    };
    make();
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      botInput(game);
      game.player.hp = game.player.maxHp;
      game.update(dt);
      if (game.time > 260 || game.state === 'ending') make();
      try {
        render(ctx, game, W, H, dpr, now / 1000);
      } catch {
        /* skip a bad frame */
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);
  return <canvas ref={cvRef} className={`absolute inset-0 block ${className}`} />;
}
