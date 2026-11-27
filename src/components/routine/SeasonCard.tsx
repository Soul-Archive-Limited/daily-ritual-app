import { StyleSheet, View } from 'react-native';

import { Icon, IconTile } from '@/components/bits';
import { Button, Card, T } from '@/components/ui';
import { deviceTz, useStore } from '@/data/store';
import { SEASON_LABEL, seasonAt, seasonTips, type Season } from '@/logic/season';
import { colors } from '@/theme/tokens';
import { tr } from '@/i18n';

const ICON = { summer: 'sun.max', winter: 'snowflake', spring: 'leaf', autumn: 'wind', tropical: 'humidity' } as const;
const TINT: Record<Season, string> = {
  summer: colors.morning as string,
  winter: colors.health as string,
  spring: colors.sage as string,
  autumn: colors.gold as string,
  tropical: colors.morning as string,
};

/** What to tweak as the weather turns, where you are now. Swaps happen only on a tap, with Undo. */
export function SeasonCard() {
  const s = useStore()!;
  const c = s.config;
  const season = seasonAt(new Date().getMonth(), c.place?.lat, c.place?.tz ?? c.lastTz ?? deviceTz());
  const tips = seasonTips(season, s.steps, { budget: c.budget, skin: c.skinType, uv: s.sun?.peak, region: c.region });
  if (!tips.length) return null;
  return (
    <Card style={{ gap: 4 }}>
      <View style={styles.head}>
        <IconTile name={ICON[season]} color={TINT[season]} />
        <View style={{ flex: 1 }}>
          <T variant="h2">
            {SEASON_LABEL[season]}
            {c.place?.name ? ` in ${c.place.name}` : ''}
          </T>
          <T variant="sub">{tr('Small changes for the weather. Follows you when you travel.')}</T>
        </View>
      </View>
      {tips.map((t) => (
        <View key={t.text} style={styles.item}>
          <View style={{ paddingTop: 2 }}>
            <Icon name="circle.fill" size={6} color={colors.muted} />
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <T>{tr(t.text)}</T>
            {t.swap ? (
              <Button
                label={t.swap.label}
                kind="line"
                small
                style={{ alignSelf: 'flex-start' }}
                onPress={() =>
                  s.replaceSteps(
                    s.steps.map((x) => (x.id === t.swap!.stepId ? { ...x, product: t.swap!.product } : x)),
                    t.swap!.done,
                  )
                }
              />
            ) : null}
          </View>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  item: { flexDirection: 'row', gap: 10, paddingTop: 10 },
});
