import { StyleSheet, Text, View } from 'react-native';

import { T } from '@/components/ui';
import type { Clash } from '@/logic/clash';
import { colors, font, radius } from '@/theme/tokens';
import { tr } from '@/i18n';

/** Gold note when a step's actives clash with another step on the same nights. Advice only. */
export function ClashNote({ clashes }: { clashes: Clash[] }) {
  if (!clashes.length) return null;
  return (
    <View style={styles.box} accessibilityRole="alert">
      {clashes.map((x) => (
        <T key={x.text} variant="sub" style={{ color: colors.text }}>
          <Text style={{ ...font.semibold, color: colors.gold }}>{tr('With {name}: ', { name: x.with.name })}</Text>
          {tr(x.text)}
        </T>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 6, padding: 12, borderRadius: radius.small, borderWidth: 1, borderColor: colors.gold },
});
