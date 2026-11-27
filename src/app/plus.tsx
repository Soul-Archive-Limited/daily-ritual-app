import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { SFSymbol } from 'expo-symbols';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/bits';
import { locale, tr } from '@/i18n';
import { perMonth } from '@/logic/price';
import { usePlus, type PlusProduct } from '@/plus/Plus';
import { AURA, colors, font, usePalette } from '@/theme/tokens';

const SITE = 'https://daily-ritual.fragrant-base-6293.workers.dev';

/** The slowly turning aura ring next to the title. Still with Reduce Motion. */
function AuraMark() {
  const reduce = useReducedMotion();
  const r = useSharedValue(0);
  useEffect(() => {
    if (!reduce) r.set(withRepeat(withTiming(1, { duration: 6000, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [reduce, r]);
  const spin = useAnimatedStyle(() => ({
    transform: [{ rotate: `${r.get() * 20}deg` }, { scale: 1 + r.get() * 0.08 }],
  }));
  return (
    <View style={styles.mark}>
      <Animated.View style={[StyleSheet.absoluteFill, spin]}>
        <LinearGradient
          colors={[AURA[0], AURA[1], AURA[2]]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.markRing}
        />
      </Animated.View>
      <View style={styles.markHole} />
    </View>
  );
}

/** What Plus adds. Built in the component so the words follow the app's language. */
const features = (): { title: string; sub: string; icon: SFSymbol }[] => [
  { title: tr('Themes'), sub: tr('Sakura Night, Matcha, Ocean and Gold'), icon: 'paintpalette.fill' },
  { title: tr('App icons'), sub: tr('Sunrise, Mono and Aura on your Home Screen'), icon: 'app.badge.fill' },
  { title: tr('Glow reports'), sub: tr('Monthly before and after, and a timelapse'), icon: 'sparkles' },
  { title: tr('28-day programs'), sub: tr('Calm skin, barrier, SPF habit'), icon: 'calendar' },
];


/**
 * Daily Ritual Plus. Everything free stays free; Plus adds looks and, later, reports and programs.
 * Prices come from the App Store in the shopper's own currency.
 */
export default function PlusScreen() {
  const plus = usePlus();
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const [pick, setPick] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const chosen = plus.products.find((x) => x.id === pick) ?? plus.products[0];

  const buy = async () => {
    if (!chosen || busy) return;
    setBusy(true);
    const ok = await plus.buy(chosen.id);
    setBusy(false);
    if (ok) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    }
  };
  const restore = async () => {
    setBusy(true);
    const ok = await plus.restore();
    setBusy(false);
    setNote(ok ? tr('Plus is back on.') : tr('No Plus purchase found on this Apple Account.'));
  };

  const yearly = plus.products.find((x) => x.kind === 'yearly');
  const cta = chosen?.trialDays
    ? tr('Start {n} days free', { n: chosen.trialDays })
    : chosen?.kind === 'lifetime'
      ? tr('Buy Plus for {price}', { price: chosen.price })
      : tr('Get Plus');
  const until = plus.plan?.until
    ? new Date(plus.plan.until).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })
    : null;

  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom }]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 220 }} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Image
            source={require('@/assets/images/rituals/pm-full.jpg')}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
          {/* Fully the page colour where the title sits, so it reads in every theme (light photo, dark page). */}
          <LinearGradient
            colors={[`${p.bg}00`, `${p.bg}B8`, p.bg]}
            locations={[0.28, 0.6, 0.78]}
            style={StyleSheet.absoluteFill}
          />
        </View>
        <View style={styles.body}>
          <Animated.View entering={FadeInDown.duration(320)} style={styles.titleRow}>
            <AuraMark />
            <Text style={styles.title} accessibilityRole="header">
              Daily Ritual Plus
            </Text>
          </Animated.View>
          <Text style={styles.lead}>{tr('Everything free stays free. Plus is for people who want more.')}</Text>

          <View style={styles.features}>
            {features().map((f, i) => (
              // What you get reads as a plain list (no boxes), so the plans below are clearly what you tap.
              <Animated.View
                key={f.title}
                entering={FadeInDown.duration(320).delay(60 + i * 40)}
                style={styles.feature}>
                <View style={styles.featureIcon}>
                  <Icon name={f.icon} size={18} color={AURA[1]} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.featureTitle}>{f.title}</Text>
                  <Text style={styles.featureSub}>{f.sub}</Text>
                </View>
              </Animated.View>
            ))}
          </View>

          {plus.active ? (
            <View style={styles.have}>
              <Icon name="checkmark.seal.fill" size={22} color={colors.sage} />
              <View style={{ flex: 1 }}>
                <Text style={styles.haveTitle}>{tr('You have Plus')}</Text>
                <Text style={styles.haveSub}>
                  {until ? tr('Renews or ends on {date}', { date: until }) : tr('Yours for good. Thank you.')}
                </Text>
              </View>
            </View>
          ) : plus.loading ? (
            <ActivityIndicator style={{ marginTop: 24 }} />
          ) : plus.products.length ? (
            <View accessibilityRole="radiogroup" style={styles.plans}>
              <Text style={styles.choose}>{tr('Choose your plan')}</Text>
              {yearly ? (
                <Plan
                  p={yearly}
                  on={chosen?.id === yearly.id}
                  onPress={() => setPick(yearly.id)}
                  big
                  title={tr('Yearly')}
                  price={yearly.price}
                  sub={[
                    perMonth(yearly) ? tr('{price} a month', { price: perMonth(yearly) }) : '',
                    yearly.trialDays ? tr('{n} days free', { n: yearly.trialDays }) : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                />
              ) : null}
              <View style={styles.planRow}>
                {plus.products
                  .filter((x) => x.kind !== 'yearly')
                  .map((x) => (
                    <Plan
                      key={x.id}
                      p={x}
                      on={chosen?.id === x.id}
                      onPress={() => setPick(x.id)}
                      title={x.kind === 'monthly' ? tr('Monthly') : tr('Lifetime')}
                      price={x.price}
                      sub={x.kind === 'monthly' ? tr('Billed monthly') : tr('One payment')}
                    />
                  ))}
              </View>
            </View>
          ) : (
            <View style={styles.notYet}>
              <Text style={styles.haveTitle}>{tr('Plus isn’t on sale yet')}</Text>
              <Text style={styles.haveSub}>
                {plus.available
                  ? tr('Prices show here as soon as Plus opens in the App Store.')
                  : tr('Update Daily Ritual from TestFlight or the App Store to get Plus.')}
              </Text>
            </View>
          )}
          {plus.setTesting ? (
            <Pressable onPress={() => plus.setTesting?.(!plus.active)} style={styles.testing}>
              <Text style={styles.link}>{plus.active ? 'Testing: turn Plus off' : 'Testing: turn Plus on'}</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>

      <Pressable
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel={tr('Close')}
        hitSlop={8}
        style={[styles.close, { top: insets.top + 10 }]}>
        <Icon name="xmark" size={15} color="#16141A" />
      </Pressable>

      <View style={[styles.foot, { paddingBottom: insets.bottom + 14 }]}>
        <LinearGradient
          colors={[`${p.bg}00`, p.bg]}
          locations={[0, 0.3]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        {plus.active ? (
          plus.plan?.until == null ? null : (
            <Pressable
              onPress={() => Linking.openURL('https://apps.apple.com/account/subscriptions')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.cta, styles.ctaLine, pressed && { opacity: 0.8 }]}>
              <Text style={[styles.ctaText, { color: colors.text }]}>{tr('Manage subscription')}</Text>
            </Pressable>
          )
        ) : chosen ? (
          <>
            <Pressable
              onPress={buy}
              disabled={busy}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.cta,
                pressed && { transform: [{ scale: 0.98 }] },
                busy && { opacity: 0.6 },
              ]}>
              {busy ? <ActivityIndicator color={p.onInk} /> : <Text style={styles.ctaText}>{cta}</Text>}
            </Pressable>
            <Text style={styles.small}>
              {/* What happens after the free days and that it renews: Apple asks for both (3.1.2). */}
              {chosen.kind === 'lifetime'
                ? tr('One payment, no subscription.')
                : chosen.trialDays
                  ? chosen.kind === 'yearly'
                    ? tr('Free for {n} days, then {price} a year. Renews every year until you cancel in Settings; we remind you 2 days before the free days end.', { n: chosen.trialDays, price: chosen.price })
                    : tr('Free for {n} days, then {price} a month. Renews every month until you cancel in Settings; we remind you 2 days before the free days end.', { n: chosen.trialDays, price: chosen.price })
                  : chosen.kind === 'yearly'
                    ? tr('{price} a year. Renews every year until you cancel in Settings.', { price: chosen.price })
                    : tr('{price} a month. Renews every month until you cancel in Settings.', { price: chosen.price })}
            </Text>
          </>
        ) : null}
        <View style={styles.links}>
          {!plus.active && plus.available ? (
            <Pressable onPress={restore} accessibilityRole="button" hitSlop={8}>
              <Text style={styles.link}>{tr('Restore purchase')}</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={() => WebBrowser.openBrowserAsync(`${SITE}/terms`)} accessibilityRole="link" hitSlop={8}>
            <Text style={styles.link}>{tr('Terms of use')}</Text>
          </Pressable>
          <Pressable
            onPress={() => WebBrowser.openBrowserAsync(`${SITE}/privacy`)}
            accessibilityRole="link"
            hitSlop={8}>
            <Text style={styles.link}>{tr('Privacy policy')}</Text>
          </Pressable>
        </View>
        {note ? <Text style={styles.small}>{note}</Text> : null}
      </View>
    </View>
  );
}

function Plan({
  on,
  onPress,
  title,
  price,
  sub,
  big,
}: {
  p: PlusProduct;
  on: boolean;
  onPress: () => void;
  title: string;
  price: string;
  sub: string;
  big?: boolean;
}) {
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      style={[styles.plan, big && styles.planBig, on && styles.planOn]}>
      {big ? (
        <>
          <View style={[styles.radio, on && styles.radioOn]}>{on ? <View style={styles.radioDot} /> : null}</View>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={styles.planHead}>
              <Text style={[styles.planTitle, { fontSize: 17 }]}>{title}</Text>
              <View style={styles.best}>
                <Text style={styles.bestText}>{tr('Best value')}</Text>
              </View>
            </View>
            {sub ? <Text style={styles.planSub}>{sub}</Text> : null}
          </View>
          <Text style={[styles.price, { fontSize: 24 }]}>{price}</Text>
        </>
      ) : (
        <>
          <View style={styles.planHead}>
            <Text style={styles.planTitle}>{title}</Text>
            <View style={[styles.radio, styles.radioSmall, on && styles.radioOn]}>{on ? <View style={styles.radioDot} /> : null}</View>
          </View>
          <Text style={styles.price}>{price}</Text>
          {sub ? <Text style={styles.planSub}>{sub}</Text> : null}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  hero: { height: 270 },
  // A readable column on iPad; the photo above stays full width.
  body: { paddingHorizontal: 18, marginTop: -70, gap: 12, width: '100%', maxWidth: 680, alignSelf: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { width: 34, height: 34 },
  markRing: { flex: 1, borderRadius: 17 },
  markHole: { position: 'absolute', top: 9, left: 9, right: 9, bottom: 9, borderRadius: 8, backgroundColor: colors.bg },
  title: { ...font.semibold, fontSize: 30, letterSpacing: -0.9, color: colors.text },
  lead: { ...font.medium, fontSize: 16, color: colors.muted },
  features: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, columnGap: 12, marginTop: 6, marginBottom: 4 },
  feature: { width: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  featureIcon: { width: 22, alignItems: 'center', paddingTop: 1 },
  featureTitle: { ...font.bold, fontSize: 14.5, color: colors.text },
  featureSub: { ...font.medium, fontSize: 12.5, color: colors.dim, lineHeight: 16 },
  choose: { ...font.semibold, fontSize: 12.5, letterSpacing: 1, color: colors.dim, textTransform: 'uppercase', marginTop: 8, marginLeft: 2 },
  plans: { gap: 10, marginTop: 4 },
  planRow: { flexDirection: 'row', gap: 10 },
  plan: {
    flex: 1,
    padding: 14,
    paddingHorizontal: 16,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.line2,
    gap: 2,
    boxShadow: '0 16px 30px -24px rgba(22,20,26,0.45)',
  },
  planHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  price: { ...font.light, fontSize: 22, color: colors.text, fontVariant: ['tabular-nums'], marginTop: 4 },
  radioSmall: { width: 18, height: 18, borderRadius: 9 },
  planBig: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 18,
    borderRadius: 24,
  },
  planOn: { borderColor: colors.ink, borderWidth: 2.5 },
  planTitle: { ...font.bold, fontSize: 15, color: colors.text },
  planSub: { ...font.medium, fontSize: 13, color: colors.dim, marginTop: 1 },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.line2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.onInk },
  best: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999, backgroundColor: colors.roseSoft },
  bestText: { ...font.bold, fontSize: 12, color: colors.roseInk },
  have: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 20,
    backgroundColor: colors.card,
    marginTop: 4,
  },
  notYet: { padding: 16, borderRadius: 20, backgroundColor: colors.card, marginTop: 4, gap: 4 },
  haveTitle: { ...font.bold, fontSize: 16, color: colors.text },
  haveSub: { ...font.medium, fontSize: 13.5, color: colors.muted },
  testing: { alignSelf: 'center', padding: 8 },
  close: {
    position: 'absolute',
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  foot: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 30,
    gap: 10,
    alignItems: 'center',
  },
  cta: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 680 - 36,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaLine: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line2 },
  ctaText: { ...font.semibold, fontSize: 17, color: colors.onInk },
  small: { ...font.medium, fontSize: 12.5, color: colors.dim, textAlign: 'center', lineHeight: 17 },
  links: { flexDirection: 'row', gap: 18 },
  link: { ...font.semibold, fontSize: 13, color: colors.muted },
});
