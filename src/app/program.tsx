import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { Icon, IconTile } from '@/components/bits';
import { SheetBody } from '@/components/SheetBody';
import { SheetDone } from '@/components/SheetDone';
import { ProgramDots, useProgram } from '@/components/today/ProgramCard';
import { Button, Card, T } from '@/components/ui';
import { useStore } from '@/data/store';
import { tr } from '@/i18n';
import { todayKey } from '@/logic/dates';
import { PROGRAM_DAYS, PROGRAMS, suggestProgram, type Program, type ProgramId } from '@/logic/programs';
import { usePlus } from '@/plus/Plus';
import { colors, font } from '@/theme/tokens';

const enter = (i: number) => FadeInDown.duration(340).delay(45 * Math.min(i, 6));

/**
 * 28-day programs (Plus). Pick one, start today, and Today shows the day's aim. Nothing in the
 * routine changes: the program only counts the days you met its aim, from what you already tick.
 */
export default function ProgramScreen() {
  const s = useStore();
  const plus = usePlus();
  const p = useProgram();
  const [picked, setPicked] = useState<ProgramId | null>(null);
  if (!s) return <View style={styles.screen} />;
  const running = p && !s.config.program?.ended && !p.finished ? p : null;
  const finished = p && !s.config.program?.ended && p.finished ? p : null;

  const start = (id: ProgramId) => {
    if (!plus.active) return router.push('/plus');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    void s.updateConfig({ program: { id, start: todayKey() } });
    setPicked(null);
  };
  const end = () =>
    Alert.alert(tr('End this program?'), tr('Your routine stays as it is. You can start any program again later.'), [
      { text: tr('Keep going'), style: 'cancel' },
      { text: tr('End it'), style: 'destructive', onPress: () => void s.updateConfig({ program: { ...s.config.program!, ended: todayKey() } }) },
    ]);
  const choose = () => {
    void s.updateConfig({ program: undefined });
    setPicked(null);
  };

  if (running) {
    const prog = running.program;
    const color = colors[prog.color];
    return (
      <SheetBody style={{ padding: 16, gap: 14, paddingBottom: 80 }}>
        <SheetDone />
        <Animated.View entering={enter(0)}>
          <Card style={{ gap: 14 }}>
            <View style={styles.head}>
              <IconTile name={prog.icon} color={color} />
              <View style={{ flex: 1 }}>
                <Text style={styles.kicker}>{tr(prog.name).toUpperCase()}</Text>
                <Text style={styles.day}>
                  {tr('Day {n}', { n: running.day + 1 })}
                  <Text style={{ color: colors.dim }}> / {PROGRAM_DAYS}</Text>
                </Text>
              </View>
            </View>
            <View style={{ gap: 4 }}>
              <Text style={styles.label}>{tr('Today’s aim')}</Text>
              <Text style={styles.aim}>{prog.aim(running.week)}</Text>
              {running.cells[running.day] === 'hit' ? (
                <Text style={[styles.done, { color }]}>{tr('Done for today')}</Text>
              ) : null}
            </View>
            <Text style={styles.tip}>{running.tip}</Text>
            <ProgramDots cells={running.cells} color={color} size={12} />
            <T variant="sub">
              {running.judged
                ? tr('Done on {n} of {of} days so far.', { n: running.hits, of: running.judged })
                : tr('Your first day. It fills in as you tick your routine.')}
            </T>
          </Card>
        </Animated.View>
        <Animated.View entering={enter(1)}>
          <Weeks prog={prog} current={running.week} />
        </Animated.View>
        {prog.needs(s.steps) ? (
          <Card style={{ gap: 8 }}>
            <T variant="sub">{prog.needs(s.steps)}</T>
            <Button label={tr('Open Routine')} kind="line" small onPress={() => router.navigate('/routine')} />
          </Card>
        ) : null}
        <Animated.View entering={enter(2)}>
          <Button label={tr('End program')} kind="plain" onPress={end} />
        </Animated.View>
      </SheetBody>
    );
  }

  const sel = PROGRAMS.find((x) => x.id === picked) ?? null;
  const tip = suggestProgram(s.config.goals, s.checkins.find((c) => Object.keys(c.scores).length));
  // The suggested one first.
  const list = [...PROGRAMS].sort((a, b) => (a.id === tip.id ? -1 : b.id === tip.id ? 1 : 0));
  return (
    <SheetBody style={{ padding: 16, gap: 14, paddingBottom: 80 }}>
      <SheetDone />
      {finished ? (
        <Animated.View entering={enter(0)}>
          <Card style={{ gap: 10 }}>
            <IconTile name="rosette" color={colors[finished.program.color]} />
            <T variant="h2">{tr('{name}: 28 days done', { name: tr(finished.program.name) })}</T>
            <T variant="sub">{tr('You met the aim on {n} of {of} days.', { n: finished.hits, of: finished.judged })}</T>
            <ProgramDots cells={finished.cells} color={colors[finished.program.color]} size={12} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button label={tr('Start again')} small onPress={() => start(finished.program.id)} />
              <Button label={tr('Choose another')} kind="line" small onPress={choose} />
            </View>
          </Card>
        </Animated.View>
      ) : (
        <Animated.View entering={enter(0)} style={{ gap: 4 }}>
          <Text style={styles.title}>{tr('28-day programs')}</Text>
          <T variant="sub">{tr('Four weeks, one aim a day, using the routine you already have. Nothing in it changes.')}</T>
          <Card style={{ gap: 12, marginTop: 10 }}>
            <Text style={styles.label}>{tr('How it works')}</Text>
            {[
              [tr('Pick one goal for four weeks.'), 'target'],
              [tr('Each day Today shows one aim and a tip. You just tick your routine as usual.'), 'checklist'],
              [tr('Each week has a theme, and the squares fill in on the days you meet the aim.'), 'square.grid.3x3.fill'],
              [tr('After 28 days you see how many days you made it, and can start again or pick another.'), 'rosette'],
            ].map(([text, icon], i) => (
              <View key={i} style={styles.how}>
                <View style={styles.howIcon}>
                  <Icon name={icon as 'target'} size={14} color={colors.text} />
                </View>
                <Text style={styles.howText}>{text}</Text>
              </View>
            ))}
          </Card>
        </Animated.View>
      )}

      {list.map((x, i) => (
        <Animated.View key={x.id} entering={enter(i + 1)}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              setPicked(picked === x.id ? null : x.id);
            }}
            accessibilityRole="button"
            accessibilityState={{ expanded: picked === x.id }}
            style={({ pressed }) => pressed && { opacity: 0.85 }}>
            <Card style={[{ gap: 6 }, picked === x.id && { borderColor: colors[x.color], borderWidth: 1 }]}>
              <View style={styles.head}>
                <IconTile name={x.icon} color={colors[x.color]} />
                <View style={{ flex: 1 }}>
                  {x.id === tip.id ? <Text style={[styles.suggest, { color: colors[x.color] }]}>{tr('Suggested for you')}</Text> : null}
                  <T variant="h2">{tr(x.name)}</T>
                  <T variant="sub">{tr(x.blurb)}</T>
                  {x.id === tip.id ? <Text style={styles.why}>{tip.why}</Text> : null}
                </View>
                {!plus.active ? <Icon name="lock.fill" size={13} color={colors.dim} /> : null}
              </View>
            </Card>
          </Pressable>
        </Animated.View>
      ))}

      {sel ? (
        <Animated.View entering={FadeIn.duration(220)} style={{ gap: 12 }}>
          <Card style={{ gap: 4 }}>
            <Text style={styles.label}>{tr('Every day')}</Text>
            <Text style={styles.aim}>{sel.aim(0)}</Text>
          </Card>
          <Weeks prog={sel} />
          {sel.needs(s.steps) ? <T variant="sub" style={{ color: colors.gold }}>{sel.needs(s.steps)}</T> : null}
          <Button
            label={plus.active ? tr('Start {name} today', { name: tr(sel.name) }) : tr('Start with Plus')}
            onPress={() => start(sel.id)}
          />
        </Animated.View>
      ) : null}
    </SheetBody>
  );
}

