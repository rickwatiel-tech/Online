import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowUp, Check, Coins, Recycle, Trash2 } from 'lucide-react';
import { BaseClassId, CLASSES, CLASS_ORDER, FORMS } from '../game/data';
import { INV_CAP, SaveData, equipItem, equippedBy, equippedItems, findItem, salvageItem, salvageMany, unequipSlot, upgradeItem } from '../game/meta';
import {
  Item, MAX_ITEM_LEVEL, RARITIES, SLOTS, SLOT_INFO, STAT_INFO, Slot, aggregateGear, canEquip, fmtStat, itemClasses, itemPower, salvageValue, upgradeCost,
} from '../game/gear';
import { sfx } from '../game/audio';
import { Btn, Panel } from './kit';
import { CharPreview } from './CharPreview';
import { GameIcon } from './icons';
import { ItemHeader, ItemStats, ItemTile } from './ItemUI';

interface Props {
  save: SaveData;
  mutate: <T,>(fn: (s: SaveData) => T) => T;
  onBack: () => void;
}

export function Armory({ save, mutate, onBack }: Props) {
  const [cls, setCls] = useState<BaseClassId>(FORMS[save.selected]?.cls ?? 'squire');
  const [selId, setSelId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Slot | 'all'>('all');
  const [sort, setSort] = useState<'rarity' | 'level' | 'new'>('rarity');
  const [confirm, setConfirm] = useState<string | null>(null);
  const [note, setNote] = useState<string>('');

  const cp = save.classes[cls];
  const topForm = cls;
  const gear = useMemo(() => aggregateGear(equippedItems(save, cls)), [save, cls]);
  const sel = selId ? findItem(save, selId) ?? null : null;

  const list = useMemo(() => {
    const l = save.inventory.filter((i) => filter === 'all' || i.slot === filter);
    l.sort((a, b) => {
      if (sort === 'new') return b.found - a.found;
      if (sort === 'level') return b.level - a.level || b.rarity - a.rarity;
      return b.rarity - a.rarity || b.level - a.level || itemPower(b) - itemPower(a);
    });
    return l;
  }, [save.inventory, filter, sort]);

  const owner = sel ? equippedBy(save, sel.id) : null;
  const curInSlot = sel && cp.equip[sel.slot] ? findItem(save, cp.equip[sel.slot]!) : null;
  const cost = sel ? upgradeCost(sel) : null;
  const canUp = !!(sel && cost && save.gold >= cost.gold && save.scrap >= cost.scrap);

  const flash = (m: string) => {
    setNote(m);
    window.setTimeout(() => setNote(''), 2600);
  };

  const doEquip = (it: Item) => {
    if (!canEquip(it, cls)) {
      flash(`${CLASSES[cls].name} cannot equip ${it.base.toLowerCase()}s — only ${itemClasses(it).map((c) => CLASSES[c].name).join(', ')}`);
      sfx('hurt');
      return;
    }
    if (mutate((s) => equipItem(s, cls, it.id))) sfx('pick');
  };
  const doUnequip = (slot: Slot) => {
    mutate((s) => unequipSlot(s, cls, slot));
    sfx('click');
  };
  const doUpgrade = (it: Item) => {
    if (mutate((s) => upgradeItem(s, it.id))) sfx('rebirth');
  };
  const doSalvage = (it: Item) => {
    if (it.rarity >= 2 && confirm !== it.id) {
      setConfirm(it.id);
      return;
    }
    const v = mutate((s) => salvageItem(s, it.id));
    setConfirm(null);
    setSelId(null);
    flash(`Salvaged ${it.name} for ${v} scrap`);
    sfx('click');
  };
  const doBulk = (maxR: number) => {
    const r = mutate((s) => salvageMany(s, maxR));
    setSelId(null);
    flash(r.count ? `Salvaged ${r.count} items for ${r.scrap} scrap` : 'Nothing to salvage');
    sfx('click');
  };

  const bonusLines = Object.entries(gear).filter(([, v]) => v > 0) as [keyof typeof gear, number][];

  return (
    <div className="relative h-full overflow-y-auto bg-[radial-gradient(ellipse_at_top,#2a1a5e_0%,#0d0820_55%,#07040f_100%)]">
      <div className="mx-auto max-w-7xl p-3 sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <Btn variant="ghost" size="sm" onClick={onBack}><ArrowLeft size={16} /> Back</Btn>
          <div className="text-center">
            <h2 className="font-display text-2xl font-black tracking-[0.2em] text-[#ffe9a0] sm:text-3xl">ARMORY</h2>
            <div className="text-xs text-slate-400">Monsters drop gear · equip it · upgrade it with gold & scrap</div>
          </div>
          <div className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-[#ffd54a]/40 bg-black/40 px-3 py-1 text-sm font-bold text-[#ffd54a]"><Coins size={15} /> {save.gold}</div>
            <div className="flex items-center gap-1.5 rounded-xl border border-sky-300/40 bg-black/40 px-3 py-1 text-sm font-bold text-sky-200"><Recycle size={15} /> {save.scrap}</div>
          </div>
        </div>

        {/* class tabs */}
        <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
          {CLASS_ORDER.map((c) => {
            const top = c;
            const eqItems = equippedItems(save, c);
            const n = eqItems.length;
            const wa = eqItems.filter((i) => i.slot === 'helm' || i.slot === 'armor' || i.slot === 'boots');
            const chipTier = wa.length ? wa.reduce((m, i) => Math.max(m, i.rarity), 0) : null;
            return (
              <button
                key={c}
                onClick={() => { sfx('click'); setCls(c); }}
                className={`flex min-w-[130px] items-center gap-2 rounded-2xl border p-1.5 pr-3 text-left transition ${c === cls ? 'border-[#ffd54a] bg-[#ffd54a]/10 shadow-[0_0_20px_#ffd54a33]' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
              >
                <CharPreview formId={top} size={48} gearTier={chipTier} />
                <div>
                  <div className="font-display text-sm font-bold text-white">{CLASSES[c].name}</div>
                  <div className="text-[10px] text-slate-400">{n}/5 equipped</div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)_330px]">
          {/* loadout */}
          <Panel className="flex flex-col items-center gap-3 p-4">
            <div className="font-display text-sm font-bold tracking-widest text-[#ffe9a0]">{FORMS[topForm].name.toUpperCase()} LOADOUT</div>
            {(() => {
              // same source of truth as the slot tiles below
              const eq = SLOTS.map((slot) => (cp.equip[slot] ? findItem(save, cp.equip[slot]) : null)).filter(Boolean) as Array<NonNullable<ReturnType<typeof findItem>>>;
              const worn = eq.filter((i) => i.slot !== 'weapon');
              const weap = eq.find((i) => i.slot === 'weapon');
              const wb = weap ? weap.base.toLowerCase() : null;
              const maxR = worn.reduce((m, i) => Math.max(m, i.rarity), 0);
              const tier = worn.length === 0 ? null : maxR;
              return (
                <CharPreview
                  formId={topForm}
                  size={300}
                  moving
                  weaponBase={wb}
                  gearTier={tier}
                />
              );
            })()}
            <div className="grid w-full grid-cols-5 gap-1.5">
              {SLOTS.map((slot) => {
                const id = cp.equip[slot];
                const it = id ? findItem(save, id) : null;
                return (
                  <div key={slot} className="flex flex-col items-center gap-1">
                    {it ? (
                      <ItemTile item={it} size={48} selected={it.id === selId} onClick={() => setSelId(it.id)} />
                    ) : (
                      <button
                        onClick={() => { setFilter(slot); sfx('click'); }}
                        className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-dashed border-white/20 bg-black/30 text-slate-500 transition hover:border-white/40 hover:text-slate-300"
                        title={`Browse ${SLOT_INFO[slot].name}`}
                      >
                        <GameIcon name={SLOT_INFO[slot].icon} size={22} />
                      </button>
                    )}
                    <div className="text-[9px] uppercase tracking-wider text-slate-500">{SLOT_INFO[slot].name}</div>
                    {it && <button onClick={() => doUnequip(slot)} className="text-[9px] text-slate-500 underline hover:text-rose-300">remove</button>}
                  </div>
                );
              })}
            </div>
            <div className="w-full rounded-xl bg-black/30 p-2.5 ring-1 ring-white/10">
              <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Gear bonuses</div>
              {bonusLines.length === 0 ? (
                <div className="text-xs text-slate-500">No gear equipped yet.</div>
              ) : (
                <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs">
                  {bonusLines.map(([k, v]) => (
                    <div key={k} className="flex justify-between">
                      <span className="text-slate-400">{STAT_INFO[k].label}</span>
                      <span className="font-bold text-emerald-300">{fmtStat(k, v)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Panel>

          {/* inventory */}
          <Panel className="flex min-h-[320px] flex-col p-4">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap gap-1">
                {(['all', ...SLOTS] as (Slot | 'all')[]).map((f) => (
                  <button
                    key={f}
                    onClick={() => { sfx('click'); setFilter(f); }}
                    className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold transition ${filter === f ? 'bg-[#ffd54a] text-[#3a2400]' : 'bg-white/5 text-slate-300 hover:bg-white/10'}`}
                  >
                    {f !== 'all' && <GameIcon name={SLOT_INFO[f].icon} size={12} />}
                    {f === 'all' ? 'All' : SLOT_INFO[f].name}
                  </button>
                ))}
              </div>
              <div className="ml-auto flex items-center gap-1 text-xs text-slate-400">
                Sort
                <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="rounded-md border border-white/15 bg-[#160e2c] px-1.5 py-1 text-xs text-white">
                  <option value="rarity">Rarity</option>
                  <option value="level">Level</option>
                  <option value="new">Newest</option>
                </select>
              </div>
            </div>
            {list.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 py-10 text-center text-sm text-slate-400">
                <GameIcon name="anvil" size={40} className="text-slate-600" />
                {save.inventory.length === 0 ? 'Your armory is empty. Slay monsters, elites and bosses to find equipment — it is yours to keep after every run.' : 'No items in this category.'}
              </div>
            ) : (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(56px,1fr))] justify-items-center gap-2.5 pb-2 pt-1">
                {list.map((it) => {
                  const o = equippedBy(save, it.id);
                  return (
                    <ItemTile key={it.id} item={it} size={54} selected={it.id === selId} onClick={() => { setSelId(it.id); setConfirm(null); }} badge={o ? CLASSES[o].name.slice(0, 3).toUpperCase() : undefined} />
                  );
                })}
              </div>
            )}
            <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
              <span className="text-xs text-slate-400">{save.inventory.length}/{INV_CAP} items</span>
              <div className="ml-auto flex gap-2">
                <Btn variant="ghost" size="sm" onClick={() => doBulk(0)}><Trash2 size={13} /> Salvage Common</Btn>
                <Btn variant="ghost" size="sm" onClick={() => doBulk(1)}><Trash2 size={13} /> ≤ Rare</Btn>
              </div>
            </div>
            {note && <div className="mt-2 rounded-lg bg-sky-400/15 p-2 text-center text-xs font-semibold text-sky-200">{note}</div>}
          </Panel>

          {/* detail */}
          <Panel className="flex flex-col gap-3 p-4">
            {!sel ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 py-10 text-center text-sm text-slate-400">
                <GameIcon name="shield" size={36} className="text-slate-600" />
                Select an item to inspect, equip, upgrade or salvage it.
              </div>
            ) : (
              <>
                <ItemHeader item={sel} />
                {owner && (
                  <div className="flex items-center gap-1.5 rounded-lg bg-emerald-400/10 px-2 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-300/30">
                    <Check size={13} /> Equipped on {CLASSES[owner].name}
                  </div>
                )}
                {!canEquip(sel, cls) && (
                  <div className="flex items-center gap-1.5 rounded-lg bg-rose-400/10 px-2 py-1 text-xs font-semibold text-rose-300 ring-1 ring-rose-300/30">
                    {CLASSES[cls].name} cannot use a {sel.base.toLowerCase()} — for {itemClasses(sel).map((c) => CLASSES[c].name).join(', ')} only
                  </div>
                )}
                <ItemStats item={sel} compareTo={owner === cls ? null : curInSlot} />
                {cost && (
                  <div className="rounded-lg bg-black/25 p-2 text-xs text-slate-300">
                    Next level: all stats <b className="text-emerald-300">+15%</b> of base.
                    <div className="mt-1 flex gap-3 font-bold">
                      <span className={save.gold >= cost.gold ? 'text-[#ffd54a]' : 'text-rose-300'}><Coins size={12} className="mr-1 inline" />{cost.gold}</span>
                      <span className={save.scrap >= cost.scrap ? 'text-sky-200' : 'text-rose-300'}><Recycle size={12} className="mr-1 inline" />{cost.scrap}</span>
                    </div>
                  </div>
                )}
                <div className="mt-auto flex flex-col gap-2">
                  {owner === cls ? (
                    <Btn variant="ghost" onClick={() => doUnequip(sel.slot)}>Unequip</Btn>
                  ) : (
                    <Btn disabled={!canEquip(sel, cls)} onClick={() => doEquip(sel)}>
                      {canEquip(sel, cls) ? `Equip on ${CLASSES[cls].name}` : `Not usable by ${CLASSES[cls].name}`}
                    </Btn>
                  )}
                  <Btn variant="violet" disabled={!canUp} onClick={() => doUpgrade(sel)}>
                    <ArrowUp size={15} /> {sel.level >= MAX_ITEM_LEVEL ? 'Max level' : `Upgrade to +${sel.level + 1}`}
                  </Btn>
                  <Btn variant={confirm === sel.id ? 'danger' : 'ghost'} onClick={() => doSalvage(sel)}>
                    <Recycle size={14} /> {confirm === sel.id ? `Confirm: salvage ${RARITIES[sel.rarity].name}` : `Salvage (+${salvageValue(sel)} scrap)`}
                  </Btn>
                </div>
              </>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
