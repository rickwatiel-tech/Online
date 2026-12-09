import { useState, type ReactNode } from 'react';
import { Item, MAX_ITEM_LEVEL, RARITIES, SLOT_INFO, STAT_INFO, StatKey, fmtStat, itemClasses, itemPower, statValue } from '../game/gear';
import { gearIconFile } from '../game/art-assets';
import { GameIcon } from './icons';

export function ItemTile({
  item, size = 52, selected, onClick, badge, title,
}: { item: Item; size?: number; selected?: boolean; onClick?: () => void; badge?: ReactNode; title?: string }) {
  const r = RARITIES[item.rarity];
  const [imgFail, setImgFail] = useState(false);
  const artFile = imgFail ? null : gearIconFile(item.base, item.rarity);
  const style = {
    width: size,
    height: size,
    background: `radial-gradient(circle at 30% 25%, ${r.color}55, ${r.color}14 70%), linear-gradient(160deg,#241a44,#120c26)`,
    border: `2px solid ${selected ? '#ffffff' : r.color + 'bb'}`,
    boxShadow: `0 0 ${6 + item.rarity * 4}px ${r.color}${item.rarity >= 3 ? '99' : '44'}${selected ? ', 0 0 0 2px #ffffff55' : ''}`,
  };
  const inner = (
    <>
      {artFile ? (
        <img
          src={`assets/${artFile}`}
          alt=""
          draggable={false}
          className="h-full w-full object-contain p-[3px]"
          onError={() => setImgFail(true)}
        />
      ) : (
        <GameIcon name={item.icon} size={Math.round(size * 0.5)} style={{ color: r.color, filter: `drop-shadow(0 0 4px ${r.color})` }} />
      )}
      {item.level > 0 && (
        <span className="absolute -right-1 -top-1 rounded-md bg-[#0c0818] px-1 text-[10px] font-black leading-4 text-white" style={{ border: `1px solid ${r.color}` }}>
          +{item.level}
        </span>
      )}
      {badge && <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[#ffd54a] px-1 text-[9px] font-black leading-[14px] text-[#3a2400]">{badge}</span>}
    </>
  );
  const cls = 'relative flex shrink-0 items-center justify-center rounded-xl transition';
  if (!onClick) return <div className={cls} style={style} title={title ?? `${item.name} (${r.name})`}>{inner}</div>;
  return (
    <button type="button" onClick={onClick} className={`${cls} hover:brightness-125 active:scale-95`} style={style} title={title ?? item.name}>
      {inner}
    </button>
  );
}

export function RarityTag({ rarity }: { rarity: number }) {
  const r = RARITIES[rarity];
  return (
    <span className="rounded px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider" style={{ background: r.color + '33', color: r.color, border: `1px solid ${r.color}88` }}>
      {r.name}
    </span>
  );
}

function sumMap(it: Item): Partial<Record<StatKey, number>> {
  const m: Partial<Record<StatKey, number>> = {};
  for (const st of it.stats) m[st.k] = (m[st.k] || 0) + statValue(it, st);
  return m;
}

export function ItemStats({ item, compareTo }: { item: Item; compareTo?: Item | null }) {
  const r = RARITIES[item.rarity];
  const cmp = compareTo && compareTo.id !== item.id ? sumMap(compareTo) : null;
  const mine = sumMap(item);
  const keys = cmp ? Array.from(new Set([...Object.keys(mine), ...Object.keys(cmp)])) as StatKey[] : [];
  return (
    <div className="flex flex-col gap-1">
      {item.stats.map((st, i) => (
        <div key={st.k} className="flex items-center justify-between rounded-lg bg-black/30 px-2.5 py-1 text-sm">
          <span className="text-slate-300">
            {i === 0 && <span style={{ color: r.color }}>★ </span>}
            {STAT_INFO[st.k].label}
          </span>
          <span className="font-bold" style={{ color: i === 0 ? r.color : '#ffffff' }}>{fmtStat(st.k, statValue(item, st))}</span>
        </div>
      ))}
      {cmp && (
        <div className="mt-1 rounded-lg border border-white/10 bg-black/25 p-2">
          <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Compared to equipped · power {itemPower(item)} vs {itemPower(compareTo!)}</div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs">
            {keys.map((k) => {
              const delta = (mine[k] || 0) - (cmp[k] || 0);
              if (Math.abs(delta) < 1e-9) return null;
              return (
                <div key={k} className="flex justify-between">
                  <span className="text-slate-400">{STAT_INFO[k].label}</span>
                  <span className={delta > 0 ? 'font-bold text-emerald-300' : 'font-bold text-rose-300'}>
                    {delta > 0 ? '▲' : '▼'} {fmtStat(k, Math.abs(delta)).replace('+', '')}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function ItemHeader({ item }: { item: Item }) {
  const r = RARITIES[item.rarity];
  const classes = itemClasses(item);
  return (
    <div className="flex items-center gap-3">
      <ItemTile item={item} size={60} />
      <div className="min-w-0">
        <div className="font-display text-base font-bold leading-tight" style={{ color: r.color }}>{item.name}</div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <RarityTag rarity={item.rarity} />
          <span className="text-[11px] uppercase tracking-wider text-slate-400">{SLOT_INFO[item.slot].name}</span>
          <span className="text-[11px] font-bold text-slate-300">Lv {item.level}/{MAX_ITEM_LEVEL}</span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1">
          <span className="text-[10px] uppercase tracking-wider text-slate-500">Classes:</span>
          {classes.map((c) => (
            <span key={c} className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold capitalize text-slate-200">{c}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