function Weeks({ prog, current }: { prog: Program; current?: number }) {
  return (
    <Card style={{ gap: 12 }}>
      {prog.weeks.map((w, i) => (
        <View key={i} style={[styles.week, current != null && i !== current && { opacity: i < current ? 0.5 : 0.75 }]}>
          <View style={[styles.wn, i === current && { backgroundColor: colors[prog.color] }]}>
            <Text style={[styles.wnText, i === current && { color: colors.onInk }]}>{i + 1}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.wTitle}>{tr(w.title)}</Text>
            <Text style={styles.wAim}>{tr(w.tips[0])}</Text>
          </View>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { ...font.light, fontSize: 30, color: colors.text },
  kicker: { ...font.semibold, fontSize: 11.5, letterSpacing: 1.2, color: colors.dim },
  day: { ...font.light, fontSize: 34, color: colors.text, fontVariant: ['tabular-nums'] },
  label: { ...font.semibold, fontSize: 12.5, color: colors.dim },
  aim: { ...font.semibold, fontSize: 17, color: colors.text },
  done: { ...font.semibold, fontSize: 14 },
  tip: { ...font.regular, fontSize: 15, color: colors.muted, lineHeight: 21 },
  week: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  how: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  howIcon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.fill },
  howText: { ...font.regular, flex: 1, fontSize: 14.5, lineHeight: 20, color: colors.text, paddingTop: 4 },
  suggest: { ...font.bold, fontSize: 11.5, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 2 },
  why: { ...font.medium, fontSize: 13, color: colors.muted, marginTop: 4 },
  wn: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.fill },
  wnText: { ...font.semibold, fontSize: 13, color: colors.text },
  wTitle: { ...font.semibold, fontSize: 15, color: colors.text },
  wAim: { ...font.regular, fontSize: 13, color: colors.dim },
});
