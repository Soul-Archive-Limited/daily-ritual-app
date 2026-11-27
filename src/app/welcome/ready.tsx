import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useMemo, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/bits';
import { SlideToConfirm } from '@/components/glow/SlideToConfirm';
import { isSetupPreview, setSetupPreview } from '@/components/welcome/preview';
import { Lune } from '@/components/Lune';
import { FaceScan } from '@/components/skin/FaceScan';
import { withSystemPrompt } from '@/components/systemPrompt';
import { useDraft } from '@/components/welcome/draft';
import { CARE, exampleFor } from '@/data/care';
import { buildSteps, CATALOG, minutesFor } from '@/data/starters';
import { deviceTz, useSetup } from '@/data/store';
import { putCheckin, setKv } from '@/db/repo';
import type { Config, Goal, GoalState } from '@/db/types';
import { WD, todayKey } from '@/logic/dates';
import { gentleExfoliateDays } from '@/logic/schedule';
import { setupAdvice } from '@/logic/setupAdvice';
import { askForNotifications } from '@/notifications/schedule';
import type { Angle, Checkin } from '@/skin/model';
import { keepCheckinPhoto } from '@/skin/photos';
import { canFaceScan } from 'face-scan';
import { colors, font, radius, SLOTS } from '@/theme/tokens';
import { onDevice, tn, tr } from '@/i18n';

const now = () => Date.now();
const REMINDERS = { am: '08:30', pm: '22:30' };
const WHEN = { shampoo: 'wash nights', exfoliate: 'exfoliation nights' } as const;

/** One permission with its reason; tapping asks. Optional: the app works fully without either. */
function Ask({ icon, title, text, on, onPress }: { icon: 'bell' | 'location' | 'faceid'; title: string; text: string; on: boolean | null; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={on != null}
      accessibilityRole="button"
      accessibilityState={{ checked: !!on }}
      accessibilityLabel={`${title}. ${text}`}
      style={styles.ask}>
      <View style={[styles.askIc, on && { backgroundColor: colors.sage }]}>
        <Icon name={on ? 'checkmark' : icon} size={15} color={on ? colors.sageInk : colors.text} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.askTitle}>{tr(title)}</Text>
        <Text style={styles.askText}>{on === false ? tr('Not now. Turn it on any time in Profile.') : text}</Text>
      </View>
      {on == null ? <Text style={styles.allow}>{tr('Allow')}</Text> : null}
    </Pressable>
  );
}

/**
 * The reveal: the routine as Today will show it, editable (add a product, remove a step, or go back and
 * change them), two optional permissions with their reasons, then a slide into the first day.
 */
