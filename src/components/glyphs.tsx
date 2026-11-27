import { useId } from 'react';
import type { ColorValue } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import DATA from './glyphs.json';

/**
 * Daily Ritual's own icons: solid, rounded shapes in the icon's colour with a soft glossy highlight and
 * white details, drawn on a 24 × 24 grid. The shapes live in glyphs.json so the tab bar icons
 * (assets/images/tabs) are rendered from the very same data. `Icon` in bits.tsx uses these in place of
 * the matching SF Symbols.
 */
export type GlyphName = keyof typeof DATA;

/**
 * One shape. Exactly one of `d` (path), `c` (circle: cx, cy, r) or `r` (rect: x, y, w, h, radius).
 * `t`: an SVG transform. `o`: opacity of the colour (default 1). `w`: drawn white at this opacity instead.
 * `line`: stroked rather than filled (`lw` width). `wcol`: the colour again, on top of white details.
 */
type Part = {
  d?: string;
  c?: number[];
  r?: number[];
  t?: string;
  o?: number;
  w?: number;
  line?: boolean;
  lw?: number;
  wcol?: boolean;
};

export const GLYPHS = DATA as Record<GlyphName, Part[]>;

/** SF Symbol names the app uses → our glyph. Anything not listed falls back to the SF Symbol. */
export const SF_TO_GLYPH: Record<string, GlyphName> = {
  'sun.max': 'sun',
  'sun.max.fill': 'sun',
  'sun.haze.fill': 'sun',
  'sun.horizon': 'sunrise',
  'sun.horizon.fill': 'sunrise',
  'sunrise.fill': 'sunrise',
  moon: 'moon',
  'moon.fill': 'moon',
  'moon.stars.fill': 'moon',
  'waveform.path.ecg': 'heart',
  drop: 'drop',
  'drop.fill': 'drop',
  'water.waves': 'drop',
  'flame.fill': 'flame',
  sparkles: 'sparkle',
  camera: 'camera',
  'camera.fill': 'camera',
  'location.fill': 'pin',
  location: 'pin',
  airplane: 'plane',
  'chart.line.uptrend.xyaxis': 'chart',
  shippingbox: 'bottle',
  'shippingbox.fill': 'bottle',
  'list.bullet': 'list',
  'person.crop.circle': 'person',
  'star.fill': 'star',
  'star.circle.fill': 'star',
  'shield.fill': 'shield',
  'crown.fill': 'crown',
  bell: 'bell',
  'figure.run': 'run',
  'camera.macro': 'leaf',
};

function Shape({
  p,
  fill,
  opacity,
  stroke,
}: {
  p: Part;
  fill: string | ColorValue;
  opacity?: number;
  stroke?: boolean;
}) {
  const paint = stroke
    ? {
        fill: 'none',
        stroke: fill,
        strokeOpacity: opacity,
        strokeWidth: p.lw ?? 1.6,
        strokeLinecap: 'round' as const,
        strokeLinejoin: 'round' as const,
      }
    : { fill, fillOpacity: opacity };
  if (p.c) return <Circle cx={p.c[0]} cy={p.c[1]} r={p.c[2]} transform={p.t} {...paint} />;
  if (p.r) return <Rect x={p.r[0]} y={p.r[1]} width={p.r[2]} height={p.r[3]} rx={p.r[4]} transform={p.t} {...paint} />;
  return <Path d={p.d} transform={p.t} {...paint} />;
}

/** One of our icons in `color`. `flat` drops the glossy highlight (for very small sizes). */
export function Glyph({
  name,
  size = 20,
  color,
  flat,
}: {
  name: GlyphName;
  size?: number;
  color: ColorValue;
  flat?: boolean;
}) {
  const hl = `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Defs>
        <LinearGradient id={hl} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.5} />
          <Stop offset="0.55" stopColor="#FFFFFF" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      {GLYPHS[name].map((p, i) => {
        if (p.w != null) return <Shape key={i} p={p} fill="#FFFFFF" opacity={p.w} stroke={p.line} />;
        if (p.line) return <Shape key={i} p={p} fill={color} opacity={p.o ?? 1} stroke />;
        return (
          <G key={i}>
            <Shape p={p} fill={color} opacity={p.o ?? 1} />
            {/* The glossy top light on solid shapes. */}
            {!flat && (p.o ?? 1) === 1 && !p.wcol ? <Shape p={p} fill={`url(#${hl})`} /> : null}
          </G>
        );
      })}
    </Svg>
  );
}
