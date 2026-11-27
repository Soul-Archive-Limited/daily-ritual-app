import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { GoalBar } from '@/components/glow/GoalBar';
import { Medal } from '@/components/glow/Medal';
import { useLayout } from '@/components/layout';
import { RankBadge } from '@/components/RankBadge';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/bits';
import { ORB_THEMES } from '@/components/glow/AuraOrb';
import { Lune } from '@/components/Lune';

import { useStore } from '@/data/store';
import type { LuneOutfit, OrbTheme } from '@/db/types';
import { Card, Seg, T } from '@/components/ui';
import { levelStart, rankOf, TIERS, TOP_LEVEL, UNLOCKS, type Rewards } from '@/logic/rewards';
import { AURA, colors, font, radius } from '@/theme/tokens';
import { locale, tr } from '@/i18n';

const enter = (i: number) => FadeInDown.duration(360).delay(50 * Math.min(i, 8));

const OUTFIT_NAMES: Record<LuneOutfit, string> = {
  none: tr('Just Lune'),
  bow: tr('Pink bow'),
  leaf: tr('Little sprout'),
  headband: tr('Spa headband'),
  flowers: tr('Flower crown'),
  sunnies: 'Sunglasses',
  scarf: tr('Aura scarf'),
  halo: tr('Golden halo'),
  crown: tr('Celestial crown'),
};
const ORB_NAMES: Record<OrbTheme, string> = {
  aura: 'Aura',
  dawn: 'Dawn',
  ocean: 'Ocean',
  night: 'Night',
  gold: 'Gold',
  pearl: 'Pearl',
};

/** Every tier with its emblem, the XP it starts at and what it unlocks. The top keeps counting. */
function RankRoad({ r }: { r: Rewards }) {
  const cur = rankOf(r.level.n);
  return (
    <Card>
      <T variant="h2">{tr('Ranks')}</T>
      <T variant="sub">
        {tr('Seven tiers of three divisions, then Celestial. Your rank shows on your avatar, so friends see it at a glance.')}
      </T>
      <View style={{ marginTop: 10, gap: 4 }}>
        {TIERS.map((tier, i) => {
          const first = i * 3 + 1;
          const last = tier.id === 'celestial' ? TOP_LEVEL : first + 2;
          const here = cur.tier.id === tier.id;
          const got = r.level.n >= first;
          const unlocks = UNLOCKS.filter((u) => u.level >= first && u.level <= last).map((u) => u.name);
          return (
            <View key={tier.id} style={[styles.road, here && styles.roadCur, !got && { opacity: 0.55 }]}>
              <RankBadge level={tier.id === 'celestial' ? TOP_LEVEL : first + 2} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.roadName, { color: got ? tier.ink : colors.muted }]}>
                  {tr(tier.name)}
                  {tier.id === 'celestial' ? '' : tr(' I · II · III')}
                  {here ? <Text style={styles.roadYou}>{tr(' · you: {name}', { name: cur.name })}</Text> : null}
                </Text>
                <Text style={styles.roadSub}>
                  {tr('from {toLocaleString} XP {v}', { toLocaleString: levelStart(tier.id === 'celestial' ? TOP_LEVEL : first).toLocaleString(locale()), v: unlocks.length ? tr(' · unlocks {unlocks}', { unlocks: unlocks.join(', ') }) : '' })}
                </Text>
              </View>
            </View>
          );
        })}
        <Text style={styles.beyond}>{tr('After Celestial it keeps counting: Celestial 2, 3, 4…')}</Text>
      </View>
    </Card>
  );
}

