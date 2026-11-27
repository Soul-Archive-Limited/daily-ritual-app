import * as Haptics from 'expo-haptics';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, T } from '@/components/ui';
import { useStore } from '@/data/store';
import type { Config } from '@/db/types';
import { WD } from '@/logic/dates';
import { gentleExfoliateDays } from '@/logic/schedule';
import { isActive } from '@/logic/scoring';
import { colors, font, minTouch, radius } from '@/theme/tokens';
import { tr, tn } from '@/i18n';

const ORDER = [1, 2, 3, 4, 5, 6, 0];

/** Wash days, exfoliation days (can follow wash days instead) and the check-in interval. */
export function ScheduleCard() {
  const s = useStore()!;
  const c = s.config;
  const adds = (on: string) =>
    s.steps
      .filter((x) => x.on === on)
      .map((x) => x.name)
      .join(', ') || tr('nothing yet');

  const toggleDay = (field: 'shampooDays' | 'exfoliateDays', d: number) => {
    Haptics.selectionAsync();
    const arr = c[field] ?? [];
    s.updateConfig({ [field]: arr.includes(d) ? arr.filter((x) => x !== d) : [...arr, d] } as Partial<Config>);
  };

  const days = (field: 'shampooDays' | 'exfoliateDays', label: string) => (
    <View style={styles.days} accessibilityLabel={label}>
      {ORDER.map((d) => {
        const on = (c[field] ?? []).includes(d);
        return (
          <Pressable
            key={d}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${WD[d]}`}
            onPress={() => toggleDay(field, d)}
            style={[styles.day, on && { backgroundColor: colors.sage }]}>
            <Text style={[styles.dayText, on && { color: colors.sageInk }]}>{WD[d].slice(0, 2)}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  // Turn on separate exfoliation days. Steps only move to them if the person says yes.
  const ownDays = () => {
    const acids = s.steps.filter((x) => x.on === 'shampoo' && isActive(x));
    const days = c.exfoliateDays?.length ? c.exfoliateDays : gentleExfoliateDays(c.shampooDays);
    const turnOn = (move: boolean) => {
      s.updateConfig({ exfoliateMode: true, exfoliateDays: days });
      if (move) for (const x of acids) s.updateStep(x.id, { on: 'exfoliate' });
      s.showToast(move ? tr('Moved {length} to exfoliation days', { length: acids.length }) : tr('Exfoliation has its own days'));
    };
    if (!acids.length) return turnOn(false);
    Alert.alert(
      tr('Move these to exfoliation days?'),
      tr('{map} run on wash days now. Move them to the new exfoliation days ({map2}), or keep them on wash days.', { map: acids.map((x) => tr(x.name)).join(', '), map2: days.map((d) => WD[d]).join(', ') }),
      [
        { text: tr('Cancel'), style: 'cancel' },
        { text: tr('Keep on wash days'), onPress: () => turnOn(false) },
        { text: tr('Move them'), onPress: () => turnOn(true) },
      ],
    );
  };

  return (
    <Card style={{ gap: 18 }}>
      <T variant="h2">{tr('Schedule')}</T>

      <View style={{ gap: 8 }}>
        <T variant="label">{tr('Wash days · adds {adds}', { adds: adds('shampoo') })}</T>
        {days('shampooDays', tr('Wash days'))}
      </View>

      {c.exfoliateMode ? (
        <View style={{ gap: 8 }}>
          <T variant="label">{tr('Exfoliation days · adds {adds}', { adds: adds('exfoliate') })}</T>
          {days('exfoliateDays', tr('Exfoliation days'))}
          <Button
            label={tr('Follow wash days instead')}
            kind="line"
            small
            style={{ alignSelf: 'flex-start' }}
            onPress={() => {
              s.updateConfig({ exfoliateMode: false });
              s.showToast(tr('Exfoliation now follows wash days.'));
            }}
          />
        </View>
      ) : (
        <View style={styles.archived}>
          <View style={{ flex: 1 }}>
            <T style={{ ...font.semibold }}>{tr('Exfoliation follows wash days.')}</T>
            <T variant="sub">
              {tr('Washing hair and exfoliating skin are separate choices. Giving acids their own, fewer days is gentler.')}
            </T>
          </View>
          <Button label={tr('Own days')} kind="line" small onPress={ownDays} />
        </View>
      )}

      <T variant="sub">{tr('Travelling, ill or the days moved? Use “Type of day” on Today. It changes that one day only.')}</T>

      <View style={{ gap: 8 }}>
        <T variant="label">{tr('Skin photo check-in')}</T>
        <View style={styles.seg} accessibilityRole="radiogroup">
          {[3, 5, 7, 14].map((n) => {
            const on = (c.checkinEvery || 3) === n;
            return (
              <Pressable
                key={n}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => s.updateConfig({ checkinEvery: n })}
                style={[styles.segBtn, on && { backgroundColor: colors.text }]}>
                <Text style={[styles.segText, on && { color: colors.bg }]}>{tn(n, '{n} day', '{n} days')}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  days: { flexDirection: 'row', gap: 6 },
  day: {
    flex: 1,
    height: minTouch,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.fill,
    borderWidth: 1,
    borderColor: colors.line,
  },
  dayText: { ...font.semibold, fontSize: 13.5, color: colors.muted },
  archived: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radius.small,
    backgroundColor: colors.fill,
  },
  seg: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.fill,
    borderWidth: 1,
    borderColor: colors.line,
  },
  segBtn: { flex: 1, minHeight: 38, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segText: { ...font.medium, fontSize: 13.5, color: colors.muted },
});
