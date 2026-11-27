import { StyleSheet, View } from 'react-native';
import Svg, { Ellipse, G, Line, Path } from 'react-native-svg';

import type { Angle } from '@/skin/model';

/**
 * Face outline drawn over the camera (ported from the web guide): an oval, centre line, eye line and chin
 * line for the front; a ¾ head (face turned, nose past the edge, near ear) for left and right, mirrored for right,
 * with an arrow showing which way to turn.
 */
export function FaceGuide({ angle }: { angle: Angle }) {
  const eye = <Line x1="36" x2="264" y1="164" y2="164" stroke="rgba(255,255,255,.55)" strokeDasharray="4 5" />;
  const chin = <Line x1="75" x2="225" y1="320" y2="320" stroke="rgba(255,255,255,.35)" strokeDasharray="4 5" />;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg viewBox="0 0 300 400" preserveAspectRatio="none" width="100%" height="100%">
        {angle === 'front' ? (
          <>
            <Ellipse cx={150} cy={190} rx={98} ry={130} fill="none" stroke="#fff" strokeWidth={2.2} opacity={0.85} />
            <Line x1="150" x2="150" y1="50" y2="330" stroke="rgba(255,255,255,.35)" strokeDasharray="4 5" />
          </>
        ) : (
          <G transform={angle === 'right' ? 'translate(300 0) scale(-1 1)' : undefined}>
            {/* A ¾ head: the face oval turned away, the nose just past its edge, the near ear, and the
                centre line curving round with the turn, so it reads as a head at an angle. */}
            <Path
              d="M150 60C96 60 70 112 72 182C74 252 104 314 156 322C192 326 214 300 222 266C230 232 234 198 230 160C224 98 196 60 150 60Z"
              fill="none"
              stroke="#fff"
              strokeWidth={2.4}
              opacity={0.9}
            />
            <Path
              d="M226 168C238 186 246 202 240 214C236 220 228 220 224 218"
              fill="none"
              stroke="#fff"
              strokeWidth={2.4}
              opacity={0.9}
            />
            <Path
              d="M78 166C64 160 56 176 60 196C64 214 74 222 84 216"
              fill="none"
              stroke="#fff"
              strokeWidth={2.2}
              opacity={0.8}
            />
            <Path d="M186 66C204 120 210 200 196 320" fill="none" stroke="rgba(255,255,255,.4)" strokeDasharray="4 5" />
            <Path
              d="M150 34L176 34M168 26L178 34L168 42"
              stroke="rgba(255,255,255,.7)"
              strokeWidth={2.4}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </G>
        )}
        {eye}
        {chin}
      </Svg>
    </View>
  );
}
