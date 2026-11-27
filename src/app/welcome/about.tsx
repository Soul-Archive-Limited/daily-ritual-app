import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ColorValue,
} from 'react-native';
import Animated, { FadeInRight, FadeOutLeft } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/bits';
import { Lune } from '@/components/Lune';
import { Button } from '@/components/ui';
import { useDraft } from '@/components/welcome/draft';
import { Moment } from '@/components/welcome/Moment';
import { setupTalk, type Talk } from '@/logic/setupTalk';
import { CATALOG, minutesFor, PRESETS } from '@/data/starters';
import { buildForMe, GOAL_ORDER, GOALS as CARE_GOALS } from '@/data/care';
import { REGION_LABEL, REGION_ORDER } from '@/data/regions';
import type { Budget, SkinType, Step } from '@/db/types';
import { WD } from '@/logic/dates';
import { describeRoutine } from '@/logic/describe';
import { colors, font, minTouch, radius, SLOTS } from '@/theme/tokens';
import { useListen } from '@/voice/listen';
import { tn, tr } from '@/i18n';

const ORDER = [1, 2, 3, 4, 5, 6, 0];

type Option<V> = { v: V; title: string; sub: string; sw: [string, string] };

const SKIN: Option<SkinType>[] = [
  { v: 'dry', title: tr('Dry or tight'), sub: tr('Flaky patches, needs comfort'), sw: ['#FDE2C9', '#FFC39B'] },
  { v: 'combination', title: tr('Combination'), sub: tr('Shiny T-zone, normal cheeks'), sw: ['#E4E0FF', '#B9ADFF'] },
  { v: 'oily', title: tr('Oily'), sub: tr('Shine by midday, some breakouts'), sw: ['#D8F3E6', '#96DCB9'] },
  { v: 'sensitive', title: tr('Sensitive'), sub: tr('Redness, stings easily'), sw: ['#FDE0EC', '#F7A9C9'] },
];

// About you comes before the routine, so goals can shape "Build one for me" and the tips.
const STEPS = ['name', 'skin', 'routine', 'wash'] as const;

/**
 * For someone new: pick a budget and how much time a day, and Lune builds a routine from the basics
 * plus what helps their goals, with example products at that budget (all editable on the next screens).
 */
