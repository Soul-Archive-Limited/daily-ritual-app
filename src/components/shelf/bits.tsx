import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { batteryColor, type Product, type Shape, type ShelfState } from '@/logic/shelf';
import { photoUri } from '@/shelf/photos';
import { colors, font, SLOTS, usePalette, type ColorName } from '@/theme/tokens';
import { tr } from '@/i18n';

import { brandGuess, Packshot } from './Packshot';
import { BODY, Cap, TOP } from './shapes';

/** Colour of the routine a product is used in (grey-sand for bag-only). */
export const productColorKey = (p: Product): ColorName => SLOTS.find((z) => z.id === p.steps[0]?.slot)?.key ?? 'extra';
export const productColor = (p: Product) => colors[productColorKey(p)];

export { BODY, Cap, TOP } from './shapes';

/** A drawn vessel in the product's shape, filled to how much is left, tinted by routine. */
export function Vessel({
  shape,
  frac,
  colorKey,
  id,
  width = 60,
}: {
  shape: Shape;
  frac: number | null;
  colorKey: ColorName;
  id: string;
  width?: number;
}) {
  const pal = usePalette();
  const unset = frac == null;
  const top = TOP[shape];
  const lvl = unset ? 0 : Math.max(0.04, frac);
  const y = top + (94 - top) * (1 - lvl);
  const cid = `c${id.replace(/[^a-z0-9]/gi, '')}`;
  return (
    <Svg viewBox="0 0 60 100" width={width} height={(width * 100) / 60}>
      <Defs>
        <ClipPath id={cid}>
          <Path d={BODY[shape]} />
        </ClipPath>
        <LinearGradient id={`g${cid}`} x1="0" x2="0" y1="0" y2="1">
          <Stop offset="0" stopColor={pal[colorKey]} stopOpacity={0.95} />
          <Stop offset="1" stopColor={pal[colorKey]} stopOpacity={0.55} />
        </LinearGradient>
      </Defs>
      <G fill={colors.grid} stroke={colors.dim} strokeWidth={1.6}>
        <Cap shape={shape} />
      </G>
      <Path d={BODY[shape]} fill={colors.grid} />
      <G clipPath={`url(#${cid})`}>
        <Rect x={0} y={y} width={60} height={100} fill={`url(#g${cid})`} />
        <Rect x={0} y={y} width={60} height={2} fill="#fff" opacity={0.25} />
        {unset ? (
          <SvgText x={30} y={(top + 94) / 2 + 5} textAnchor="middle" fontSize={16} fill={colors.dim}>
            ?
          </SvgText>
        ) : null}
      </G>
      <Path d={BODY[shape]} fill="none" stroke={colors.dim} strokeWidth={1.6} />
      <Path
        d={`M${shape === 'bar' ? 14 : 20} ${top + 8} V${shape === 'bar' ? 84 : 80}`}
        stroke="#fff"
        strokeOpacity={0.18}
        strokeWidth={3}
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** Your own photo of the bottle if you took one (cut out), else the drawn vessel. */
export function ProductPic({ p, st, width = 60 }: { p: Product; st: ShelfState; width?: number }) {
  const uri = photoUri(st.r.photo);
  const h = (width * 100) / 60;
  // A cut-out product sits on a clean white studio tile with a soft shadow, like a shop's photo.
  if (uri && st.r.photoCut)
    return (
      <View style={[studio.tile, { width, height: h, borderRadius: Math.round(width / 4) }]}>
        <Image
          source={{ uri }}
          style={{ width: width * 0.86, height: h * 0.88 }}
          contentFit="contain"
          accessibilityIgnoresInvertColors
        />
      </View>
    );
  if (uri)
    return (
      <View style={{ width, height: h, alignItems: 'center', justifyContent: 'flex-end' }}>
        <Image
          source={{ uri }}
          style={{ width, height: width, borderRadius: Math.round(width / 5) }}
          contentFit="cover"
          accessibilityIgnoresInvertColors
        />
      </View>
    );
  // No photo: the drawn product with its brand on the label, on the same white studio tile.
  return (
    <View style={[studio.tile, { width, height: h, borderRadius: Math.round(width / 4) }]}>
      <Packshot name={p.name} brand={brandGuess(p.name)} shape={st.shape} size={h * 0.82} />
    </View>
  );
}

/** 5-segment battery: green, gold at ≤35%, red at ≤15%. */
export function Battery({ frac, big, showPct = true }: { frac: number; big?: boolean; showPct?: boolean }) {
  const col = batteryColor(frac, colors);
  const on = Math.ceil(frac * 5);
  const pct = Math.round(frac * 100);
  return (
    <View style={styles.batt} accessibilityRole="image" accessibilityLabel={tr('About {pct}% left', { pct })}>
      <View style={styles.bb}>
        {Array.from({ length: 5 }, (_, i) => (
          <View key={i} style={[styles.seg, big && styles.segBig, i < on && { backgroundColor: col }]} />
        ))}
      </View>
      <View style={[styles.tip, big && { height: 8 }]} />
      {showPct ? <Text style={styles.pct}>{pct}%</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  batt: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  bb: {
    flexDirection: 'row',
    gap: 2,
    padding: 2,
    borderRadius: 5,
    borderWidth: 1.4,
    borderColor: colors.line2,
  },
  seg: { width: 5, height: 11, borderRadius: 2, backgroundColor: colors.grid },
  segBig: { width: 8, height: 16 },
  tip: {
    width: 2.5,
    height: 6,
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
    backgroundColor: colors.line2,
  },
  pct: {
    ...font.semibold,
    fontSize: 12.5,
    color: colors.text,
    minWidth: 36,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});

const studio = StyleSheet.create({
  tile: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    boxShadow: '0 6px 14px -8px rgba(20,20,40,0.35)',
  },
});
