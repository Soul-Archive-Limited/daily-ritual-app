import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Bar, CountUp, Icon, IconTile } from '@/components/bits';
import { SheetBody } from '@/components/SheetBody';
import { SheetDone } from '@/components/SheetDone';
import { SkinStory } from '@/components/skin/SkinStory';
import { Button, Card, T } from '@/components/ui';
import { useStore } from '@/data/store';
import { locale, tn, tr } from '@/i18n';
import { parseKey, todayKey } from '@/logic/dates';
import { infoCache, monthOf, pct, shiftMonth, signed } from '@/logic/progress';
import { glowReport } from '@/logic/report';
import { usePlus } from '@/plus/Plus';
import { METRICS, WORD } from '@/skin/model';
import { compareReads, READ_KEYS } from '@/skin/read';
import { checkinPhotoUri } from '@/skin/photos';
import { AURA, colors, font, minTouch, SLOTS } from '@/theme/tokens';

const enter = (i: number) => FadeInDown.duration(360).delay(50 * Math.min(i, 6));
const monthName = (mk: string) => parseKey(`${mk}-01`).toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
const short = (k: string) => parseKey(k).toLocaleDateString(locale(), { day: 'numeric', month: 'short' });

/**
 * Glow report (Plus): one month of your routine and your skin on a page, against the month before,
 * with the month's before-and-after and timelapse. "Share" makes an image of the top card only.
 * Without Plus the headline shows and the rest waits behind the Plus button.
 */
