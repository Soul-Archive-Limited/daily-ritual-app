import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, IconTile } from '@/components/bits';
import { Card } from '@/components/ui';
import { useStore } from '@/data/store';
import { tr } from '@/i18n';
import { todayKey } from '@/logic/dates';
import { PROGRAM_DAYS, programProgress, type Cell, type ProgramProgress } from '@/logic/programs';
import { infoCache } from '@/logic/progress';
import { colors, font } from '@/theme/tokens';

export function useProgram(): ProgramProgress | null {
  const s = useStore();
  const t = todayKey();
  return useMemo(() => {
    if (!s?.config.program) return null;
    const info = infoCache(s.config, s.steps, s.days, t);
    return programProgress(s.config.program, info, s.days, t);
  }, [s, t]);
}

/** The 28 days as small squares, two weeks to a row. */
export function ProgramDots({ cells, color, size = 7 }: { cells: Cell[]; color: string | typeof colors.sage; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 3, width: (size + 3) * 14 }}>
      {cells.map((c, i) => (
        <View
          key={i}
          style={{
            width: size,
            height: size,
            borderRadius: size / 3,
            backgroundColor: c === 'hit' ? color : c === 'later' ? colors.fill : colors.line2,
            borderWidth: c === 'today' ? 1 : 0,
            borderColor: color,
            opacity: c === 'off' ? 0.4 : 1,
          }}
        />
      ))}
    </View>
  );
}

/** On Today while a program runs (and the day it finishes): which day, today's aim, and the 28 days. */
export function ProgramCard() {
  const p = useProgram();
  const s = useStore();
  if (!p || !s?.config.program || s.config.program.ended || p.day > PROGRAM_DAYS) return null;
  const color = colors[p.program.color];
  const today = p.finished ? null : p.cells[p.day];
  return (
    <Pressable onPress={() => router.push('/program')} accessibilityRole="button" style={({ pressed }) => pressed && { opacity: 0.85 }}>
      <Card style={{ gap: 10, padding: 16 }}>
        <View style={styles.head}>
          <IconTile name={p.program.icon} color={color} />
          <View style={{ flex: 1 }}>
            <Text style={styles.kicker}>
              {p.finished ? tr('Program finished') : tr('Day {n} of {of}', { n: p.day + 1, of: PROGRAM_DAYS })}
              {' · '}
              {tr(p.program.name)}
            </Text>
            <Text style={styles.aim}>
              {p.finished
                ? tr('Done on {n} of {of} days. See how it went.', { n: p.hits, of: p.judged })
                : p.program.aim(p.week)}
            </Text>
          </View>
          {today === 'hit' ? <Icon name="checkmark.circle.fill" size={20} color={color} /> : <Icon name="chevron.right" size={14} color={colors.dim} />}
        </View>
        {!p.finished ? <Text style={styles.tip}>{p.tip}</Text> : null}
        <ProgramDots cells={p.cells} color={color} />
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  kicker: { ...font.semibold, fontSize: 12.5, color: colors.dim },
  aim: { ...font.semibold, fontSize: 15.5, color: colors.text, marginTop: 1 },
  tip: { ...font.regular, fontSize: 14, color: colors.muted, lineHeight: 19 },
});
