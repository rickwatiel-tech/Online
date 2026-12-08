import type { ReactNode } from 'react';
import { sfx } from '../game/audio';

export function Btn({
  children, onClick, variant = 'gold', disabled, className = '', size = 'md',
}: {
  children: ReactNode; onClick?: () => void; variant?: 'gold' | 'ghost' | 'danger' | 'violet'; disabled?: boolean; className?: string; size?: 'sm' | 'md' | 'lg';
}) {
  const base = 'relative inline-flex items-center justify-center gap-2 rounded-xl font-display font-bold tracking-wide transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 select-none';
  const sz = size === 'lg' ? 'px-8 py-3.5 text-lg' : size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-5 py-2.5 text-sm';
  const v =
    variant === 'gold'
      ? 'text-[#2a1a00] bg-gradient-to-b from-[#ffe9a0] via-[#f2b83c] to-[#c27a10] border border-[#ffe9a0]/70 shadow-[0_4px_0_#7a4a08,0_8px_24px_rgba(242,184,60,.35)] hover:brightness-110 enabled:hover:-translate-y-px'
      : variant === 'violet'
      ? 'text-white bg-gradient-to-b from-[#9b7bff] to-[#5a35c8] border border-[#c6b4ff]/60 shadow-[0_4px_0_#2c1a78,0_8px_24px_rgba(120,90,255,.35)] hover:brightness-110'
      : variant === 'danger'
      ? 'text-white bg-gradient-to-b from-[#ff6b6b] to-[#b01e3a] border border-[#ffb0b0]/50 shadow-[0_4px_0_#5a0c1c] hover:brightness-110'
      : 'text-[#e8e4f4] bg-white/5 border border-white/20 hover:bg-white/10';
  return (
    <button
      disabled={disabled}
      onClick={() => {
        sfx('click');
        onClick?.();
      }}
      className={`${base} ${sz} ${v} ${className}`}
    >
      {children}
    </button>
  );
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`panel ${className}`}>{children}</div>;
}

export function Bar({ value, max, from, to, h = 10, className = '' }: { value: number; max: number; from: string; to: string; h?: number; className?: string }) {
  const p = Math.max(0, Math.min(1, value / Math.max(1, max)));
  return (
    <div className={`overflow-hidden rounded-full bg-black/55 ring-1 ring-white/15 ${className}`} style={{ height: h }}>
      <div className="h-full rounded-full transition-[width] duration-150" style={{ width: `${p * 100}%`, background: `linear-gradient(90deg, ${from}, ${to})`, boxShadow: `0 0 10px ${to}88` }} />
    </div>
  );
}

export function fmtTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

export function Stars({ n, max = 5, size = 14 }: { n: number; max?: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5">
      {Array.from({ length: max }).map((_, i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" fill={i < n ? '#ffd54a' : 'rgba(255,255,255,0.12)'} stroke={i < n ? '#a8760a' : 'rgba(255,255,255,0.2)'} strokeWidth="1.5">
          <path d="M12 2l3 7 7.5.6-5.7 5 1.8 7.4L12 18l-6.6 4 1.8-7.4-5.7-5L9 9z" />
        </svg>
      ))}
    </span>
  );
}