export default function Report() {
  const s = useStore();
  const plus = usePlus();
  const today = todayKey();
  const params = useLocalSearchParams<{ month?: string }>();
  const [mk, setMk] = useState(params.month && /^\d{4}-\d{2}$/.test(params.month) ? params.month : monthOf(today));
  const shot = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState(false);

  const info = useMemo(() => (s ? infoCache(s.config, s.steps, s.days, today) : null), [s, today]);
  const r = useMemo(
    () => (s && info ? glowReport(mk, info, s.days, s.steps, s.checkins, s.config.startedAt, today) : null),
    [s, info, mk, today],
  );
  if (!s || !r) return <View style={styles.screen} />;

  const canBack = mk > monthOf(s.config.startedAt);
  const canNext = mk < monthOf(today);
  const avg = r.m.avg != null ? pct(r.m.avg) : null;
  const delta = avg != null && r.prevAvg != null ? avg - pct(r.prevAvg) : null;
  const a = r.photos ? checkinPhotoUri(r.photos.before.photos.front) : null;
  const b = r.photos && r.photos.after.id !== r.photos.before.id ? checkinPhotoUri(r.photos.after.photos.front) : null;
  const locked = !plus.active;
  const overall = r.skin.find((x) => x.metric === 'overall');

  const share = async () => {
    if (!shot.current || busy) return;
    setBusy(true);
    try {
      Haptics.selectionAsync();
      const { captureRef } = await import('react-native-view-shot');
      const uri = await captureRef(shot, { format: 'jpg', quality: 0.92, result: 'tmpfile' });
      await Share.share({ url: uri });
    } catch {
      // Share closed, or this build can't make the image: nothing to do.
    } finally {
      setBusy(false);
    }
  };

  return (
    <SheetBody style={{ padding: 16, gap: 14, paddingBottom: 80 }}>
      <SheetDone />

      <View style={styles.monthRow}>
        <Arrow icon="chevron.left" label={tr('Previous month')} disabled={!canBack} onPress={() => setMk(shiftMonth(mk, -1))} />
        <Text style={styles.month} accessibilityRole="header">
          {monthName(mk)}
        </Text>
        <Arrow icon="chevron.right" label={tr('Next month')} disabled={!canNext} onPress={() => setMk(shiftMonth(mk, 1))} />
      </View>

      {/* The card that "Share" turns into an image. */}
      <Animated.View entering={enter(0)}>
        <View ref={shot} collapsable={false} style={styles.hero}>
          <LinearGradient
            colors={[`${AURA[0]}55`, `${AURA[1]}33`, `${AURA[2]}22`]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <Text style={styles.kicker}>{tr('Glow report').toUpperCase()}</Text>
          <Text style={styles.heroMonth}>{monthName(mk)}</Text>
          {avg != null ? (
            <View style={styles.bigRow}>
              <CountUp key={mk} value={avg} suffix="%" style={styles.big} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.bigLabel}>{tr('of your routine, on the days you logged')}</Text>
                {delta != null ? (
                  <Text style={[styles.delta, { color: delta >= 0 ? colors.sage : colors.gold }]}>
                    {tr('{d} points vs last month', { d: signed(delta) })}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : (
            <Text style={styles.bigLabel}>{tr('Nothing logged this month yet.')}</Text>
          )}
          <View style={styles.stats}>
            <Stat n={r.m.perfect} label={tn(r.m.perfect, 'perfect day', 'perfect days')} />
            <Stat n={r.m.bestRun} label={tr('longest run')} />
            <Stat n={r.m.cnt} label={tn(r.m.cnt, 'day logged', 'days logged')} />
          </View>
          {a && !locked ? (
            <View style={styles.pair}>
              <Photo uri={a} label={short(r.photos!.before.date)} />
              {b ? <Photo uri={b} label={short(r.photos!.after.date)} /> : null}
            </View>
          ) : null}
          {overall && !locked ? (
            <Text style={styles.heroSkin}>
              {tr('Skin: {from} → {to}', { from: WORD[overall.from], to: WORD[overall.to] })}
            </Text>
          ) : null}
          <Text style={styles.brand}>Daily Ritual</Text>
        </View>
      </Animated.View>

      {locked ? (
        <Animated.View entering={enter(1)}>
          <Card style={{ gap: 12, alignItems: 'flex-start' }}>
            <IconTile name="sparkles" color={colors.rose} />
            <T variant="h2">{tr('The full report comes with Plus')}</T>
            <T variant="sub">
              {tr('Your before and after, skin scores from the first to the last check-in, each routine, sunscreen days and a timelapse of the month.')}
            </T>
            <Button label={tr('See Plus')} onPress={() => router.push('/plus')} />
          </Card>
        </Animated.View>
      ) : (
        <>
          <Animated.View entering={enter(1)}>
            <Button label={busy ? tr('Making the image…') : tr('Share this card')} icon="square.and.arrow.up" kind="line" onPress={share} />
          </Animated.View>

          <Animated.View entering={enter(2)}>
            <Card style={{ gap: 12 }}>
              <T variant="h2">{tr('Each routine')}</T>
              {r.slots.map((x) => {
                const meta = SLOTS.find((z) => z.id === x.id)!;
                return x.p == null ? null : (
                  <View key={x.id} style={{ gap: 6 }}>
                    <View style={styles.between}>
                      <Text style={styles.rowName}>{tr(meta.name)}</Text>
                      <Text style={styles.rowVal}>{pct(x.p)}%</Text>
                    </View>
                    <Bar p={x.p} color={meta.color} height={6} />
                  </View>
                );
              })}
              {r.m.best ? (
                <T variant="sub">
                  {tr('Most reliable: {name} ({p}%).', { name: tr(r.m.best.step.name), p: pct(r.m.best.p) })}
                </T>
              ) : null}
            </Card>
          </Animated.View>

          <Animated.View entering={enter(3)}>
            <Card style={{ gap: 10 }}>
              <T variant="h2">{tr('Habits')}</T>
              {r.spf ? (
                <Habit
                  icon="sun.max.fill"
                  color={colors.morning}
                  title={tr('Sunscreen on {n} of {of} days', { n: r.spf.done, of: r.spf.of })}
                  p={r.spf.done / r.spf.of}
                />
              ) : null}
              {r.m.water != null ? (
                <Habit
                  icon="drop.fill"
                  color={colors.health}
                  title={tr('{l} L of water a day on average', { l: +(r.m.water / 1000).toFixed(1) })}
                />
              ) : null}
              <Habit
                icon="figure.run"
                color={colors.activity}
                title={tn(r.active, 'Active on {n} day', 'Active on {n} days')}
              />
            </Card>
          </Animated.View>

          <Animated.View entering={enter(4)}>
            <Card style={{ gap: 10 }}>
              <T variant="h2">{tr('Skin this month')}</T>
              {r.checkins.length === 0 && !r.reads ? (
                <T variant="sub">{tr('No skin check-ins this month. A check-in every few days fills this in.')}</T>
              ) : r.skin.length ? (
                r.skin.map((x) => {
                  const name = METRICS.find(([m]) => m === x.metric)![1];
                  const d = x.to - x.from;
                  return (
                    <View key={x.metric} style={styles.between}>
                      <Text style={styles.rowName}>{tr(name)}</Text>
                      <Text style={styles.rowVal}>
                        {x.from} → {x.to}{' '}
                        <Text style={{ color: d > 0 ? colors.sage : d < 0 ? colors.gold : colors.dim }}>
                          ({signed(d)})
                        </Text>
                      </Text>
                    </View>
                  );
                })
              ) : (
                <T variant="sub">
                  {tn(r.checkins.length, '{n} check-in this month. Two rated ones show the change.', '{n} check-ins this month. Two rated ones show the change.')}
                </T>
              )}
              {r.reads && r.reads.first !== r.reads.last ? (
                <View style={{ gap: 6, marginTop: 4 }}>
                  <Text style={[styles.rowName, { color: colors.dim, fontSize: 13 }]}>{tr('Skin read, first to last photo')}</Text>
                  {compareReads(r.reads.first, r.reads.last).map((c) => (
                    <View key={c.key} style={styles.between}>
                      <Text style={styles.rowName}>{tr(READ_KEYS.find((k) => k.key === c.key)!.name)}</Text>
                      <Text style={styles.rowVal}>
                        {c.from} → {c.to}{' '}
                        <Text style={{ color: c.better === true ? colors.sage : c.better === false ? colors.gold : colors.dim }}>
                          ({signed(c.to - c.from)})
                        </Text>
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
              {r.skin.length || r.reads ? (
                <T variant="sub">{tr('Light and angle change a photo more than a month of routine does.')}</T>
              ) : null}
            </Card>
          </Animated.View>

          {r.checkins.filter((c) => c.photos.front).length >= 2 ? (
            <Animated.View entering={enter(5)}>
              <SkinStory checkins={[...r.checkins].reverse()} />
            </Animated.View>
          ) : null}

          {r.m.worst ? (
            <Animated.View entering={enter(6)}>
              <Card style={{ gap: 8 }}>
                <T variant="h2">{tr('For next month')}</T>
                <T variant="sub">
                  {tr('{name} was done on {p}% of its days. It’s the one to watch next month.', {
                    name: tr(r.m.worst.step.name),
                    p: pct(r.m.worst.p),
                  })}
                </T>
              </Card>
            </Animated.View>
          ) : null}
        </>
      )}
    </SheetBody>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.statN}>{n}</Text>
      <Text style={styles.statL}>{label}</Text>
    </View>
  );
}

function Photo({ uri, label }: { uri: string; label: string }) {
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <Image source={{ uri }} style={styles.photo} contentFit="cover" />
      <Text style={styles.photoL}>{label}</Text>
    </View>
  );
}

function Habit({ icon, color, title, p }: { icon: Parameters<typeof Icon>[0]['name']; color: typeof colors.sage; title: string; p?: number }) {
  return (
    <View style={{ gap: 6 }}>
      <View style={[styles.between, { justifyContent: 'flex-start', gap: 10 }]}>
        <Icon name={icon} size={15} color={color} />
        <Text style={[styles.rowName, { flex: 1 }]}>{title}</Text>
      </View>
      {p != null ? <Bar p={p} color={color} height={4} /> : null}
    </View>
  );
}

function Arrow({ icon, label, disabled, onPress }: { icon: 'chevron.left' | 'chevron.right'; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.arrow, { opacity: disabled ? 0.3 : pressed ? 0.6 : 1 }]}>
      <Icon name={icon} size={15} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  month: { ...font.semibold, fontSize: 17, color: colors.text },
  arrow: { width: minTouch, height: minTouch, borderRadius: minTouch / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.fill },
  hero: { borderRadius: 26, padding: 20, gap: 14, overflow: 'hidden', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  kicker: { ...font.semibold, fontSize: 11.5, letterSpacing: 1.4, color: colors.dim },
  heroMonth: { ...font.light, fontSize: 30, color: colors.text, marginTop: -8 },
  bigRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  big: { ...font.thin, fontSize: 64, color: colors.text, fontVariant: ['tabular-nums'] },
  bigLabel: { ...font.medium, fontSize: 14.5, color: colors.muted },
  delta: { ...font.semibold, fontSize: 14 },
  stats: { flexDirection: 'row', gap: 10 },
  statN: { ...font.light, fontSize: 26, color: colors.text, fontVariant: ['tabular-nums'] },
  statL: { ...font.medium, fontSize: 12.5, color: colors.dim },
  pair: { flexDirection: 'row', gap: 10 },
  photo: { width: '100%', aspectRatio: 3 / 4, borderRadius: 16, backgroundColor: colors.fill },
  photoL: { ...font.mono, fontSize: 12, color: colors.dim, textAlign: 'center' },
  heroSkin: { ...font.semibold, fontSize: 15, color: colors.text },
  brand: { ...font.semibold, fontSize: 11.5, letterSpacing: 0.6, color: colors.dim, textAlign: 'right' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowName: { ...font.medium, fontSize: 15, color: colors.text },
  rowVal: { ...font.mono, fontSize: 14, color: colors.muted },
});
