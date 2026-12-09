import { useState, type CSSProperties } from 'react';
import {
  Anvil, ArrowBigUp, Axe, Bird, Bomb, Book, BookOpen, Church, CircleDot, Clover, Cloud, CloudLightning, CloudRain, Coins, Copy, Cross,
  Crosshair, Crown, Disc3, Dices, Droplets, Eye, Feather, Flag, Flame, FlaskConical, Footprints, Gavel, Gem, Ghost, HandMetal, Hammer,
  HardHat, Heart, Hourglass, Magnet, Mountain, MoveUpRight, Orbit, Rocket, Shield, Shirt, Slice, Snowflake, Sparkles, Sprout, Star,
  Sun, Sunrise, Swords, Sword, Target, Tornado, Wallet, WandSparkles, Waves, Wind, Zap, type LucideIcon,
} from 'lucide-react';

const MAP: Record<string, LucideIcon> = {
  sword: Sword, shield: Shield, hammer: Hammer, hammer2: Gavel, tornado: Tornado, flame: Flame, zap: Zap, snowflake: Snowflake,
  meteor: Rocket, cloudzap: CloudLightning, knife: Slice, star: Star, flask: FlaskConical, swords: Swords, cloud: Cloud,
  arrow: MoveUpRight, cloudrain: CloudRain, bomb: Bomb, bird: Bird, crosshair: Crosshair, sun: Sun, sparkles: Sparkles, book: Book,
  church: Church, cross: Cross, gem: Gem, heart: Heart, ring: CircleDot, boot: Footprints, bookopen: BookOpen, eye: Eye, wind: Wind,
  magnet: Magnet, clover: Clover, crown: Crown, hourglass: Hourglass, copy: Copy, coins: Coins, dice: Dices, axe: Axe,
  wand: WandSparkles, orbit: Orbit, flag: Flag, spear: ArrowBigUp, target: Target, sprout: Sprout, waves: Waves, chakram: Disc3,
  hardhat: HardHat, shirt: Shirt, droplets: Droplets, feather: Feather, wallet: Wallet, ghost: Ghost, mountain: Mountain,
  fist: HandMetal, phoenix: Sunrise, anvil: Anvil,
};

// Skill icons (public/assets/skills). Keys are SKILL (weapon) ids.
// User-made icon pack is authoritative where present; placeholders until batch 2.
const SKILL_IMG: Record<string, string> = {
  // — user-made icon pack (batch 1 of 2) —
  fireball: 'fireball', lightning: 'lightning', frost: 'frost', arcane: 'arcane', blackhole: 'blackhole',
  dagger: 'dagger', chakram: 'chakram', knifestorm: 'knifestorm',
  arrow: 'arrow', exparrow: 'exparrow',
  aura: 'aura', cross: 'cross',
  foxfire: 'foxfire', golem: 'golem', griffin: 'griffin',
  banner: 'banner', lance: 'lance', hammer: 'hammer', hawk: 'hawk', halo: 'halo',
  // — placeholders until user batch 2 —
  slash: 'n01', shield: 'n02', slam: 'n03',
  shuriken: 'n12', poison: 'n13',
  rain: 'n17', trap: 'n18', roots: 'n20',
  smite: 'skill_13', tome: 'skill_18', lightwave: 'skill_11',
  summon: 'skill_23', packlead: 'skill_28',
  // evolved-form / misc skills
  whirl: 'skill_03', meteor: 'skill_14', thunder: 'skill_29', phantom: 'skill_05',
  smoke: 'skill_20', snipe: 'skill_08', sanctuary: 'skill_17',
};

export function GameIcon({ name, size = 22, className, style }: { name: string; size?: number; className?: string; style?: CSSProperties }) {
  const I = MAP[name] || Sparkles;
  return <I size={size} className={className} style={style} strokeWidth={2.2} />;
}

export function IconTile({ name, imgKey, color, size = 48, level, max }: { name: string; imgKey?: string; color: string; size?: number; level?: number; max?: number }) {
  const [imgFail, setImgFail] = useState(false);
  const img = imgFail ? null : (imgKey ? SKILL_IMG[imgKey] : null);
  const isMax = level !== undefined && level >= (max ?? 8);
  return (
    <div
      className="relative flex shrink-0 items-center justify-center rounded-xl"
      style={{
        width: size,
        height: size,
        background: img ? 'transparent' : `radial-gradient(circle at 30% 25%, ${color}66, ${color}1a 70%), linear-gradient(160deg,#241a44,#120c26)`,
        border: img ? 'none' : `1.5px solid ${color}aa`,
        borderRadius: img ? 4 : undefined,
        boxShadow: img ? '0 2px 8px rgba(0,0,0,0.5)' : `0 0 14px ${color}44, inset 0 0 10px ${color}22`,
        color: '#fff',
      }}
    >
      {img ? (
        <img
          src={`assets/skills/${img}.png`}
          alt=""
          draggable={false}
          className="h-full w-full object-cover"
          style={{ borderRadius: 4 }}
          onError={() => setImgFail(true)}
        />
      ) : (
        <GameIcon name={name} size={Math.round(size * 0.5)} style={{ color, filter: `drop-shadow(0 0 4px ${color})` }} />
      )}
      {level !== undefined && (
        <div
          className="absolute bottom-[2px] right-[2px] rounded-md font-black tabular-nums leading-none"
          style={{
            padding: `${Math.max(1.5, size * 0.05)}px ${Math.max(3.5, size * 0.1)}px`,
            fontSize: Math.max(9.5, Math.round(size * 0.22)),
            background: isMax ? 'linear-gradient(180deg,#ffd54a,#e0a020)' : 'rgba(8,5,18,0.85)',
            color: isMax ? '#3a2400' : '#ffffff',
            border: `1px solid ${isMax ? '#fff0b0' : color + 'cc'}`,
            textShadow: isMax ? 'none' : '0 1px 2px rgba(0,0,0,0.9)',
            letterSpacing: '0.02em',
          }}
        >
          {isMax ? 'MAX' : level}
        </div>
      )}
    </div>
  );
}
