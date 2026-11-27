import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { DatePicker, Host } from '@expo/ui/swift-ui';
import { datePickerStyle, labelsHidden, tint } from '@expo/ui/swift-ui/modifiers';

import { Icon } from '@/components/bits';
import { StepPhoto } from '@/components/glow/StepPhoto';
import { daysLabel, slotMeta, weekdayNames } from '@/components/routineMeta';
import { SheetBody } from '@/components/SheetBody';
import { SheetDone } from '@/components/SheetDone';
import { Seg } from '@/components/ui';
import { kindInfo, ROUTINE_KINDS, type KindInfo } from '@/data/routineKinds';
import { useStore } from '@/data/store';
import type { RoutineId } from '@/db/types';
import { locale, tr } from '@/i18n';
import { addDays, parseKey, todayKey } from '@/logic/dates';
import { routineOnDay } from '@/logic/schedule';
import { parseTime } from '@/notifications/plan';
import { colors, font, minTouch, radius } from '@/theme/tokens';

// Monday first, as people plan their week.
const WEEK = [1, 2, 3, 4, 5, 6, 0];

const pad = (n: number) => String(n).padStart(2, '0');
const toDate = (t: string) => {
  const { hour, minute } = parseTime(t);
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  return d;
};

/** Weekday chips: tap to add or remove a day; none picked means every day. */
function Days({ days, onChange }: { days: number[]; onChange: (d: number[]) => void }) {
  return (
    <View style={styles.days}>
      {WEEK.map((d) => {
        const name = weekdayNames()[d];
        const on = days.includes(d);
        return (
          <Pressable
            key={d}
            onPress={() => {
              Haptics.selectionAsync();
              onChange(on ? days.filter((x) => x !== d) : [...days, d]);
            }}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            style={[styles.day, on && styles.dayOn]}>
            <Text style={[styles.dayText, on && styles.dayTextOn]}>{name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Add a routine beside Morning, Night and Health (makeup, nails, a spa night, shaving, hair, body or
 * your own), or change one: its name, days and time, pause it or remove it. New ones start with a
 * few ready-made steps to untick; steps are edited like any other (hold a step).
 */
export default function RoutineNew() {
  const s = useStore();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = s?.config.routines?.find((r) => r.id === id);
  const [kind, setKind] = useState<KindInfo | null>(editing ? kindInfo(editing.kind) : null);
  const [name, setName] = useState(editing?.name ?? '');
  const [days, setDays] = useState<number[]>(editing?.days ?? []);
  const [time, setTime] = useState<'am' | 'pm'>(editing?.time ?? 'pm');
  const [every, setEvery] = useState<1 | 2 | 4>(editing?.every ?? 1);
  const [remind, setRemind] = useState<string | undefined>(editing?.remind);
  const [skip, setSkip] = useState<Set<number>>(new Set());
  if (!s) return null;

  const pick = (k: KindInfo) => {
    Haptics.selectionAsync();
    setKind(k);
    setName(tr(k.name));
    setDays(k.days);
    setTime(k.time);
    setSkip(new Set());
  };

  // A routine every 2 or 4 weeks starts this week, unless it already had its weeks set.
  const since = every > 1 ? (editing?.since && editing.every === every ? editing.since : todayKey()) : undefined;
  const nextOn = (() => {
    const t = todayKey();
    const r = { id: 'r_x' as RoutineId, kind: kind?.kind ?? 'custom', name, days, time, every, since };
    for (let i = 0; i < 70; i++) {
      const k = addDays(t, i);
      if (routineOnDay(r, k)) return k;
    }
    return null;
  })();

  const save = () => {
    if (!kind) return;
    const clean = name.trim() || tr(kind.name);
    // Keep the English name when it wasn't changed, so it follows the app's language.
    const stored = clean === tr(kind.name) ? kind.name : clean;
    if (editing) {
      s.updateRoutine(editing.id, { name: stored, days, time, remind, every, since });
      s.showToast(tr('Saved'));
    } else {
      s.addRoutine(
        { kind: kind.kind, name: stored, days, time, ...(remind ? { remind } : {}), ...(every > 1 ? { every, since } : {}) },
        kind.steps.filter((_, i) => !skip.has(i)).map((x) => ({ name: x.name, note: x.note })),
      );
      s.showToast(tr('{name} added. It shows on Today on its days.', { name: clean }));
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  };

  const remove = (rid: RoutineId) =>
    Alert.alert(tr('Remove this routine?'), tr('Its steps go too. Days already logged keep it in their history.'), [
      { text: tr('Cancel'), style: 'cancel' },
      {
        text: tr('Remove'),
        style: 'destructive',
        onPress: () => {
          s.removeRoutine(rid);
          router.back();
        },
      },
    ]);

  // Step 1 for a new routine: which kind.
  if (!kind)
    return (
      <SheetBody style={{ padding: 16, gap: 10 }}>
        <SheetDone />
        <Text style={styles.lead}>{tr('Add a routine for the days you need it. It sits beside Morning, Night and Health.')}</Text>
        {ROUTINE_KINDS.map((k, i) => (
          <Animated.View key={k.kind} entering={FadeInDown.duration(300).delay(i * 35)}>
            <Pressable
              onPress={() => pick(k)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.kind, pressed && { transform: [{ scale: 0.98 }] }]}>
              {k.cover ? (
                <StepPhoto step={{ id: k.kind, name: k.cover, slot: 'r_x' }} day={todayKey()} size={56} radius={16} />
              ) : (
                <View style={styles.kindIcon}>
                  <Icon name={k.icon} size={22} color={colors.muted} />
                </View>
              )}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.kindName}>{tr(k.name)}</Text>
                <Text style={styles.kindBlurb} numberOfLines={2}>
                  {tr(k.blurb)}
                </Text>
              </View>
              <Icon name="chevron.right" size={14} color={colors.dim} />
            </Pressable>
          </Animated.View>
        ))}
      </SheetBody>
    );

  // Step 2 (or editing): name, days, time and the first steps.
  return (
    <SheetBody style={{ padding: 16, gap: 16, paddingBottom: 40 }} dismissKeyboard>
      <SheetDone />
      <Animated.View entering={FadeIn.duration(200)} style={{ gap: 16 }}>
        <View style={{ gap: 6 }}>
          <Text style={styles.label}>{tr('Name')}</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={tr(kind.name)}
            placeholderTextColor={colors.dim}
            style={styles.input}
            returnKeyType="done"
            maxLength={40}
          />
        </View>

        <View style={{ gap: 8 }}>
          <Text style={styles.label}>
            {tr('Days')} · <Text style={styles.labelSub}>{daysLabel(days, every)}</Text>
          </Text>
          <Days days={days} onChange={setDays} />
        </View>

        <View style={{ gap: 8 }}>
          <Text style={styles.label}>{tr('Repeats')}</Text>
          <Seg<1 | 2 | 4>
            options={[
              [1, 'Every week'],
              [2, 'Every 2 weeks'],
              [4, 'Every 4 weeks'],
            ]}
            value={every}
            onChange={setEvery}
          />
          {every > 1 && nextOn ? (
            <Text style={styles.stepNote}>
              {tr('Next: {date}', {
                date: parseKey(nextOn).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' }),
              })}
            </Text>
          ) : null}
        </View>

        <View style={{ gap: 8 }}>
          <Text style={styles.label}>{tr('When')}</Text>
          <Seg<'am' | 'pm'>
            options={[
              ['am', 'Morning'],
              ['pm', 'Night'],
            ]}
            value={time}
            onChange={setTime}
          />
        </View>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.stepName}>{tr('Reminder')}</Text>
            <Text style={styles.stepNote}>{tr('On its days, only if it isn’t done yet.')}</Text>
          </View>
          {remind ? (
            <Host matchContents>
              <DatePicker
                title={tr('Reminder')}
                displayedComponents={['hourAndMinute']}
                selection={toDate(remind)}
                onDateChange={(d) => setRemind(`${pad(d.getHours())}:${pad(d.getMinutes())}`)}
                modifiers={[datePickerStyle('compact'), labelsHidden(), tint(colors.sage)]}
              />
            </Host>
          ) : null}
          <Switch
            value={!!remind}
            onValueChange={(v) => setRemind(v ? (time === 'am' ? '08:00' : '21:00') : undefined)}
            trackColor={{ true: colors.sage, false: colors.card2 }}
            accessibilityLabel={tr('Reminder')}
          />
        </View>
        {remind && !s.config.notify?.on ? (
          <Text style={styles.labelSub}>{tr('Turn on reminders in Profile › Reminders for this to arrive.')}</Text>
        ) : null}

        {!editing && kind.steps.length ? (
          <View style={{ gap: 4 }}>
            <Text style={styles.label}>{tr('First steps')}</Text>
            <Text style={styles.labelSub}>{tr('Untick what you don’t do. Add products and your own steps after.')}</Text>
            {kind.steps.map((x, i) => {
              const on = !skip.has(i);
              return (
                <Pressable
                  key={x.name}
                  onPress={() => {
                    Haptics.selectionAsync();
                    const n = new Set(skip);
                    if (on) n.add(i);
                    else n.delete(i);
                    setSkip(n);
                  }}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  style={styles.stepRow}>
                  <View style={[styles.check, on && styles.checkOn]}>
                    {on ? <Icon name="checkmark" size={12} color={colors.onInk} /> : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.stepName, !on && { color: colors.dim }]}>{tr(x.name)}</Text>
                    {x.note ? <Text style={styles.stepNote}>{tr(x.note)}</Text> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {editing ? (
          <View style={{ gap: 10 }}>
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.stepName}>{tr('Pause this routine')}</Text>
                <Text style={styles.stepNote}>{tr('Off Today until you turn it back on. Nothing is deleted.')}</Text>
              </View>
              <Switch
                value={!!editing.paused}
                onValueChange={(v) => s.updateRoutine(editing.id, { paused: v || undefined })}
                trackColor={{ true: colors.sage, false: colors.card2 }}
              />
            </View>
            <Pressable
              onPress={() => {
                const sid = s.addStep(editing.id);
                router.push(`/step/${sid}`);
              }}
              accessibilityRole="button"
              style={styles.linkRow}>
              <Icon name="plus.circle" size={18} color={colors.text} />
              <Text style={styles.stepName}>{tr('Add a step to {name}', { name: slotMeta(editing.id, s.config.routines).name })}</Text>
            </Pressable>
            <Pressable onPress={() => remove(editing.id)} accessibilityRole="button" style={styles.linkRow}>
              <Icon name="trash" size={17} color={colors.empty} />
              <Text style={[styles.stepName, { color: colors.empty }]}>{tr('Remove routine')}</Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable onPress={save} accessibilityRole="button" style={({ pressed }) => [styles.cta, pressed && { transform: [{ scale: 0.98 }] }]}>
          <Text style={styles.ctaText}>{editing ? tr('Save') : tr('Add {name}', { name: name.trim() || tr(kind.name) })}</Text>
        </Pressable>
        {!editing ? (
          <Pressable onPress={() => setKind(null)} accessibilityRole="button" style={{ alignSelf: 'center', padding: 8 }}>
            <Text style={styles.labelSub}>{tr('Pick another kind')}</Text>
          </Pressable>
        ) : null}
      </Animated.View>
    </SheetBody>
  );
}

const styles = StyleSheet.create({
  lead: { ...font.medium, fontSize: 15, color: colors.muted, marginBottom: 4 },
  kind: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 10,
    paddingEnd: 14,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: colors.card,
  },
  kindIcon: { width: 56, height: 56, borderRadius: 16, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
  kindName: { ...font.semibold, fontSize: 17, color: colors.text },
  kindBlurb: { ...font.medium, fontSize: 13, color: colors.muted, marginTop: 2 },
  label: { ...font.bold, fontSize: 15, color: colors.text },
  labelSub: { ...font.medium, fontSize: 13, color: colors.muted },
  input: {
    minHeight: minTouch + 4,
    paddingHorizontal: 14,
    borderRadius: radius.small,
    backgroundColor: colors.card,
    color: colors.text,
    ...font.semibold,
    fontSize: 17,
  },
  days: { flexDirection: 'row', gap: 6 },
  day: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayOn: { backgroundColor: colors.ink },
  dayText: { ...font.semibold, fontSize: 13, color: colors.muted },
  dayTextOn: { color: colors.onInk },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, minHeight: minTouch },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.line2, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  stepName: { ...font.semibold, fontSize: 15, color: colors.text },
  stepNote: { ...font.medium, fontSize: 13, color: colors.dim, marginTop: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, backgroundColor: colors.card },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 18, backgroundColor: colors.card, minHeight: minTouch },
  cta: { height: 56, borderRadius: 28, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  ctaText: { ...font.semibold, fontSize: 16, color: colors.onInk },
});
