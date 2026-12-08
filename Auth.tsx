import { useState } from 'react';
import { LogIn, ShieldCheck, User, UserPlus } from 'lucide-react';
import { accountCount, createAccount, guestHasProgress, login } from '../game/auth';
import { Backdrop } from './Backdrop';
import { Btn, Panel } from './kit';

export function AuthScreen({ onEnter }: { onEnter: (user: string) => void }) {
  const [mode, setMode] = useState<'login' | 'create'>(accountCount() > 0 ? 'login' : 'create');
  const [name, setName] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [err, setErr] = useState('');
  const guestProg = guestHasProgress();
  const [importGuest, setImportGuest] = useState(true);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (mode === 'create') {
      if (pw !== pw2) { setErr('Passwords do not match'); return; }
      const r = createAccount(name, pw, guestProg && importGuest);
      if (!r.ok) setErr(r.error);
      else onEnter(r.user);
    } else {
      const r = login(name, pw);
      if (!r.ok) setErr(r.error);
      else onEnter(r.user);
    }
  };

  const input = 'w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-[#ffd54a]/70 focus:shadow-[0_0_0_3px_rgba(255,213,74,0.15)]';

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#07040f]">
      <Backdrop />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(7,4,15,0.3)_0%,rgba(7,4,15,0.85)_80%)]" />
      <div className="relative z-10 flex h-full flex-col items-center justify-center gap-4 overflow-y-auto px-4 py-6">
        <div className="text-center">
          <h1
            className="font-display text-4xl font-black tracking-[0.1em] sm:text-6xl"
            style={{ background: 'linear-gradient(180deg,#fff7d0 0%,#ffd54a 45%,#c27a10 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', filter: 'drop-shadow(0 0 20px rgba(255,190,60,.45)) drop-shadow(0 3px 0 rgba(60,30,0,.8))' }}
          >
            REBIRTH
          </h1>
          <div className="font-display text-lg font-black tracking-[0.5em] text-white sm:text-2xl">SURVIVORS</div>
        </div>
        <Panel className="w-full max-w-sm animate-[fadeup_.6s_ease-out] p-5">
          <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-black/40 p-1">
            {(['login', 'create'] as const).map((m) => (
              <button
                key={m}
                onClick={() => { setMode(m); setErr(''); }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-display text-sm font-bold transition ${mode === m ? 'bg-gradient-to-b from-[#ffe9a0] to-[#e0a020] text-[#2a1a00]' : 'text-slate-300 hover:bg-white/10'}`}
              >
                {m === 'login' ? <LogIn size={14} /> : <UserPlus size={14} />} {m === 'login' ? 'Log In' : 'Create Account'}
              </button>
            ))}
          </div>
          <form onSubmit={submit} className="flex flex-col gap-3">
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">Username</span>
              <input className={input} value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" placeholder="Hero name" maxLength={16} />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">Password</span>
              <input className={input} type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="••••••" />
            </label>
            {mode === 'create' && (
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">Confirm password</span>
                <input className={input} type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" placeholder="••••••" />
              </label>
            )}
            {mode === 'create' && guestProg && (
              <label className="flex cursor-pointer items-start gap-2 rounded-lg bg-emerald-400/10 p-2 text-xs text-emerald-200 ring-1 ring-emerald-300/30">
                <input type="checkbox" checked={importGuest} onChange={(e) => setImportGuest(e.target.checked)} className="mt-0.5 accent-emerald-400" />
                Bring my existing guest progress (gold, classes, gear) into this account
              </label>
            )}
            {err && <div className="rounded-lg bg-rose-500/15 p-2 text-center text-xs font-semibold text-rose-200 ring-1 ring-rose-400/30">{err}</div>}
            <Btn size="lg" className="w-full">
              {mode === 'login' ? <><LogIn size={18} /> Log In</> : <><UserPlus size={18} /> Create Account</>}
            </Btn>
          </form>
          <div className="my-3 flex items-center gap-2 text-[11px] text-slate-500"><div className="h-px flex-1 bg-white/10" />or<div className="h-px flex-1 bg-white/10" /></div>
          <Btn variant="ghost" className="w-full" onClick={() => onEnter('guest')}><User size={16} /> Play as Guest</Btn>
        </Panel>
        <div className="flex max-w-sm items-start gap-2 text-center text-[11px] leading-relaxed text-slate-400">
          <ShieldCheck size={14} className="mt-0.5 shrink-0 text-emerald-400" />
          <span>Accounts and progress are saved on this device. Use <b className="text-slate-300">Export Save Code</b> in the account menu to back up or move your hero.</span>
        </div>
      </div>
    </div>
  );
}