export default function Ready() {
  const { draft, set } = useDraft();
  const [notify, setNotify] = useState<boolean | null>(null);
  const [where, setWhere] = useState<boolean | null>(null);
  // Day one photos from the optional face scan, saved as the first skin check-in.
  const [canScan] = useState(canFaceScan);
  const [scanning, setScanning] = useState(false);
  const [scan, setScan] = useState<Partial<Record<Angle, string>>>({});
  const scanned = Object.keys(scan).length > 0;
  const { finishSetup } = useSetup();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  // Built once, so the ids shown here are the ones saved.
  const steps = useMemo(
    () => buildSteps(draft.keys, draft.own, draft.skin ?? undefined, draft.products),
    [draft],
  );
  const advice = useMemo(() => setupAdvice(steps, draft.goals, draft.skin), [steps, draft.goals, draft.skin]);
  // Whether a tip's step is already in (from the catalogue or as their own step).
  const added = (k: string) => draft.keys.includes(k) || draft.own.some((o) => `${o.slot}:${o.name}` === k);
  // Add a tip's step, with an example product at their budget when they've picked one (editable below).
  const addTip = (t: { key?: string; care?: string }) => {
    if (!t.key || added(t.key)) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const c = t.care ? CARE[t.care] : null;
    const example = c && draft.budget ? exampleFor(c, draft.budget, draft.region) : '';
    if (CATALOG.some((x) => x.key === t.key)) {
      set({
        keys: [...draft.keys, t.key],
        ...(example && !draft.products[t.key] ? { products: { ...draft.products, [t.key]: example } } : {}),
      });
    } else if (c) {
      set({
        own: [...draft.own, { slot: c.slot, name: c.name, on: c.on, note: c.note }],
        ...(example ? { products: { ...draft.products, [`own:${c.slot}:${c.name}`]: example } } : {}),
      });
    }
  };
  // The setup key of each step, to edit or remove it here.
  const keyOf = (x: { slot: string; name: string }) =>
    draft.own.some((o) => o.slot === x.slot && o.name === x.name) ? `own:${x.slot}:${x.name}` : `${x.slot}:${x.name}`;
  const remove = (k: string) => {
    Haptics.selectionAsync();
    if (k.startsWith('own:')) set((d) => ({ own: d.own.filter((o) => `own:${o.slot}:${o.name}` !== k) }));
    else set((d) => ({ keys: d.keys.filter((x) => x !== k) }));
  };
  const exfoliate = gentleExfoliateDays(draft.washDays);
  const days = (list: number[]) => [...list].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => WD[d]).join(', ');

  // The slide springs back while saving; ignore a second slide.
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const start = async () => {
    if (isSetupPreview()) {
      // A preview from Profile: nothing is saved; back to Today as it was.
      setSetupPreview(false);
      router.dismissTo('/');
      return;
    }
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    const config: Config = {
      name: draft.name.trim(),
      startedAt: todayKey(),
      shampooDays: [...draft.washDays].sort(),
      // Exfoliation gets its own (gentler) days from the start; change them on Routine › Schedule.
      exfoliateDays: exfoliate,
      exfoliateMode: true,
      // Weight and BMI stay out of the way until turned on in Profile.
      body: false,
      checkinEvery: 7,
      reminders: REMINDERS,
      lastTz: deviceTz(),
      ...(draft.skin ? { skinType: draft.skin } : {}),
      ...(draft.goals.length
        ? {
            goals: draft.goals,
            goalLog: Object.fromEntries(draft.goals.map((g) => [g, { since: todayKey() }])) as Partial<Record<Goal, GoalState>>,
          }
        : {}),
      ...(draft.budget ? { budget: draft.budget } : {}),
      region: draft.region,
      ...(notify != null ? { notify: { on: notify } } : {}),
    };
    await setKv(db, 'tutorial', 'pending');
    if (scanned) {
      const k = todayKey();
      const photos: Checkin['photos'] = {};
      try {
        for (const [a, uri] of Object.entries(scan) as [Angle, string][]) photos[a] = keepCheckinPhoto(uri, k, a);
        const first: Checkin = { id: `ck-${k}`, date: k, photos, scores: {}, irritation: 'none', note: tr('Day one'), at: now() };
        await putCheckin(db, first);
      } catch {
        // The routine matters more than the photos: carry on without them.
      }
    }
    await finishSetup(config, steps);
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.screen, { paddingTop: insets.top + 12 }]}>
      <View style={styles.bar}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={tr('Back')}
          style={styles.back}
          hitSlop={6}>
          <Icon name="chevron.left" size={16} color={colors.text} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <Animated.View entering={FadeInDown.duration(420)} style={styles.hello}>
          <Lune mood="cheer" size={72} />
          <View style={{ flex: 1 }}>
            <Text style={styles.thin} accessibilityRole="header">
              {tr('Your routine')}
            </Text>
            <Text style={styles.bold}>{tr('is ready{v}.', { v: draft.name.trim() ? `, ${draft.name.trim()}` : '' })}</Text>
          </View>
        </Animated.View>
        <Text style={styles.meta}>
          {tn(steps.length, '{n} step · about {minutesFor} min a day', '{n} steps · about {minutesFor} min a day', { minutesFor: minutesFor(steps.length / 2) })}
        </Text>

        {/* How the routine looks: what's covered, and up to three ideas (only added with a tap). */}
        <View style={styles.check}>
          <Text style={styles.checkTitle}>{tr('How your routine looks')}</Text>
          {advice.good.slice(0, 2).map((g) => (
            <View key={g} style={styles.line}>
              <Icon name="checkmark.circle.fill" size={15} color={colors.sage} />
              <Text style={styles.lineText}>{g}</Text>
            </View>
          ))}
          {advice.tips.map((t) => (
            <View key={t.text} style={styles.line}>
              <Icon name="plus.circle" size={15} color={colors.gold} />
              <Text style={[styles.lineText, { flex: 1 }]}>{tr(t.text)}</Text>
              {t.key && !added(t.key) ? (
                <Pressable
                  onPress={() => addTip(t)}
                  accessibilityRole="button"
                  accessibilityLabel={`Add: ${t.text}`}
                  hitSlop={8}
                  style={styles.add}>
                  <Text style={styles.addText}>{tr('Add')}</Text>
                </Pressable>
              ) : null}
            </View>
          ))}
          {advice.careful.map((c) => (
            <View key={c} style={styles.line}>
              <Icon name="exclamationmark.circle" size={15} color={colors.muted} />
              <Text style={[styles.lineText, { color: colors.muted }]}>{c}</Text>
            </View>
          ))}
          {!advice.tips.length && !advice.careful.length ? (
            <Text style={[styles.lineText, { color: colors.muted }]}>{tr('Nothing to add. A routine you’ll keep beats a long one.')}</Text>
          ) : null}
          <Text style={styles.disclaimer}>{tr('General care tips, not medical advice. For skin concerns, see a dermatologist.')}</Text>
        </View>

        {SLOTS.map((sl, i) => {
          const list = steps.filter((x) => x.slot === sl.id);
          if (!list.length) return null;
          return (
            <Animated.View key={sl.id} entering={FadeInDown.duration(380).delay(100 + i * 80)} style={styles.card}>
              <View style={styles.head}>
                <View style={[styles.dot, { backgroundColor: sl.color }]} />
                <Text style={styles.cname}>{tr(sl.name)}</Text>
                <Text style={styles.count}>{list.length}</Text>
              </View>
              {list.map((x, j) => {
                const k = keyOf(x);
                return (
                  <View key={x.id} style={[styles.row, j > 0 && styles.rowLine]}>
                    <Text style={styles.n}>{j + 1}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name}>
                        {tr(x.name)}
                        {x.on === 'shampoo' || x.on === 'exfoliate' ? (
                          <Text style={styles.tag}>{`  ${WHEN[x.on]}`}</Text>
                        ) : null}
                      </Text>
                      {x.type !== 'water' ? (
                        <TextInput
                          value={draft.products[k] ?? ''}
                          onChangeText={(v) => set((d) => ({ products: { ...d.products, [k]: v } }))}
                          placeholder={tr('Product you use (optional)')}
                          placeholderTextColor={colors.dim}
                          returnKeyType="done"
                          style={styles.product}
                          accessibilityLabel={tr('Product for {name}', { name: x.name })}
                        />
                      ) : null}
                    </View>
                    <Pressable
                      onPress={() => remove(k)}
                      accessibilityRole="button"
                      accessibilityLabel={tr('Remove {name}', { name: x.name })}
                      hitSlop={8}
                      style={styles.x}>
                      <Icon name="xmark" size={12} color={colors.muted} />
                    </Pressable>
                  </View>
                );
              })}
            </Animated.View>
          );
        })}

        {steps.some((x) => x.on === 'shampoo' || x.on === 'exfoliate') ? (
          <Text style={styles.note}>
            {tr('Wash nights: {days}. {v}', { days: days(draft.washDays), v: steps.some((x) => x.on === 'exfoliate') ? ` Exfoliation: ${days(exfoliate)}, to start gently.` : '' })}
          </Text>
        ) : null}
        <Pressable
          onPress={() => {
            set({ goTo: 'routine' });
            router.back();
          }}
          accessibilityRole="button"
          style={styles.change}>
          <Icon name="pencil" size={14} color={colors.text} />
          <Text style={styles.changeText}>{tr('Change steps')}</Text>
        </Pressable>

        <View style={styles.asks}>
          <Ask
            icon="bell"
            title={tr('Reminders')}
            text={tr('At {am} and {pm} your local time, only if that routine isn’t done. Change the times later.', { am: REMINDERS.am, pm: REMINDERS.pm })}
            on={notify}
            onPress={async () => {
              Haptics.selectionAsync();
              setNotify(await askForNotifications());
            }}
          />
          <View style={styles.sep} />
          <Ask
            icon="location"
            title={tr('Sun and UV where you are')}
            text={onDevice(tr('So Lune can tell you today’s UV and when to reapply sunscreen. Used on this iPhone only.'))}
            on={where}
            onPress={async () => {
              Haptics.selectionAsync();
              setWhere((await withSystemPrompt(() => Location.requestForegroundPermissionsAsync())).granted);
            }}
          />
          {canScan ? (
            <>
              <View style={styles.sep} />
              <Ask
                icon="faceid"
                title={tr('Day-one face scan')}
                text={onDevice(tr('Like setting up Face ID: look ahead, turn left and right. Your “before”, to compare as weeks go by. Photos stay on this iPhone.'))}
                on={scanned ? true : null}
                onPress={() => {
                  Haptics.selectionAsync();
                  setScanning(true);
                }}
              />
            </>
          ) : null}
        </View>
        <Text style={styles.note}>{onDevice(tr('Rename or reorder steps any time on the Routine tab. Everything stays on this iPhone.'))}</Text>
      </ScrollView>
      {canScan ? (
        <FaceScan
          visible={scanning}
          onClose={() => setScanning(false)}
          onDone={(photos) => {
            setScan(photos);
            setScanning(false);
          }}
        />
      ) : null}
      <View style={[styles.foot, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <SlideToConfirm label={saving ? tr('Setting up…') : tr('Start my first day')} icon="arrow.right" onConfirm={start} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  bar: { paddingHorizontal: 20, width: '100%', maxWidth: 600, alignSelf: 'center' },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 6px 18px -8px rgba(0,0,0,0.18)',
  },
  body: { padding: 22, gap: 14, width: '100%', maxWidth: 600, alignSelf: 'center' },
  hello: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  thin: { ...font.thin, fontSize: 36, lineHeight: 38, letterSpacing: -1.2, color: colors.text },
  bold: { ...font.bold, fontSize: 36, lineHeight: 40, letterSpacing: -1.2, color: colors.text },
  meta: { ...font.medium, fontSize: 15, color: colors.muted, marginBottom: 4 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    borderCurve: 'continuous',
    paddingHorizontal: 18,
    paddingVertical: 14,
    boxShadow: '0 18px 40px -26px rgba(20,20,40,0.35)',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  cname: { ...font.semibold, fontSize: 17, color: colors.text, flex: 1 },
  count: { ...font.medium, fontSize: 14, color: colors.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line2 },
  n: { ...font.medium, fontSize: 13, color: colors.dim, width: 18, textAlign: 'right' },
  name: { ...font.medium, fontSize: 15.5, color: colors.text, flex: 1 },
  tag: { ...font.medium, fontSize: 12, color: colors.muted },
  check: { backgroundColor: colors.card, borderRadius: radius.card, borderCurve: 'continuous', padding: 16, gap: 10 },
  checkTitle: { ...font.semibold, fontSize: 17, color: colors.text },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  lineText: { ...font.regular, fontSize: 14, lineHeight: 19, color: colors.text, flexShrink: 1 },
  add: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.sage, marginTop: -3 },
  addText: { ...font.semibold, fontSize: 13, color: colors.sageInk },
  disclaimer: { ...font.regular, fontSize: 11.5, color: colors.dim },
  product: { ...font.regular, fontSize: 13.5, color: colors.text, paddingVertical: 4, marginTop: 2 },
  x: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.fill },
  change: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.line2,
  },
  changeText: { ...font.semibold, fontSize: 15, color: colors.text },
  asks: { backgroundColor: colors.card, borderRadius: radius.card, borderCurve: 'continuous', paddingHorizontal: 16, paddingVertical: 4 },
  ask: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  askIc: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
  askTitle: { ...font.semibold, fontSize: 16, color: colors.text },
  askText: { ...font.regular, fontSize: 13, lineHeight: 17, color: colors.muted, marginTop: 1 },
  allow: { ...font.semibold, fontSize: 14, color: colors.rose },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line2 },
  note: { ...font.regular, fontSize: 13.5, lineHeight: 19, color: colors.muted, textAlign: 'center', paddingHorizontal: 8 },
  foot: { paddingHorizontal: 22, paddingTop: 12, width: '100%', maxWidth: 600, alignSelf: 'center' },
});
