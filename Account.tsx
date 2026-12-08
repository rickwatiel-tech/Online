import { useState } from 'react';
import { Copy, Download, LogOut, Trash2, Upload, User, Volume2, VolumeX, X } from 'lucide-react';
import { accountInfo, exportCode, importCode } from '../game/auth';
import { SaveData } from '../game/meta';
import { Btn, Panel } from './kit';

interface Props {
  user: string;
  save: SaveData;
  onClose: () => void;
  onLogout: () => void;
  onDelete: () => void;
  onImport: (s: SaveData) => void;
  onToggleMute: () => void;
}

export function AccountModal({ user, save, onClose, onLogout, onDelete, onImport, onToggleMute }: Props) {
  const guest = user === 'guest';
  const info = guest ? null : accountInfo(user);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [confirmImp, setConfirmImp] = useState(false);
  const mine = exportCode(save);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(mine);
      setMsg({ ok: true, t: 'Save code copied to clipboard' });
    } catch {
      setMsg({ ok: false, t: 'Could not access clipboard — select the code and copy it manually' });
    }
  };
  const doImport = () => {
    const s = importCode(code);
    if (!s) { setMsg({ ok: false, t: 'That is not a valid save code' }); setConfirmImp(false); return; }
    if (!confirmImp) { setConfirmImp(true); setMsg({ ok: false, t: 'This replaces your current progress. Press Import again to confirm.' }); return; }
    onImport(s);
    setConfirmImp(false);
    setCode('');
    setMsg({ ok: true, t: 'Progress imported!' });
  };

  const stat = (k: string, v: string | number) => (
    <div className="rounded-lg bg-black/35 px-2 py-1.5 text-center ring-1 ring-white/10">
      <div className="text-[10px] uppercase tracking-wider text-slate-400">{k}</div>
      <div className="font-display text-base font-bold text-white">{v}</div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm">
      <Panel className="relative my-auto w-full max-w-md p-5">
        <button onClick={onClose} className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Close"><X size={18} /></button>
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-b from-[#ffe9a0] to-[#c27a10] text-[#2a1a00]"><User size={24} /></div>
          <div>
            <div className="font-display text-xl font-black text-white">{guest ? 'Guest' : user}</div>
            <div className="text-xs text-slate-400">{guest ? 'Progress is saved in this browser only' : `Member since ${new Date(info?.created ?? save.created).toLocaleDateString()}`}</div>
          </div>
        </div>
        <div className="mb-4 grid grid-cols-4 gap-1.5">
          {stat('Runs', save.runs)}
          {stat('Wins', save.wins)}
          {stat('Slain', save.totalKills)}
          {stat('Gear', save.inventory.length)}
        </div>
        {guest && (
          <div className="mb-4 rounded-lg bg-[#ffd54a]/10 p-2.5 text-xs leading-relaxed text-[#ffe9a0] ring-1 ring-[#ffd54a]/40">
            Create an account from the login screen to keep a named save slot. Your guest progress can be carried over.
          </div>
        )}
        <div className="mb-3">
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Export save code</span>
            <button onClick={copy} className="flex items-center gap-1 rounded-md bg-white/10 px-2 py-0.5 text-xs font-semibold text-white hover:bg-white/20"><Copy size={12} /> Copy</button>
          </div>
          <textarea readOnly value={mine} onFocus={(e) => e.currentTarget.select()} rows={2} className="w-full resize-none rounded-lg border border-white/15 bg-black/40 p-2 font-mono text-[10px] text-slate-300 outline-none" />
        </div>
        <div className="mb-3">
          <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">Import save code</div>
          <textarea value={code} onChange={(e) => { setCode(e.target.value); setConfirmImp(false); }} rows={2} placeholder="Paste a code starting with RS2." className="w-full resize-none rounded-lg border border-white/15 bg-black/40 p-2 font-mono text-[10px] text-white outline-none placeholder:text-slate-600 focus:border-[#ffd54a]/60" />
          <Btn size="sm" variant={confirmImp ? 'danger' : 'violet'} onClick={doImport} disabled={!code.trim()} className="mt-1.5"><Upload size={13} /> {confirmImp ? 'Confirm import' : 'Import'}</Btn>
        </div>
        {msg && <div className={`mb-3 rounded-lg p-2 text-center text-xs font-semibold ring-1 ${msg.ok ? 'bg-emerald-400/10 text-emerald-200 ring-emerald-300/30' : 'bg-rose-500/10 text-rose-200 ring-rose-400/30'}`}>{msg.t}</div>}
        <div className="flex flex-wrap gap-2">
          <Btn variant="ghost" size="sm" onClick={onToggleMute}>{save.muted ? <VolumeX size={14} /> : <Volume2 size={14} />} Sound {save.muted ? 'Off' : 'On'}</Btn>
          <Btn variant="ghost" size="sm" onClick={onLogout}><LogOut size={14} /> {guest ? 'Switch / Log in' : 'Log out'}</Btn>
          {!guest && (
            <Btn variant="danger" size="sm" onClick={() => (confirmDel ? onDelete() : setConfirmDel(true))}>
              <Trash2 size={14} /> {confirmDel ? 'Really delete?' : 'Delete account'}
            </Btn>
          )}
        </div>
        <div className="mt-3 flex items-center gap-1 text-[10px] text-slate-500"><Download size={11} /> Progress autosaves after every action and run.</div>
      </Panel>
    </div>
  );
}