/** Pick what Lune wears and the orb's colours from what you've unlocked. */
function Wardrobe({ r }: { r: Rewards }) {
  const s = useStore()!;
  const look = s.config.look ?? {};
  const outfits: LuneOutfit[] = ['none', ...UNLOCKS.filter((u) => u.kind === 'outfit').map((u) => u.id as LuneOutfit)];
  const orbs: OrbTheme[] = ['aura', ...UNLOCKS.filter((u) => u.kind === 'orb').map((u) => u.id as OrbTheme)];
  const need = (id: string) => UNLOCKS.find((u) => u.id === id)?.level ?? 1;
  const set = (patch: { outfit?: LuneOutfit; orb?: OrbTheme }) => {
    Haptics.selectionAsync();
    s.updateConfig({ look: { ...look, ...patch } });
  };
  return (
    <Card>
      <T variant="h2">{tr('Lune’s wardrobe')}</T>
      <T variant="sub">{tr('What Lune wears on your avatar. New pieces unlock as you rank up.')}</T>
      <View style={styles.wear}>
        {outfits.map((o) => {
          const ok = r.level.n >= need(o);
          const on = (look.outfit ?? 'none') === o;
          return (
            <Pressable
              key={o}
              disabled={!ok}
              onPress={() => set({ outfit: o })}
              accessibilityRole="button"
              accessibilityState={{ selected: on, disabled: !ok }}
              accessibilityLabel={ok ? OUTFIT_NAMES[o] : tr('{v}, unlocks at {name}', { v: OUTFIT_NAMES[o], name: rankOf(need(o)).name })}
              style={[styles.wearItem, on && styles.wearOn]}>
              {ok ? <Lune size={56} still outfit={o} /> : <Icon name="lock.fill" size={18} color={colors.dim} />}
              <Text style={[styles.wearName, !ok && { color: colors.dim }]} numberOfLines={1}>
                {ok ? OUTFIT_NAMES[o] : rankOf(need(o)).name}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <T variant="h2" style={{ marginTop: 14 }}>
        {tr('Orb colours')}
      </T>
      <View style={styles.orbs}>
        {orbs.map((o) => {
          const ok = r.level.n >= need(o);
          const on = (look.orb ?? 'aura') === o;
          const c = ORB_THEMES[o];
          return (
            <Pressable
              key={o}
              disabled={!ok}
              onPress={() => set({ orb: o })}
              accessibilityRole="button"
              accessibilityState={{ selected: on, disabled: !ok }}
              accessibilityLabel={ok ? `${ORB_NAMES[o]} orb` : tr('{v} orb, unlocks at {name}', { v: ORB_NAMES[o], name: rankOf(need(o)).name })}
              style={styles.orbItem}>
              <View style={[styles.orb, on && styles.orbOn]}>
                <LinearGradient
                  colors={[c[1], c[2], c[3]]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
                {ok ? null : <Icon name="lock.fill" size={14} color="#FFFFFF" />}
              </View>
              <Text style={[styles.wearName, !ok && { color: colors.dim }]}>{ok ? ORB_NAMES[o] : rankOf(need(o)).name}</Text>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

/** Personal bests: things that only go up. */
function Records({ r }: { r: Rewards }) {
  const rec = r.records;
  const items: [string, string][] = [
    [String(rec.bestStreak), 'best streak'],
    [String(rec.perfectDays), 'perfect days'],
    [rec.bestWeek.toLocaleString(locale()), tr('best week XP')],
    [rec.steps.toLocaleString(locale()), 'steps done'],
    [`${rec.litres}`, 'litres of water'],
    [String(rec.daysLogged), 'days logged'],
  ];
  return (
    <Card>
      <T variant="h2">{tr('Your records')}</T>
      <View style={styles.recs}>
        {items.map(([v, l]) => (
          <View key={l} style={styles.rec}>
            <Text style={styles.recNum}>{v}</Text>
            <Text style={styles.recLabel}>{l}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

type Section = 'badges' | 'wardrobe' | 'ranks' | 'records';

/**
 * Your rank up top, then the league against your own past weeks, and badges, wardrobe, ranks and
 * records as tabs, so the page stays short.
 */
export function RewardsView({ r }: { r: Rewards }) {
  const { columns } = useLayout();
  const s = useStore();
  const outfit = s?.config.look?.outfit;
  const [section, setSection] = useState<Section>('badges');
  const rank = rankOf(r.level.n);
  const onDark = rank.tier.id === 'celestial';
  const next = rankOf(r.level.n + 1);
  const toNext = r.level.to - r.total;
  const got = r.badges.filter((b) => b.got).length;
  const you = r.league.find((w) => w.you)!;
  const above = r.league.find((w) => w.rank === you.rank - 1);
  const perRow = columns >= 3 ? 6 : columns === 2 ? 4 : 3;

  return (
    <View style={{ gap: 14 }}>
      <Animated.View entering={enter(0)} style={styles.level}>
        {/* The card wears your tier's colours; Celestial is the one dark tier, so its text turns white. */}
        <LinearGradient colors={rank.tier.bg} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <Avatar id={outfit} level={r.level.n} size={84} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.rankLabel, onDark && { color: 'rgba(255,255,255,0.7)' }]}>{tr('Your rank')}</Text>
          <Text style={[styles.levelName, { color: onDark ? rank.tier.ring[0] : rank.tier.ink }]}>{tr(rank.name)}</Text>
          <Text style={[styles.levelSub, onDark && { color: 'rgba(255,255,255,0.8)' }]}>
            {tr('{toLocaleString} XP · {toLocaleString2} to {name}', { toLocaleString: r.total.toLocaleString(locale()), toLocaleString2: toNext.toLocaleString(locale()), name: next.name })}
          </Text>
          <View style={styles.levelBar}>
            <GoalBar p={r.level.p} height={6} />
          </View>
        </View>
      </Animated.View>

      <Animated.View entering={enter(1)}>
        <Pressable onPress={() => router.push('/friends')} accessibilityRole="button" style={styles.friends}>
          <View style={styles.friendsIc}>
            <Icon name="person.2.fill" size={18} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.friendsTitle}>{tr('Friends leaderboard')}</Text>
            <Text style={styles.friendsSub}>{tr('Who finished their rituals today, and everyone’s rank')}</Text>
          </View>
          <Icon name="chevron.right" size={13} color={colors.dim} />
        </Pressable>
      </Animated.View>

      <Animated.View entering={enter(2)}>
        <Card>
          <T variant="h2">{tr('Glow league')}</T>
          <T variant="sub">
            {you.rank === 1
              ? tr('This week is your best of the last five. Keep it there.')
              : above
                ? tr('{v} XP to pass {label}.', { v: above.xp - you.xp + 1, label: above.label.toLowerCase() })
                : tr('You against your own past weeks.')}
          </T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.league}>
            {r.league.map((w) => (
              <View
                key={w.week}
                style={[styles.lrow, w.you && styles.lrowYou]}
                accessible
                accessibilityLabel={`${w.rank}. ${w.label}, ${w.xp} XP`}>
                <View style={[styles.rank, w.you && styles.rankYou]}>
                  {w.you ? (
                    <LinearGradient colors={AURA} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                  ) : null}
                  <Text style={[styles.rankText, w.you && { color: '#FFFFFF' }]}>{w.rank}</Text>
                </View>
                <Text style={[styles.lname, w.you && { color: colors.onInk }]}>{tr(w.label)}</Text>
                <Text style={[styles.lxp, w.you && { color: colors.onInk }]}>{tr('{xp} XP', { xp: w.xp })}</Text>
              </View>
            ))}
          </ScrollView>
        </Card>
      </Animated.View>

      <Animated.View entering={enter(3)} style={{ gap: 12 }}>
        <Seg<Section>
          options={[
            ['badges', tr('Badges {got}/{length}', { got, length: r.badges.length })],
            ['wardrobe', tr('Wardrobe')],
            ['ranks', tr('Ranks')],
            ['records', tr('Records')],
          ]}
          value={section}
          onChange={setSection}
          label={tr('Rewards')}
        />
        {section === 'badges' ? (
          <Card>
            <View style={styles.grid}>
              {r.badges.map((b) => (
                <View
                  key={b.id}
                  style={[styles.badge, { width: `${100 / perRow}%` }]}
                  accessible
                  accessibilityLabel={`${b.name}: ${b.desc}. ${b.got ? tr('Earned') : `${b.have} of ${b.need}`}`}>
                  <Medal badge={b} />
                  <Text style={[styles.bname, !b.got && { color: colors.muted }]} numberOfLines={1}>
                    {tr(b.name)}
                  </Text>
                  <Text style={styles.bdesc} numberOfLines={2}>
                    {b.got ? b.desc : `${b.have}/${b.need}`}
                  </Text>
                </View>
              ))}
            </View>
          </Card>
        ) : section === 'wardrobe' ? (
          <Wardrobe r={r} />
        ) : section === 'ranks' ? (
          <RankRoad r={r} />
        ) : (
          <Records r={r} />
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  friends: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: radius.card,
    backgroundColor: colors.card,
  },
  friendsIc: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.rose,
    alignItems: 'center',
    justifyContent: 'center',
  },
  friendsTitle: { ...font.semibold, fontSize: 16.5, color: colors.text },
  friendsSub: { ...font.regular, fontSize: 13, color: colors.muted, marginTop: 1 },
  avatars: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  avItem: { width: 74, alignItems: 'center', paddingVertical: 8, borderRadius: 20, gap: 4 },
  road: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 18,
  },
  roadCur: { backgroundColor: colors.fill },
  roadDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.fill,
    overflow: 'hidden',
  },
  roadDotOn: {},
  roadNum: { ...font.bold, fontSize: 13, color: colors.muted },
  roadName: { ...font.semibold, fontSize: 15.5, color: colors.text },
  roadYou: { ...font.medium, fontSize: 12.5, color: colors.rose },
  roadSub: { ...font.regular, fontSize: 12.5, color: colors.dim, marginTop: 1 },
  beyond: { ...font.regular, fontSize: 12.5, color: colors.muted, marginTop: 8, paddingHorizontal: 8 },
  wear: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  wearItem: {
    width: 86,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.fill,
    gap: 2,
    minHeight: 92,
    justifyContent: 'center',
  },
  wearOn: { borderWidth: 2, borderColor: colors.ink },
  wearName: { ...font.medium, fontSize: 11, color: colors.text },
  orbs: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 },
  orbItem: { alignItems: 'center', gap: 4 },
  orb: { width: 46, height: 46, borderRadius: 23, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  orbOn: { borderWidth: 2.5, borderColor: colors.ink },
  recs: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  rec: { width: '33.33%', paddingVertical: 10 },
  recNum: { ...font.thin, fontSize: 30, letterSpacing: -1, color: colors.text, fontVariant: ['tabular-nums'] },
  recLabel: { ...font.medium, fontSize: 12, color: colors.muted },
  center: { alignItems: 'center', justifyContent: 'center' },
  level: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 18,
    borderRadius: radius.card,
    borderCurve: 'continuous',
    backgroundColor: colors.ink,
    overflow: 'hidden',
  },
  rankLabel: { ...font.semibold, fontSize: 11.5, letterSpacing: 0.8, textTransform: 'uppercase', color: 'rgba(18,18,20,0.55)' },
  levelName: { ...font.bold, fontSize: 26, letterSpacing: -0.6, color: colors.onInk },
  levelSub: { ...font.medium, fontSize: 13, color: 'rgba(18,18,20,0.7)', marginTop: 2 },
  levelBar: { flexDirection: 'row', marginTop: 10 },
  league: { marginTop: 10, gap: 8 },
  lrow: { alignItems: 'flex-start', gap: 6, padding: 12, borderRadius: 22, backgroundColor: colors.fill, minWidth: 104 },
  lrowYou: { backgroundColor: colors.ink },
  rank: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.fill,
    overflow: 'hidden',
  },
  rankYou: { backgroundColor: 'transparent' },
  rankText: { ...font.bold, fontSize: 13, color: colors.text },
  lname: { ...font.medium, fontSize: 13.5, color: colors.text },
  lxp: { ...font.mono, fontSize: 14, color: colors.muted },
  bhead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8, marginHorizontal: -4 },
  badge: { alignItems: 'center', paddingVertical: 12, paddingHorizontal: 4, gap: 6 },
  bname: { ...font.semibold, fontSize: 12.5, color: colors.text, textAlign: 'center' },
  bdesc: { ...font.regular, fontSize: 11, lineHeight: 14, color: colors.dim, textAlign: 'center', marginTop: -3 },
});
