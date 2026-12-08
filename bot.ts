// Simple autopilot used for the animated menu backdrop
import { Game } from './engine';

export function botInput(g: Game) {
  const P = g.player;
  let fx = 0, fy = 0;
  for (const e of g.enemies) {
    const dx = P.x - e.x, dy = P.y - e.y;
    const d2 = dx * dx + dy * dy + 1;
    if (d2 < 110 * 110) {
      fx += (dx / d2) * 2500;
      fy += (dy / d2) * 2500;
    }
  }
  for (const pk of g.pickups) {
    const dx = pk.x - P.x, dy = pk.y - P.y;
    const d = Math.hypot(dx, dy);
    if (d < 320 && d > 1 && pk.kind !== 'bomb') {
      fx += (dx / d) * 0.35;
      fy += (dy / d) * 0.35;
    }
  }
  fx += Math.cos(g.time * 0.3) * 0.3;
  fy += Math.sin(g.time * 0.3) * 0.3;
  if (g.boss) {
    const dx = g.boss.x - P.x, dy = g.boss.y - P.y;
    const d = Math.hypot(dx, dy);
    if (d > 200) { fx += (dx / d) * 1.2; fy += (dy / d) * 1.2; }
  }
  g.input.x = fx;
  g.input.y = fy;
  if (g.ultCd <= 0 && g.enemies.length > 18) g.wantUlt = true;
  if (g.state === 'levelup') g.choose(Math.floor(Math.random() * g.choices.length));
}
