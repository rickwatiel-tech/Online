// Tiny synthesized sound-effect engine (no assets required)
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
let noiseBuf: AudioBuffer | null = null;
const last: Record<string, number> = {};

export function initAudio() {
  if (typeof window === 'undefined') return;
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.32;
      master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    /* ignore */
  }
}

export function setMuted(m: boolean) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.32;
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo = 0, delay = 0) {
  if (!ctx || !master || muted) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.03);
}

function noise(dur: number, vol: number, f0: number, f1: number, delay = 0, q = 0.8) {
  if (!ctx || !master || !noiseBuf || muted) return;
  const t0 = ctx.currentTime + delay;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t0);
  f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f);
  f.connect(g);
  g.connect(master);
  s.start(t0, Math.random() * 0.5);
  s.stop(t0 + dur + 0.03);
}

const MIN: Record<string, number> = {
  hit: 45, kill: 35, gem: 55, coin: 60, slash: 90, fire: 90, zap: 90, boom: 70, arrow: 70, holy: 120, ice: 120, dagger: 70, hurt: 150, pulse: 120, thud: 120, dash: 130, talk: 90,
};

export function sfx(name: string) {
  if (!ctx || muted) return;
  const now = performance.now();
  const gap = MIN[name] ?? 0;
  if (gap && now - (last[name] || 0) < gap) return;
  last[name] = now;
  switch (name) {
    case 'hit': tone(180 + Math.random() * 60, 0.06, 'square', 0.05, 90); break;
    case 'kill': tone(320, 0.09, 'triangle', 0.06, 120); break;
    case 'gem': tone(660 + Math.random() * 180, 0.08, 'sine', 0.05, 1100); break;
    case 'coin': tone(988, 0.07, 'square', 0.04); tone(1319, 0.1, 'square', 0.04, 0, 0.06); break;
    case 'slash': noise(0.16, 0.22, 3500, 700, 0, 1.2); break;
    case 'fire': noise(0.28, 0.2, 700, 220, 0, 0.7); tone(180, 0.2, 'sawtooth', 0.04, 70); break;
    case 'zap': tone(1200, 0.14, 'sawtooth', 0.07, 200); noise(0.12, 0.14, 5000, 1500); break;
    case 'boom': noise(0.45, 0.35, 600, 60, 0, 0.5); tone(90, 0.35, 'sine', 0.2, 35); break;
    case 'arrow': tone(900, 0.1, 'triangle', 0.06, 380); noise(0.07, 0.1, 4500, 2500); break;
    case 'dagger': noise(0.08, 0.12, 5200, 2500); break;
    case 'holy': tone(880, 0.35, 'sine', 0.06); tone(1320, 0.4, 'sine', 0.045, 0, 0.04); tone(1760, 0.4, 'sine', 0.03, 0, 0.08); break;
    case 'ice': tone(1500, 0.3, 'triangle', 0.05, 700); tone(2200, 0.25, 'sine', 0.03, 1200); break;
    case 'pulse': tone(300, 0.4, 'sine', 0.1, 120); break;
    case 'thud': tone(120, 0.3, 'sine', 0.22, 40); noise(0.25, 0.25, 500, 80); break;
    case 'hurt': tone(150, 0.22, 'sawtooth', 0.12, 60); break;
    case 'level': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.07, 0, i * 0.08)); break;
    case 'pick': tone(784, 0.1, 'triangle', 0.07); tone(1175, 0.18, 'triangle', 0.07, 0, 0.08); break;
    case 'ult': tone(120, 0.9, 'sawtooth', 0.1, 520); noise(0.8, 0.28, 300, 4000); tone(660, 0.6, 'sine', 0.06, 1320, 0.2); break;
    case 'boss': tone(70, 1.4, 'sawtooth', 0.14, 45); tone(105, 1.4, 'square', 0.06, 70); break;
    case 'win': [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.4, 'triangle', 0.08, 0, i * 0.12)); break;
    case 'lose': [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'sawtooth', 0.07, 0, i * 0.18)); break;
    case 'click': tone(520, 0.05, 'square', 0.04); break;
    case 'rebirth': [262, 330, 392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, 'triangle', 0.07, 0, i * 0.1)); noise(1.2, 0.18, 400, 6000); break;
    case 'dash': noise(0.14, 0.22, 2200, 500, 0, 1.1); tone(320, 0.12, 'triangle', 0.05, 140); break;
    case 'talk': tone(660, 0.05, 'triangle', 0.05); tone(880, 0.07, 'triangle', 0.05, 0, 0.05); break;
    default: break;
  }
}
