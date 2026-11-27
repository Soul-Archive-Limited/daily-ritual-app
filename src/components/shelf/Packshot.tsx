import Svg, { Defs, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { shapeOf, type Shape } from '@/logic/shelf';

import { BODY, Cap, TOP } from './shapes';

/** Soft packaging colours (body, cap and label ink), the same in light and dark mode: the tile is white. */
const TINTS: [string, string, string][] = [
  ['#F6DCCB', '#E4B79C', '#8A5A3E'], // peach
  ['#DCE8F6', '#AFC6E4', '#3E5A80'], // powder blue
  ['#E8E1F8', '#C4B6EC', '#5A4A8C'], // lilac
  ['#DDF1E6', '#A9D9BF', '#2F6E4E'], // mint
  ['#F8DDE7', '#EBB2C6', '#8C3E5C'], // blush
  ['#F1ECE2', '#D8CDB8', '#6B5E46'], // cream
  ['#E4E7EC', '#BCC3CE', '#46505E'], // stone
];

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Sunscreens warm, cleansers cool, the rest by name, so the same product always looks the same. */
function tintFor(name: string) {
  const n = name.toLowerCase();
  if (/\b(spf|sun|uv|solaire|anthelios)/.test(n)) return TINTS[0];
  if (/cleans|wash|foam|micellar/.test(n)) return TINTS[1];
  return TINTS[hash(n) % TINTS.length];
}

// Brands whose name is more than one word, so the label doesn't just say "LA" or "THE".
const LONG_BRANDS = [
  'La Roche-Posay',
  'The Ordinary',
  "Paula's Choice",
  'Beauty of Joseon',
  "Dr. Reddy's",
  'Drunk Elephant',
  'Head & Shoulders',
  'Round Lab',
  'Mise en Scène',
  "L'Oréal Paris",
  'Bath & Body Works',
  'The Body Shop',
  'Tatcha',
];

/** The brand part of a product name typed as "Brand Product", for the drawn label. */
export function brandGuess(name: string) {
  const n = name.trim();
  const hit = LONG_BRANDS.find((b) => n.toLowerCase().startsWith(b.toLowerCase()));
  return hit ?? n.split(/\s+/)[0] ?? '';
}

/**
 * A drawn product for when there's no photo: its likely shape (tube, pump, jar…) in a soft colour with
 * the brand on the label. Never a copy of real packaging.
 */
export function Packshot({
  name,
  brand,
  shape: given,
  size = 64,
}: {
  name: string;
  brand?: string;
  shape?: Shape;
  size?: number;
}) {
  const shape = given ?? shapeOf(name);
  const [body, cap, ink] = tintFor(`${brand ?? ''} ${name}`);
  const top = TOP[shape];
  const label = (brand || name.split(/\s+/)[0] || '').toUpperCase().slice(0, 14);
  const id = `p${hash(name + (brand ?? '')).toString(36)}`;
  // The label sits in the middle of the body; text shrinks a little for long brands.
  const ly = top + (94 - top) * 0.42;
  const fs = label.length > 11 ? 4.4 : label.length > 8 ? 5 : 6;
  return (
    <Svg
      viewBox="0 0 60 100"
      width={size * 0.6}
      height={size}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id={`${id}b`} x1="0" x2="1" y1="0" y2="0">
          <Stop offset="0" stopColor={body} />
          <Stop offset="0.55" stopColor="#FFFFFF" stopOpacity={0.55} />
          <Stop offset="1" stopColor={body} />
        </LinearGradient>
      </Defs>
      <G fill={cap} stroke={cap} strokeWidth={1.2}>
        <Cap shape={shape} />
      </G>
      <Path d={BODY[shape]} fill={body} />
      <Path d={BODY[shape]} fill={`url(#${id}b)`} opacity={0.6} />
      {shape !== 'bar' ? (
        <>
          <Rect x={12} y={ly - 7} width={36} height={14} rx={2} fill="#FFFFFF" opacity={0.85} />
          <SvgText x={30} y={ly + 2} textAnchor="middle" fontSize={fs} fontWeight="700" letterSpacing={0.4} fill={ink}>
            {label}
          </SvgText>
        </>
      ) : (
        <SvgText x={30} y={80} textAnchor="middle" fontSize={fs} fontWeight="700" fill={ink}>
          {label}
        </SvgText>
      )}
    </Svg>
  );
}