function BuildForMe({ onBuilt }: { onBuilt: (n: number) => void }) {
  const { draft, set } = useDraft();
  const [budget, setBudget] = useState<Budget>(draft.budget ?? 1);
  const [minutes, setMinutes] = useState<2 | 5 | 10>(5);
  const [picking, setPicking] = useState(false);
  const [why, setWhy] = useState<string[]>([]);
  const build = () => {
    const r = buildForMe(draft.goals, budget, minutes, draft.skin, draft.region);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    set({ keys: r.keys, own: r.own, products: r.products, budget });
    setWhy(r.why);
    onBuilt(r.keys.length + r.own.length);
  };
  const pill = (on: boolean) => [styles.mini, on && { backgroundColor: colors.ink, borderColor: colors.ink }];
  const pillText = (on: boolean) => [styles.miniText, on && { color: colors.onInk }];
  return (
    <View style={styles.describe}>
      <View style={styles.describeRow}>
        <Text style={[styles.describeTitle, { flex: 1 }]}>{tr('New to this? Let Lune build one')}</Text>
        <Button label={tr('Build')} small onPress={build} />
      </View>
      <Text style={styles.describeHint}>
        {draft.goals.length
          ? tr('For {map}{v}.', { map: draft.goals.map((g) => CARE_GOALS[g].label.toLowerCase()).join(', '), v: draft.skin ? `, ${draft.skin} skin` : '' })
          : tr('The basics: cleanse, moisturise, protect. Go back to pick goals for more.')}
      </Text>
      <View style={styles.miniRow}>
        <Text style={styles.miniLabel}>{tr('Budget')}</Text>
        {([1, 2, 3] as Budget[]).map((b) => (
          <Pressable key={b} onPress={() => setBudget(b)} accessibilityRole="radio" accessibilityState={{ checked: budget === b }} accessibilityLabel={[tr('Low budget'), tr('Medium budget'), tr('High budget')][b - 1]} style={pill(budget === b)}>
            <Text style={pillText(budget === b)}>{'$'.repeat(b)}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.miniRow}>
        <Text style={styles.miniLabel}>{tr('Time a day')}</Text>
        {([2, 5, 10] as const).map((m) => (
          <Pressable key={m} onPress={() => setMinutes(m)} accessibilityRole="radio" accessibilityState={{ checked: minutes === m }} accessibilityLabel={`${m} minutes`} style={pill(minutes === m)}>
            <Text style={pillText(minutes === m)}>{tr('{m} min', { m })}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.miniRow}>
        <Text style={styles.miniLabel}>{tr('Shopping in')}</Text>
        <Pressable
          onPress={() => setPicking((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={tr('Shopping in {v}. Change', { v: REGION_LABEL[draft.region] })}
          style={[styles.mini, { flexShrink: 1 }]}>
          <Text style={styles.miniText} numberOfLines={1}>
            {REGION_LABEL[draft.region]} ▾
          </Text>
        </Pressable>
      </View>
      {picking ? (
        <View style={styles.chips}>
          {REGION_ORDER.map((r) => (
            <Pressable
              key={r}
              onPress={() => {
                Haptics.selectionAsync();
                set({ region: r });
                setPicking(false);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: draft.region === r }}
              style={pill(draft.region === r)}>
              <Text style={pillText(draft.region === r)}>{REGION_LABEL[r]}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {why.length ? (
        <View style={{ gap: 4 }}>
          {why.map((w) => (
            <Text key={w} style={styles.describeHint}>
              ✓ {w}
            </Text>
          ))}
          <Text style={styles.describeHint}>{tr('Examples only: check local prices, and patch-test anything new.')}</Text>
        </View>
      ) : null}
    </View>
  );
}

function Choice<V>({ o, on, onPress }: { o: Option<V>; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${o.title}. ${o.sub}`}
      style={({ pressed }) => [styles.opt, on && styles.optOn, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
      <LinearGradient colors={o.sw} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.sw} />
      <View style={{ flex: 1 }}>
        <Text style={styles.optTitle}>{tr(o.title)}</Text>
        <Text style={styles.optSub}>{tr(o.sub)}</Text>
      </View>
      <View style={[styles.tick, on && styles.tickOn]}>
        {on ? <Icon name="checkmark" size={13} color={colors.onInk} /> : null}
      </View>
    </Pressable>
  );
}

/** A step to tick on or off. */
function Chip({ label, on, onPress, color }: { label: string; on: boolean; onPress: () => void; color: ColorValue }) {
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.chip,
        on && { backgroundColor: colors.ink, borderColor: colors.ink },
        pressed && { transform: [{ scale: 0.96 }] },
      ]}>
      {on ? <Icon name="checkmark" size={12} color={colors.onInk} /> : <View style={[styles.chipDot, { backgroundColor: color }]} />}
      <Text style={[styles.chipText, on && { color: colors.onInk }]}>{tr(label)}</Text>
    </Pressable>
  );
}

/** Add a step the list doesn't have (shaving, makeup, a prescription cream…). */
function AddOwn({ onAdd, slotName }: { onAdd: (name: string) => void; slotName: string }) {
  const [v, setV] = useState('');
  const add = () => {
    const name = v.trim();
    if (!name) return;
    onAdd(name.slice(0, 40));
    setV('');
  };
  return (
    <View style={styles.own}>
      <Icon name="plus" size={13} color={colors.muted} />
      <TextInput
        value={v}
        onChangeText={setV}
        onSubmitEditing={add}
        onBlur={add}
        placeholder={tr('Add your own')}
        placeholderTextColor={colors.dim}
        returnKeyType="done"
        style={styles.ownInput}
        accessibilityLabel={tr('Add your own {slotName} step', { slotName })}
      />
    </View>
  );
}

/**
 * "Tell me what you do": a paragraph, typed or spoken with the keyboard's microphone, turned into ticked
 * steps and product names. Everything it finds can be changed below.
 */
function Describe({ onRead }: { onRead: (found: number) => void }) {
  const { draft, set } = useDraft();
  const [text, setText] = useState('');
  // What was typed before the mic started, so speech adds to it rather than replacing it.
  const base = useRef('');
  const mic = useListen((heard) => setText(base.current ? `${base.current} ${heard}` : heard));
  const read = () => {
    Keyboard.dismiss();
    if (mic.listening) mic.stop();
    const r = describeRoutine(text);
    const found = r.keys.length + r.own.length;
    if (found) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      set({ keys: r.keys, own: r.own, products: { ...draft.products, ...r.products } });
    }
    onRead(found);
  };
  const talk = () => {
    Haptics.selectionAsync();
    if (mic.listening) return mic.stop();
    Keyboard.dismiss();
    base.current = text.trim();
    mic.start();
  };
  return (
    <View style={styles.describe}>
      {/* The button sits up here so the keyboard never covers it. */}
      <View style={styles.describeRow}>
        <Text style={[styles.describeTitle, { flex: 1 }]}>{tr('Tell Lune what you do')}</Text>
        <Button label={tr('Build it')} small disabled={text.trim().length < 4} onPress={read} />
      </View>
      <TextInput
        value={text}
        onChangeText={setText}
        multiline
        autoCorrect={false}
        placeholder={tr('e.g. Mornings I wash my face with CeraVe and put on sunscreen. At night I shower and moisturise.')}
        placeholderTextColor={colors.dim}
        style={styles.describeInput}
        scrollEnabled
        accessibilityLabel={tr('Describe your routine')}
      />
      {mic.available ? (
        <Pressable
          onPress={talk}
          accessibilityRole="button"
          accessibilityLabel={mic.listening ? tr('Stop listening') : tr('Say it instead')}
          style={({ pressed }) => [styles.talk, mic.listening && styles.talkOn, pressed && { opacity: 0.85 }]}>
          <Icon name={mic.listening ? 'stop.fill' : 'mic.fill'} size={15} color={mic.listening ? colors.onInk : colors.text} />
          <Text style={[styles.talkText, mic.listening && { color: colors.onInk }]}>
            {mic.listening ? tr('Listening… tap to stop') : tr('Say it instead')}
          </Text>
        </Pressable>
      ) : null}
      <Text style={styles.describeHint}>
        {mic.error ??
          (mic.available
            ? tr('Name your products as you go. Lune knows most skincare brands.')
            : tr('Type, or tap the mic on the keyboard to say it.'))}
      </Text>
    </View>
  );
}

/** Setup questions: name, what they already do, wash nights (only if needed), skin (optional). */
export default function About() {
  const { draft, set } = useDraft();
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(0);
  const [heard, setHeard] = useState<number | null>(null);
  // Whether the last result came from "Build one for me" (worded differently).
  const [built, setBuilt] = useState(false);
  // "Change steps" on the reveal brings you back here.
  if (draft.goTo) {
    setI(STEPS.indexOf(draft.goTo));
    set({ goTo: undefined });
  }
  const step = STEPS[i];

  const picked = new Set(draft.keys);
  const total = draft.keys.length + draft.own.length;
  // Wash nights only matter when something runs on wash or exfoliation nights.
  const needsWash = CATALOG.some((x) => picked.has(x.key) && x.on !== 'every');
  const shown = STEPS.filter((x) => x !== 'wash' || needsWash);
  const at = shown.indexOf(step);
  const last = at === shown.length - 1;

  const can: Record<(typeof STEPS)[number], boolean> = {
    name: !!draft.name.trim(),
    routine: total > 0,
    wash: true,
    // Skin type only tunes the how-to notes, so it can be skipped.
    skin: true,
  };
  // After each answer Lune reacts in a few personal words before the next, deeper question.
  const [moment, setMoment] = useState<Talk | null>(null);
  const advance = () => {
    setMoment(null);
    setI(STEPS.indexOf(shown[at + 1]));
  };
  const next = () => {
    if (last) return router.push('/welcome/ready');
    Keyboard.dismiss();
    const t = setupTalk(step, {
      name: draft.name,
      skin: draft.skin,
      goals: draft.goals,
      steps: total,
      washDays: draft.washDays,
      built,
    });
    if (!t) return advance();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setMoment(t);
  };
  const back = () => (at > 0 ? setI(STEPS.indexOf(shown[at - 1])) : router.back());
  const toggleKey = (k: string) =>
    set((d) => ({ keys: d.keys.includes(k) ? d.keys.filter((x) => x !== k) : [...d.keys, k] }));
  const toggleDay = (d: number) =>
    set((dr) => ({ washDays: dr.washDays.includes(d) ? dr.washDays.filter((x) => x !== d) : [...dr.washDays, d] }));
  const preset = PRESETS.find((p) => p.keys.length === draft.keys.length && p.keys.every((k) => picked.has(k)));

  const title: Record<typeof step, [string, string, string]> = {
    name: ['What should', 'Lune call you?', 'Only used to greet you on Today.'],
    routine: [
      tr('What do you'),
      tr('already do?'),
      tr('Tick what you do now, tell Lune in your own words, or let Lune build one. Two steps is a routine too.'),
    ],
    wash: [tr('Which nights do'), tr('you wash your hair?'), tr('Hair-wash and exfoliation steps show up on these nights.')],
    skin: [tr('A little'), 'about you', tr('Both optional. Pick as many goals as you like: Lune uses them for tips and to build a routine.')],
  };
  const [thin, bold, sub] = title[step];

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.bar}>
        <Pressable onPress={back} accessibilityRole="button" accessibilityLabel={tr('Back')} style={styles.back} hitSlop={6}>
          <Icon name="chevron.left" size={16} color={colors.text} />
        </Pressable>
        <View style={styles.dashes} accessibilityLabel={tr('Question {v} of {length}', { v: at + 1, length: shown.length })}>
          {shown.map((s, j) => (
            <View key={s} style={[styles.dash, j <= at && styles.dashOn]} />
          ))}
        </View>
      </View>

      <ScrollView key={step} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
        <Animated.View
          key={step}
          entering={FadeInRight.duration(320)}
          exiting={FadeOutLeft.duration(160)}
          style={{ gap: 10 }}>
          <Text style={styles.thin} accessibilityRole="header">
            {thin} <Text style={styles.bold}>{bold}</Text>
          </Text>
          <Text style={styles.sub}>{tr(sub)}</Text>

          {step === 'name' ? (
            <View style={{ gap: 18, marginTop: 8 }}>
              <TextInput
                value={draft.name}
                onChangeText={(name) => set({ name })}
                placeholder={tr('First name')}
                placeholderTextColor={colors.dim}
                autoFocus
                autoCapitalize="words"
                textContentType="givenName"
                returnKeyType="next"
                onSubmitEditing={() => can.name && next()}
                style={styles.input}
                accessibilityLabel={tr('First name')}
              />
              <View style={styles.luneRow}>
                <Lune mood="happy" size={70} />
                <Text style={styles.luneText}>
                  {draft.name.trim() ? tr('Lovely to meet you, {name}.', { name: draft.name.trim() }) : tr('Hi! I’m Lune.')}
                </Text>
              </View>
            </View>
          ) : null}

          {step === 'routine' ? (
            <View style={{ gap: 18 }}>
              <Describe
                onRead={(n) => {
                  setBuilt(false);
                  setHeard(n);
                }}
              />
              <BuildForMe
                onBuilt={(n) => {
                  setBuilt(true);
                  setHeard(n);
                }}
              />
              {heard != null ? (
                <Text style={[styles.heard, !heard && { color: colors.gold }]} accessibilityLiveRegion="polite">
                  {heard
                    ? built
                      ? tr('Built {heard} steps with example products. Change anything below or on the next screen.', { heard })
                      : tn(heard, 'Found {n} step. Check it below and tick anything missed.', 'Found {n} steps. Check them below and tick anything missed.')
                    : tr('Couldn’t spot any steps in that. Tick them below instead.')}
                </Text>
              ) : null}
              <View>
                <Text style={styles.label}>{tr('Or start from')}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presets}>
                  {PRESETS.map((p) => {
                    const on = preset?.id === p.id;
                    return (
                      <Pressable
                        key={p.id}
                        onPress={() => {
                          Haptics.selectionAsync();
                          set({ keys: p.keys });
                        }}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: on }}
                        accessibilityLabel={tr('{name}, {length} steps', { name: p.name, length: p.keys.length })}
                        style={[styles.preset, on && { backgroundColor: colors.ink, borderColor: colors.ink }]}>
                        <Text style={[styles.presetName, on && { color: colors.onInk }]}>{tr(p.name)}</Text>
                        <Text style={[styles.presetN, on && { color: colors.onInk }]}>{p.keys.length}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                <Text style={styles.newHint}>
                  {tr('New to this? Simple is the classic start: cleanse, moisturise and sunscreen, plus water.')}
                </Text>
              </View>
              {SLOTS.map((sl) => {
                const own = draft.own.filter((x) => x.slot === sl.id);
                const n = CATALOG.filter((x) => x.slot === sl.id && picked.has(x.key)).length + own.length;
                return (
                  <View key={sl.id} style={{ gap: 10 }}>
                    <View style={styles.slotHead}>
                      <View style={[styles.slotDot, { backgroundColor: sl.color }]} />
                      <Text style={styles.slotName} accessibilityRole="header">
                        {tr(sl.name)}
                      </Text>
                      <Text style={styles.slotN}>{n ? tn(n, '{n} step', '{n} steps') : tr('none')}</Text>
                    </View>
                    <View style={styles.chips}>
                      {CATALOG.filter((x) => x.slot === sl.id).map((x) => (
                        <Chip
                          key={x.key}
                          label={x.name}
                          on={picked.has(x.key)}
                          color={sl.color}
                          onPress={() => toggleKey(x.key)}
                        />
                      ))}
                      {own.map((x) => (
                        <Chip
                          key={`own-${x.name}`}
                          label={x.name}
                          on
                          color={sl.color}
                          onPress={() => set({ own: draft.own.filter((y) => y !== x) })}
                        />
                      ))}
                    </View>
                    <AddOwn
                      slotName={sl.name.toLowerCase()}
                      onAdd={(name) =>
                        !draft.own.some((y) => y.slot === sl.id && y.name.toLowerCase() === name.toLowerCase()) &&
                        set((d) => ({ own: [...d.own, { slot: sl.id as Step['slot'], name }] }))
                      }
                    />
                  </View>
                );
              })}
            </View>
          ) : null}

          {step === 'wash' ? (
            <View style={styles.days}>
              {ORDER.map((d) => {
                const on = draft.washDays.includes(d);
                return (
                  <Pressable
                    key={d}
                    onPress={() => {
                      Haptics.selectionAsync();
                      toggleDay(d);
                    }}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={WD[d]}
                    style={[styles.day, on && styles.dayOn]}>
                    <Text style={[styles.dayText, on && { color: colors.onInk }]}>{WD[d].slice(0, 2)}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {step === 'skin' ? (
            <View style={{ gap: 10 }}>
              <Text style={styles.label}>{tr('How it usually feels')}</Text>
              {SKIN.map((o) => (
                <Choice
                  key={o.v}
                  o={o}
                  on={draft.skin === o.v}
                  onPress={() => set({ skin: draft.skin === o.v ? null : o.v })}
                />
              ))}
              <Text style={[styles.label, { marginTop: 8 }]}>{tr('What you want (pick any)')}</Text>
              <View style={styles.chips}>
                {GOAL_ORDER.map((g) => {
                  const on = draft.goals.includes(g);
                  const label = CARE_GOALS[g].label;
                  return (
                    <Pressable
                      key={g}
                      onPress={() => {
                        Haptics.selectionAsync();
                        set((d) => ({ goals: d.goals.includes(g) ? d.goals.filter((x) => x !== g) : [...d.goals, g] }));
                      }}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      style={[styles.chip, on && { backgroundColor: colors.ink, borderColor: colors.ink }]}>
                      <Text style={[styles.chipText, on && { color: colors.onInk }]}>{tr(label)}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </Animated.View>
      </ScrollView>

      {moment ? <Moment title={moment.title} lines={moment.lines} done={at + 1} of={shown.length} onNext={advance} /> : null}

      <View style={[styles.foot, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        {step === 'routine' ? (
          <Text style={styles.summary} accessibilityLiveRegion="polite">
            {total
              ? tn(total, '{n} step · about {minutesFor} min a day', '{n} steps · about {minutesFor} min a day', { minutesFor: minutesFor(total / 2) })
              : tr('Tick at least one step')}
          </Text>
        ) : null}
        <Button
          label={last ? tr('See my routine') : step === 'skin' && !draft.skin && !draft.goals.length ? tr('Skip') : tr('Continue')}
          disabled={!can[step]}
          onPress={next}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 20,
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 6px 18px -8px rgba(0,0,0,0.18)',
  },
  dashes: { flex: 1, flexDirection: 'row', gap: 6 },
  dash: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.line2 },
  dashOn: { backgroundColor: colors.ink },
  body: { padding: 20, paddingTop: 22, width: '100%', maxWidth: 600, alignSelf: 'center' },
  thin: { ...font.thin, fontSize: 38, lineHeight: 40, letterSpacing: -1.3, color: colors.text },
  bold: { ...font.bold },
  sub: { ...font.regular, fontSize: 15.5, lineHeight: 21, color: colors.muted, marginBottom: 6 },
  input: {
    minHeight: 60,
    paddingHorizontal: 20,
    borderRadius: 30,
    backgroundColor: colors.card,
    color: colors.text,
    ...font.medium,
    fontSize: 20,
    boxShadow: '0 14px 32px -24px rgba(20,20,40,0.4)',
  },
  luneRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  luneText: { ...font.medium, fontSize: 16, color: colors.muted, flex: 1 },
  opt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 26,
    borderCurve: 'continuous',
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: 'transparent',
    boxShadow: '0 14px 32px -24px rgba(20,20,40,0.4)',
  },
  optOn: { borderColor: colors.ink },
  sw: { width: 46, height: 46, borderRadius: 23 },
  optTitle: { ...font.semibold, fontSize: 16, color: colors.text },
  optSub: { ...font.regular, fontSize: 13, lineHeight: 17, color: colors.muted, marginTop: 1 },
  tick: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: colors.line2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickOn: { backgroundColor: colors.ink, borderWidth: 0 },
  days: { flexDirection: 'row', justifyContent: 'space-between', gap: 6, marginTop: 8 },
  day: {
    flex: 1,
    minHeight: minTouch + 8,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayOn: { backgroundColor: colors.ink },
  dayText: { ...font.semibold, fontSize: 15, color: colors.text },
  foot: { paddingHorizontal: 20, paddingTop: 12, width: '100%', maxWidth: 600, alignSelf: 'center', gap: 10 },
  describe: { gap: 10, padding: 14, borderRadius: 22, backgroundColor: colors.card },
  describeTitle: { ...font.semibold, fontSize: 16, color: colors.text },
  describeInput: {
    minHeight: 84,
    maxHeight: 140,
    ...font.regular,
    fontSize: 15.5,
    lineHeight: 21,
    color: colors.text,
    textAlignVertical: 'top',
  },
  describeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  describeHint: { ...font.regular, fontSize: 12.5, color: colors.muted },
  talk: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.line2,
  },
  talkOn: { backgroundColor: colors.rose, borderColor: colors.rose },
  talkText: { ...font.semibold, fontSize: 15, color: colors.text },
  mini: {
    minHeight: 36,
    minWidth: 52,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.line2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniText: { ...font.semibold, fontSize: 14, color: colors.text },
  miniRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  miniLabel: { ...font.medium, fontSize: 13, color: colors.muted, width: 78 },
  newHint: { ...font.regular, fontSize: 13, lineHeight: 18, color: colors.muted, marginTop: 8 },
  heard: { ...font.semibold, fontSize: 14, color: colors.sage },
  summary: { ...font.semibold, fontSize: 14, color: colors.muted, textAlign: 'center' },
  label: { ...font.semibold, fontSize: 12, letterSpacing: 0.8, textTransform: 'uppercase', color: colors.muted },
  presets: { gap: 8, paddingTop: 8, paddingRight: 20 },
  preset: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: minTouch,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.line2,
  },
  presetName: { ...font.semibold, fontSize: 15, color: colors.text },
  presetN: { ...font.medium, fontSize: 13, color: colors.muted },
  slotHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  slotDot: { width: 10, height: 10, borderRadius: 5 },
  slotName: { ...font.semibold, fontSize: 18, color: colors.text, flex: 1 },
  slotN: { ...font.medium, fontSize: 13, color: colors.muted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: minTouch,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.line2,
  },
  chipDot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { ...font.semibold, fontSize: 14.5, color: colors.text },
  own: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: minTouch,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.line2,
    alignSelf: 'flex-start',
    minWidth: 180,
  },
  ownInput: { ...font.medium, fontSize: 14.5, color: colors.text, flex: 1, paddingVertical: 8 },
});
