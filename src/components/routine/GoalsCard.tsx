import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, IconTile } from '@/components/bits';
import { Button, Card, T } from '@/components/ui';
import { CARE, exampleFor, GOAL_ORDER, GOALS } from '@/data/care';
import { useStore } from '@/data/store';
import type { Goal, GoalState } from '@/db/types';
import { parseKey, todayKey } from '@/logic/dates';
import { addGoalStep, goalReply, goalViews, nextCheck, reachedChange } from '@/logic/goals';
import { colors, font, radius } from '@/theme/tokens';
import { tr } from '@/i18n';

const ANSWERS = [
  ['better', tr('Better')],
  ['same', tr('Same')],
  ['worse', tr('Worse')],
  ['reached', tr('Reached it')],
] as const;

const month = (k: string) => parseKey(k).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
const shortDate = (k: string) => parseKey(k).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/**
 * What the routine is for, and how it's going. Every four weeks Lune asks per goal; once one is reached
 * it offers the one change that makes sense (pause a step, or swap to a gentler product), only on a tap.
 */
export function GoalsCard() {
  const s = useStore()!;
  const c = s.config!;
  const today = todayKey();
  const goals = c.goals ?? [];
  const log = c.goalLog ?? {};
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState<Goal | null>(null);
  // The reply to the last answer, shown under that goal.
  const [said, setSaid] = useState<{ goal: Goal; text: string } | null>(null);
  const views = goalViews(goals, log, s.steps, today);
  const active = views.filter((v) => !v.state.reached);
  const reached = views.filter((v) => v.state.reached);

  const setLog = (g: Goal, patch: Partial<GoalState>) =>
    s.updateConfig({ goalLog: { ...log, [g]: { ...(log[g] ?? { since: today }), ...patch } } });

  const toggle = (g: Goal) => {
    Haptics.selectionAsync();
    if (goals.includes(g)) s.updateConfig({ goals: goals.filter((x) => x !== g) });
    else
      s.updateConfig({
        goals: [...goals, g],
        // Starting again (or for the first time) resets the clock; history of a reached goal is kept.
        goalLog: { ...log, [g]: { since: today } },
      });
  };

  const answer = (g: Goal, a: (typeof ANSWERS)[number][0], weeks: number) => {
    Haptics.selectionAsync();
    setAsking(null);
    if (a === 'reached') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setLog(g, { checked: today, reached: today });
      setSaid({ goal: g, text: GOALS[g].reached.text });
      return;
    }
    setLog(g, { checked: today, trend: a });
    setSaid({ goal: g, text: goalReply(a, weeks) });
  };

  return (
    <Card>
      <View style={styles.head}>
        <IconTile name="scope" color={colors.sage} />
        <View style={{ flex: 1 }}>
          <T variant="h2">{tr('Your goals')}</T>
          <T variant="sub">
            {goals.length ? tr('Lune checks in every 4 weeks. Nothing changes unless you tap.') : tr('Pick what you’re working on, and Lune keeps track.')}
          </T>
        </View>
      </View>

      {active.map((v) => {
        const open = v.due || asking === v.goal;
        const care = v.missing ? CARE[v.missing] : null;
        return (
          <View key={v.goal} style={styles.item}>
            <View style={styles.row}>
              <Text style={styles.name}>{tr(v.label)}</Text>
              <Text style={styles.weeks}>{v.weeks ? tr('Week {v}', { v: v.weeks + 1 }) : tr('New')}</Text>
            </View>
            {v.step ? (
              <T variant="sub">
                {tr('Working on it: {name} {v} {v2}', { name: v.step.name, v: v.step.product && v.step.product !== v.step.name ? ` (${v.step.product})` : '', v2: v.state.trend ? ` · last time: ${v.state.trend}` : '' })}
              </T>
            ) : care ? (
              <View style={styles.row}>
                <T variant="sub" style={{ flex: 1 }}>
                  {tr('Nothing in your routine works on this yet. {name} helps: {note}.', { name: care.name, note: care.note.toLowerCase() })}
                </T>
                <Button
                  label={tr('Add')}
                  small
                  onPress={() =>
                    s.replaceSteps(
                      addGoalStep(s.steps, v.missing!, c.budget ?? 1, undefined, c.region),
                      tr('{name} added with {exampleFor} as an example. Change it to yours.', { name: care.name, exampleFor: exampleFor(care, c.budget ?? 1, c.region) }),
                    )
                  }
                />
              </View>
            ) : null}
            {open ? (
              <View style={{ gap: 8, marginTop: 4 }}>
                <Text style={styles.ask}>{v.due ? tr('It’s been four weeks. How is it going?') : tr('How is it going?')}</Text>
                <View style={styles.answers}>
                  {ANSWERS.map(([a, label]) => (
                    <Pressable
                      key={a}
                      onPress={() => answer(v.goal, a, v.weeks)}
                      accessibilityRole="button"
                      accessibilityLabel={`${v.label}: ${label}`}
                      style={({ pressed }) => [styles.answer, a === 'reached' && styles.answerReached, pressed && { opacity: 0.8 }]}>
                      <Text style={[styles.answerText, a === 'reached' && { color: colors.sageInk }]}>{tr(label)}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : (
              <Pressable onPress={() => setAsking(v.goal)} accessibilityRole="button" hitSlop={6} style={styles.link}>
                <Text style={styles.linkText}>{tr('Update · next check {shortDate}', { shortDate: shortDate(nextCheck(v.state)) })}</Text>
              </Pressable>
            )}
            {said?.goal === v.goal ? <T variant="sub" style={{ color: colors.text }}>{tr(said.text)}</T> : null}
          </View>
        );
      })}

      {reached.map((v) => {
        const change = reachedChange(v.goal, s.steps, c.budget ?? 1, c.region);
        return (
          <View key={v.goal} style={styles.item}>
            <View style={styles.row}>
              <Icon name="checkmark.seal.fill" size={17} color={colors.sage} />
              <Text style={[styles.name, { flex: 1 }]}>{tr(v.label)}</Text>
              <Text style={styles.weeks}>{tr('Reached {month}', { month: month(v.state.reached!) })}</Text>
            </View>
            <T variant="sub">{said?.goal === v.goal ? said.text : GOALS[v.goal].reached.text}</T>
            <View style={styles.actions}>
              {change ? (
                <Button label={change.label} small onPress={() => s.replaceSteps(change.apply(s.steps), change.done)} />
              ) : null}
              <Button
                label={tr('It came back')}
                kind="line"
                small
                onPress={() => {
                  setLog(v.goal, { reached: undefined, since: today, checked: undefined, trend: undefined });
                  setSaid(null);
                }}
              />
            </View>
          </View>
        );
      })}

      {editing ? (
        <View style={[styles.item, { gap: 10 }]}>
          <View style={styles.chips}>
            {GOAL_ORDER.map((g) => {
              const on = goals.includes(g);
              return (
                <Pressable
                  key={g}
                  onPress={() => toggle(g)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  style={[styles.chip, on && styles.chipOn]}>
                  <Text style={[styles.chipText, on && { color: colors.onInk }]}>{tr(GOALS[g].label)}</Text>
                </Pressable>
              );
            })}
          </View>
          <Button label={tr('Done')} kind="line" small style={{ alignSelf: 'flex-start' }} onPress={() => setEditing(false)} />
        </View>
      ) : (
        <Button
          label={goals.length ? tr('Change goals') : tr('Pick goals')}
          kind="line"
          small
          icon="pencil"
          style={{ alignSelf: 'flex-start', marginTop: 12 }}
          onPress={() => setEditing(true)}
        />
      )}
      <Text style={styles.note}>{tr('General care tips, not medical advice.')}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  item: { gap: 4, paddingTop: 14, marginTop: 10, borderTopWidth: 1, borderTopColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { ...font.semibold, fontSize: 16, color: colors.text, flex: 1 },
  weeks: { ...font.medium, fontSize: 13, color: colors.muted },
  ask: { ...font.medium, fontSize: 14, color: colors.text },
  answers: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  answer: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.line2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  answerReached: { backgroundColor: colors.sage, borderColor: colors.sage },
  answerText: { ...font.semibold, fontSize: 14, color: colors.text },
  link: { minHeight: 32, justifyContent: 'center', alignSelf: 'flex-start' },
  linkText: { ...font.medium, fontSize: 13, color: colors.muted },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.line2,
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { ...font.semibold, fontSize: 14, color: colors.text },
  note: { ...font.regular, fontSize: 11.5, color: colors.dim, marginTop: 10 },
});
