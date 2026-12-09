import { useState } from 'react';
import { art } from '../game/art-assets';
import { CharPreview } from './CharPreview';

/**
 * Painted "geared hero" for the Armory loadout panel — a fully painted
 * character wearing its equipped gear tier, with the equipped weapon
 * displayed like an item showcase (bows slung behind the back).
 */
export function LoadoutHero({
  formId, tier, weaponBase, trinketBase, height = 300, moving = true,
}: {
  formId: string;
  tier: 1 | 2 | 3;
  weaponBase?: string | null;
  trinketBase?: string | null;
  height?: number;
  moving?: boolean;
}) {
  const [t, setT] = useState<number>(tier);
  const [fail, setFail] = useState(false);
  const key = `loadout_${formId}_t${t}`;
  const hero = art(key);
  const wIcon = weaponBase ? art('held_' + weaponBase) : null;
  const tIcon = trinketBase ? art(`gicon_${trinketBase}_0`) : null;

  if (fail || !hero) {
    return <CharPreview formId={formId} size={height} moving={moving} weaponBase={weaponBase} />;
  }

  // placement per weapon type: bows slung behind the body (their item art
  // carries a dark quiver that reads as a blob in front), the rest shown
  // across the front like the item showcase.
  const behind = weaponBase === 'bow';
  const wStyle: React.CSSProperties = {
    height: height * (behind ? 0.85 : 0.80),
    left: behind ? '60%' : '66%',
    bottom: behind ? '16%' : '5%',
    transformOrigin: '50% 82%',
    transform: `translateX(-50%) rotate(${behind ? -28 : -16}deg)`,
    filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.5))',
  };

  const weaponImg = weaponBase && wIcon && (
    <img
      src={wIcon.src}
      alt=""
      draggable={false}
      className="absolute select-none"
      style={wStyle}
      onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')}
    />
  );

  return (
    <div className="relative flex items-end justify-center" style={{ height }}>
      {behind && weaponImg}
      <img
        key={key}
        src={hero.src}
        alt=""
        draggable={false}
        className="relative"
        style={{ height, filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.55))' }}
        onError={() => setT((v) => (v > 1 ? v - 1 : (setFail(true), v)))}
      />
      {!behind && weaponImg}
      {trinketBase && tIcon && (
        <img
          src={tIcon.src}
          alt=""
          draggable={false}
          className="absolute select-none charm-float"
          style={{ height: 34, left: '20%', top: '18%', filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.5))' }}
          onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')}
        />
      )}
    </div>
  );
}
