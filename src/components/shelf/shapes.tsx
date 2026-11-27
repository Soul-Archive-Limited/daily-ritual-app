// Product outlines shared by the drawn vessel (bits) and the drawn packshot, kept apart so neither
// imports the other.
import { Path, Rect } from 'react-native-svg';

import type { Shape } from '@/logic/shelf';

export const BODY: Record<Shape, string> = {
  tube: 'M15 16 H45 L41 88 Q30 93 19 88 Z',
  pump: 'M14 38 Q14 32 20 32 H40 Q46 32 46 38 V88 Q46 94 40 94 H20 Q14 94 14 88 Z',
  bottle: 'M12 34 Q12 26 20 26 H40 Q48 26 48 34 V88 Q48 94 42 94 H18 Q12 94 12 88 Z',
  jar: 'M8 48 Q8 44 12 44 H48 Q52 44 52 48 V86 Q52 94 44 94 H16 Q8 94 8 86 Z',
  stick: 'M18 30 Q18 22 30 22 Q42 22 42 30 V88 Q42 94 36 94 H24 Q18 94 18 88 Z',
  spray: 'M16 40 Q16 34 22 34 H38 Q44 34 44 40 V88 Q44 94 38 94 H22 Q16 94 16 88 Z',
  bar: 'M6 70 Q6 60 18 60 H42 Q54 60 54 70 V84 Q54 94 42 94 H18 Q6 94 6 84 Z',
  tub: 'M10 58 Q10 54 14 54 H46 Q50 54 50 58 V88 Q50 94 44 94 H16 Q10 94 10 88 Z',
};
export const TOP: Record<Shape, number> = {
  tube: 16,
  pump: 32,
  bottle: 26,
  jar: 44,
  stick: 22,
  spray: 34,
  bar: 60,
  tub: 54,
};

export function Cap({ shape }: { shape: Shape }) {
  switch (shape) {
    case 'tube':
      return <Rect x={14} y={10} width={32} height={6} rx={1.5} />;
    case 'pump':
      return (
        <>
          <Rect x={25} y={22} width={10} height={10} rx={2} />
          <Rect x={20} y={14} width={22} height={7} rx={3} />
          <Path d="M42 17 H50" strokeWidth={3} strokeLinecap="round" />
        </>
      );
    case 'bottle':
      return <Rect x={22} y={12} width={16} height={14} rx={3} />;
    case 'jar':
      return <Rect x={6} y={34} width={48} height={11} rx={4} />;
    case 'stick':
      return <Path d="M18 40 H42" />;
    case 'spray':
      return (
        <>
          <Rect x={25} y={22} width={10} height={12} rx={2} />
          <Rect x={22} y={14} width={18} height={8} rx={3} />
        </>
      );
    case 'tub':
      return <Rect x={9} y={46} width={42} height={9} rx={4} />;
    default:
      return null;
  }
}
