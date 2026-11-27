import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { LuneOutfit } from '@/db/types';
import { legacyLevel, outfitOf, rankOf } from '@/logic/rewards';

import { Icon } from './bits';
import { Lune } from './Lune';
import { RankBadge } from './RankBadge';

const STAR = 'M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4Z';

/**
 * Your avatar: Lune in the outfit you picked, framed in your rank's colours, with the rank emblem in
 * the corner. The frame and emblem come from the level, so anyone seeing it can tell the rank.
 * `id` is an outfit (or an avatar name from before ranks); `level` the rank to show.
 */
export function Avatar({
  id,
  level,
  size = 56,
  locked,
  badge = true,
}: {
  id?: string;
  level?: number;
  size?: number;
  locked?: boolean;
  /** Show the rank emblem (off for very small uses) */
  badge?: boolean;
}) {
  const rank = rankOf(level ?? legacyLevel(id) ?? 1);
  const tier = rank.tier;
  const outfit: LuneOutfit = outfitOf(id) ?? tier.outfit;
  const frame = Math.max(2.5, size * 0.055);
  const inner = size - frame * 2;
  const lune = inner * 0.86;
  return (
    <View style={{ width: size, height: size }}>
      <LinearGradient
        colors={locked ? ['#CFCFD6', '#9C9CA6'] : tier.ring}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.6, y: 1 }}
        style={[StyleSheet.absoluteFill, { borderRadius: size / 2 }]}
      />
      <View style={[styles.inner, { margin: frame, width: inner, height: inner, borderRadius: inner / 2 }]}>
        <LinearGradient colors={tier.bg} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        {tier.stars && !locked ? (
          <Svg viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
            {[
              [18, 24, 0.5],
              [82, 20, 0.35],
              [86, 66, 0.4],
            ].map(([x, y, sc]) => (
              <Path
                key={x}
                d={STAR}
                fill={tier.id === 'celestial' ? '#FFE6A3' : '#FFFFFF'}
                opacity={0.9}
                transform={`translate(${x - 12 * sc} ${y - 12 * sc}) scale(${sc})`}
              />
            ))}
          </Svg>
        ) : null}
        {locked ? (
          <View style={[StyleSheet.absoluteFill, styles.lock]}>
            <Icon name="lock.fill" size={size * 0.3} color="#FFFFFF" />
          </View>
        ) : (
          // Lune's drawing is 1.1× as tall as wide; centre her, a little low so the ears show.
          <View pointerEvents="none" style={[styles.lune, { top: inner * 0.12 }]}>
            <Lune size={lune} still outfit={outfit} />
          </View>
        )}
      </View>
      {badge && !locked ? (
        <View style={[styles.badge, { right: -size * 0.06, bottom: -size * 0.06 }]}>
          <RankBadge level={rank.n} size={Math.max(16, size * 0.42)} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  inner: { overflow: 'hidden', alignItems: 'center' },
  lune: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  lock: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(18,18,20,0.35)' },
  badge: { position: 'absolute' },
});
