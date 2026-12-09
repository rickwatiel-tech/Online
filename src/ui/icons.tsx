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
// n01..n30 = new frame-free generated icons (rolling out).
const SKILL_IMG: Record<string, string> = {
  // — new frame-free generated icons —
  slash: 'n01', shield: 'n02', slam: 'n03', lance: 'n04', banner: 'n05',
  fireball: 'n06', lightning: 'n07', frost: 'n08', arcane: 'n09', blackhole: 'n10',
  // — remaining skills (correct-subject art; swapped to n-icons as they land) —
  dagger: 'skill_04', shuriken: 'skill_30', poison: 'skill_24', chakram: 'skill_31', knifestorm: 'skill_03',
  arrow: 'skill_07', rain: 'skill_06', trap: 'skill_32', exparrow: 'skill_14', roots: 'skill_33',
  smite: 'skill_13', aura: 'skill_17', tome: 'skill_18', cross: 'skill_15', lightwave: 'skill_11',
  summon: 'skill_23', foxfire: 'skill_16', golem: 'skill_25', griffin: 'skill_22', packlead: 'skill_28',
  // evolved-form / misc skills that can still appear
  hammer: 'skill_27', whirl: 'skill_03', meteor: 'skill_14', thunder: 'skill_29', phantom: 'skill_05',
  smoke: 'skill_20', hawk: 'skill_22', snipe: 'skill_08', sanctuary: 'skill_17', halo: 'skill_15',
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
        background: `radial-gradient(circle at 30% 25%, ${color}66, ${color}1a 70%), linear-gradient(160deg,#241a44,#120c26)`,
        border: `1.5px solid ${color}aa`,
        boxShadow: `0 0 14px ${color}44, inset 0 0 10px ${color}22`,
        color: '#fff',
      }}
    >
      {img ? (
        <img
          src={`assets/skills/${img}.png`}
          alt=""
          draggable={false}
          className="h-full w-full rounded-xl object-cover"
          onError={() => setImgFail(true)}
        />
      ) : (
        <GameIcon name={name} size={Math.round(size * 0.5)} style={{ color, filter: `drop-shadow(0 0 4px ${color})` }} />
      )}
      {level !== undefined && (
        <div
          className="absolute inset-x-0 bottom-0 flex items-center justify-center rounded-b-[10px] font-black tabular-nums"
          style={{
            height: Math.max(15, Math.round(size * 0.3)),
            fontSize: Math.max(11, Math.round(size * 0.24)),
            lineHeight: 1,
            background: isMax ? 'linear-gradient(180deg,#ffd54a,#e0a020)' : 'rgba(8,5,18,0.85)',
            color: isMax ? '#3a2400' : '#ffffff',
            borderTop: `1.5px solid ${isMax ? '#fff0b0' : color + 'cc'}`,
            textShadow: isMax ? 'none' : '0 1px 3px rgba(0,0,0,0.9)',
            letterSpacing: '0.02em',
          }}
        >
          {isMax ? 'MAX' : 'Lv ' + level}
        </div>
      )}
    </div>
  );
}
