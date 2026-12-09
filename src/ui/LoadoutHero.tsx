import { useState } from 'react';
import { art } from '../game/art-assets';
import { CharPreview } from './CharPreview';

/**
 * Painted "geared hero" for the Armory loadout panel — a fully painted
 * character wearing its equipped gear tier (0 = plain clothes), with the
 * equipped weapon displayed like an item showcase (bows slung behind).
 */
export function LoadoutHero({
  formId, tier, weaponBase, trinketBase, height = 300, moving = true,
}: {
  formId: string;
  tier: 0 | 1 | 2 | 3;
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
      key={weaponBase}
      src={wIcon.src}
      alt=""
      draggable={false}
      className="absolute select-none fade-in"
      style={wStyle}
      onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')}
    />
  );

  return (
    <div className="relative flex items-end justify-center" style={{ height, width: height * 0.94 }}>
      {behind && weaponImg}
      <img
        key={key}
        src={hero.src}
        alt=""
        draggable={false}
        className="relative hero-art"
        style={{ height, filter: 'drop-shadow(0 8px 16px rgba(0,0,0,0.45))' }}
        onError={() => setT((v) => (v > 0 ? v - 1 : (setFail(true), v)))}
      />
      {!behind && weaponImg}
      {trinketBase && tIcon && (
        <img
          src={tIcon.src}
          alt=""
          draggable={false}
          className="absolute select-none charm-float fade-in"
          style={{ height: 34, left: '18%', top: '16%', filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.5))' }}
          onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')}
        />
      )}
    </div>
  );
}
