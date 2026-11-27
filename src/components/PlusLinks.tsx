import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/bits';
import { Card } from '@/components/ui';
import { useStore } from '@/data/store';
import { tr } from '@/i18n';
import { colors, font } from '@/theme/tokens';

/** The two Plus pages for skin and progress: 28-day programs and the monthly Glow report. */
export function PlusLinks() {
  const s = useStore();
  const running = !!s?.config.program && !s.config.program.ended;
  return (
    <Card style={{ paddingVertical: 6 }}>
      <Row
        icon="calendar"
        color={colors.skin}
        title={running ? tr('Your 28-day program') : tr('28-day programs')}
        sub={tr('Calm skin, barrier, SPF habit')}
        onPress={() => router.push('/program')}
      />
      <View style={styles.rule} />
      <Row
        icon="sparkles"
        color={colors.orchid}
        title={tr('Glow report')}
        sub={tr('Monthly before and after, and a timelapse')}
        onPress={() => router.push('/report')}
      />
    </Card>
  );
}

function Row({ icon, color, title, sub, onPress }: { icon: 'calendar' | 'sparkles'; color: typeof colors.skin; title: string; sub: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <Icon name={icon} size={17} color={color} />
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.sub}>{sub}</Text>
      </View>
      <Text style={styles.tag}>Plus</Text>
      <Icon name="chevron.right" size={13} color={colors.dim} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8 },
  title: { ...font.semibold, fontSize: 15.5, color: colors.text },
  sub: { ...font.regular, fontSize: 13, color: colors.dim, marginTop: 1 },
  tag: { ...font.semibold, fontSize: 11, letterSpacing: 0.4, color: colors.roseInk },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line2, marginLeft: 29 },
});
