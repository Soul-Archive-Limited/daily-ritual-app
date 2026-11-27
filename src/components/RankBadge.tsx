import { useId } from 'react';
import Svg, { Circle, Defs, G, LinearGradient, Path, Polygon, Stop } from 'react-native-svg';

import { rankOf, type TierId } from '@/logic/rewards';

/** Points of a regular star or polygon around (50, 50). */
function star(points: number, outer: number, inner: number, rot = -90) {
  const out: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : outer;
    const a = ((rot + (i * 180) / points) * Math.PI) / 180;
    out.push(`${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`);
  }
  return out.join(' ');
}

/** The tier's own silhouette: you can tell the tiers apart by shape alone, not just colour. */
function Shape({ tier, fill }: { tier: TierId; fill: string }) {
  switch (tier) {
    case 'seed':
      return <Circle cx={50} cy={50} r={40} fill={fill} />;
    case 'sprout':
      return <Path d="M50 8 86 22V52C86 72 70 86 50 94 30 86 14 72 14 52V22Z" fill={fill} />;
    case 'bloom':
      return (
        <G>
          {[0, 72, 144, 216, 288].map((a) => (
            <Circle
              key={a}
              cx={50 + 24 * Math.cos(((a - 90) * Math.PI) / 180)}
              cy={52 + 24 * Math.sin(((a - 90) * Math.PI) / 180)}
              r={22}
              fill={fill}
            />
          ))}
        </G>
      );
    case 'glow':
      return <Polygon points={star(12, 46, 34)} fill={fill} strokeLinejoin="round" />;
    case 'radiance':
      return <Path d="M50 4 92 50 50 96 8 50Z" fill={fill} />;
    case 'aura':
      return <Polygon points={hexagon()} fill={fill} />;
    case 'halo':
      return (
        <G>
          <Path d="M50 22C38 10 12 12 4 24 14 26 22 34 24 46 30 40 40 38 50 40Z" fill={fill} opacity={0.75} />
          <Path d="M50 22C62 10 88 12 96 24 86 26 78 34 76 46 70 40 60 38 50 40Z" fill={fill} opacity={0.75} />
          <Path d="M50 18 78 30V56C78 74 66 86 50 94 34 86 22 74 22 56V30Z" fill={fill} />
        </G>
      );
    default:
      return <Polygon points={star(8, 48, 30)} fill={fill} />;
  }
}

const hexagon = () =>
  Array.from({ length: 6 }, (_, i) => {
    const a = ((i * 60 - 90) * Math.PI) / 180;
    return `${(50 + 44 * Math.cos(a)).toFixed(1)},${(50 + 44 * Math.sin(a)).toFixed(1)}`;
  }).join(' ');

/** A small mark for the tier in the middle of the emblem. */
function Mark({ tier }: { tier: TierId }) {
  const w = '#FFFFFF';
  switch (tier) {
    case 'seed':
      return <Path d="M50 30C60 40 62 52 50 62 38 52 40 40 50 30Z" fill={w} />;
    case 'sprout':
      return (
        <G>
          <Path d="M50 64V44" stroke={w} strokeWidth={4} strokeLinecap="round" />
          <Path d="M50 46C48 36 40 32 32 32 32 42 40 48 50 46Z" fill={w} />
          <Path d="M50 44C52 34 60 30 68 30 68 40 60 46 50 44Z" fill={w} />
        </G>
      );
    case 'bloom':
      return <Circle cx={50} cy={52} r={11} fill={w} />;
    case 'glow':
      return <Circle cx={50} cy={50} r={14} fill={w} />;
    case 'radiance':
      return <Path d="M50 30 62 48 50 66 38 48Z" fill={w} />;
    case 'aura':
      return <Path d="M50 30C64 30 70 44 62 52 56 58 44 54 46 46 48 40 56 42 55 47" stroke={w} strokeWidth={5} fill="none" strokeLinecap="round" />;
    case 'halo':
      return <Path d="M36 40a14 5 0 1 0 28 0a14 5 0 1 0-28 0" stroke={w} strokeWidth={4} fill="none" />;
    default:
      return <Path d="M36 58 38 40 44 48 50 36 56 48 62 40 64 58Z" fill={w} />;
  }
}

/**
 * The rank emblem: the tier's shape in its colours with a mark, and one, two or three pips for
 * the division (I, II, III). Celestial shows a number above 1 instead of pips.
 */
export function RankBadge({ level, size = 28 }: { level: number; size?: number }) {
  const r = rankOf(level);
  const id = `rb${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const pipY = r.tier.id === 'radiance' ? 78 : r.tier.id === 'seed' ? 76 : 80;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel={r.name}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0.4" y2="1">
          <Stop offset="0" stopColor={r.tier.ring[0]} />
          <Stop offset="1" stopColor={r.tier.ring[1]} />
        </LinearGradient>
      </Defs>
      {/* A white edge so the emblem reads on any background, including over the avatar. */}
      <G transform="translate(50 50) scale(1.08) translate(-50 -50)">
        <Shape tier={r.tier.id} fill="#FFFFFF" />
      </G>
      <Shape tier={r.tier.id} fill={`url(#${id})`} />
      <Mark tier={r.tier.id} />
      {r.division
        ? Array.from({ length: r.division }, (_, i) => {
            const x = 50 + (i - (r.division! - 1) / 2) * 11;
            return <Circle key={i} cx={x} cy={pipY} r={3.8} fill="#FFFFFF" />;
          })
        : null}
    </Svg>
  );
}
