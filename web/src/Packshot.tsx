// The drawn product from the app (src/components/shelf/Packshot.tsx), for the web: its likely shape in a
// soft colour with the brand on the label. Never a copy of real packaging.
import { shapeOf, type Shape } from '@/logic/shelf';

const BODY: Record<Shape, string> = {
  tube: 'M15 16 H45 L41 88 Q30 93 19 88 Z',
  pump: 'M14 38 Q14 32 20 32 H40 Q46 32 46 38 V88 Q46 94 40 94 H20 Q14 94 14 88 Z',
  bottle: 'M12 34 Q12 26 20 26 H40 Q48 26 48 34 V88 Q48 94 42 94 H18 Q12 94 12 88 Z',
  jar: 'M8 48 Q8 44 12 44 H48 Q52 44 52 48 V86 Q52 94 44 94 H16 Q8 94 8 86 Z',
  stick: 'M18 30 Q18 22 30 22 Q42 22 42 30 V88 Q42 94 36 94 H24 Q18 94 18 88 Z',
  spray: 'M16 40 Q16 34 22 34 H38 Q44 34 44 40 V88 Q44 94 38 94 H22 Q16 94 16 88 Z',
  bar: 'M6 70 Q6 60 18 60 H42 Q54 60 54 70 V84 Q54 94 42 94 H18 Q6 94 6 84 Z',
  tub: 'M10 58 Q10 54 14 54 H46 Q50 54 50 58 V88 Q50 94 44 94 H16 Q10 94 10 88 Z',
};
const TOP: Record<Shape, number> = { tube: 16, pump: 32, bottle: 26, jar: 44, stick: 22, spray: 34, bar: 60, tub: 54 };
const CAP: Record<Shape, string> = {
  tube: 'M14 10h32v6H14z',
  pump: 'M25 22h10v10H25zM20 14h22v7H20z',
  bottle: 'M22 12h16v14H22z',
  jar: 'M6 34h48v11H6z',
  stick: 'M18 39h24v2H18z',
  spray: 'M25 22h10v12H25zM22 14h18v8H22z',
  bar: '',
  tub: 'M9 46h42v9H9z',
};
const TINTS: [string, string, string][] = [
  ['#F6DCCB', '#E4B79C', '#8A5A3E'],
  ['#DCE8F6', '#AFC6E4', '#3E5A80'],
  ['#E8E1F8', '#C4B6EC', '#5A4A8C'],
  ['#DDF1E6', '#A9D9BF', '#2F6E4E'],
  ['#F8DDE7', '#EBB2C6', '#8C3E5C'],
  ['#F1ECE2', '#D8CDB8', '#6B5E46'],
  ['#E4E7EC', '#BCC3CE', '#46505E'],
];
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const tintFor = (n: string) =>
  /\b(spf|sun|uv|solaire|anthelios)/i.test(n) ? TINTS[0] : /cleans|wash|foam|micellar/i.test(n) ? TINTS[1] : TINTS[hash(n.toLowerCase()) % TINTS.length];

export function Packshot({ name, size = 48 }: { name: string; size?: number }) {
  const shape = shapeOf(name);
  const [body, cap, ink] = tintFor(name);
  const top = TOP[shape];
  const ly = top + (94 - top) * 0.42;
  const label = (name.split(/\s+/)[0] ?? '').toUpperCase().slice(0, 10);
  return (
    <svg viewBox="0 0 60 100" width={size * 0.6} height={size} aria-hidden="true" style={{ flexShrink: 0 }}>
      {CAP[shape] ? <path d={CAP[shape]} fill={cap} /> : null}
      <path d={BODY[shape]} fill={body} />
      {shape !== 'bar' ? <rect x={12} y={ly - 7} width={36} height={14} rx={2} fill="#FFFFFF" opacity={0.85} /> : null}
      <text x={30} y={shape === 'bar' ? 80 : ly + 2} textAnchor="middle" fontSize={label.length > 8 ? 5 : 6} fontWeight={700} fill={ink}>
        {label}
      </text>
    </svg>
  );
}
