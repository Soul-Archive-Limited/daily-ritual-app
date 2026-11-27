import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/bits';
import { Lune, type LuneMood, type LuneOutfit } from '@/components/Lune';
import type { Motive } from '@/logic/scoring';
import { colors, font, radius } from '@/theme/tokens';
import { tr } from '@/i18n';

/** Lune with today's line in a dark speech card. Tapping anywhere on it asks her something. */
export function LuneSays({
  mood,
  line,
  react,
  outfit,
  onAsk,
  compact,
}: {
  mood: LuneMood;
  line: Motive;
  react?: number;
  outfit?: LuneOutfit;
  onAsk?: () => void;
  /** Stacked and narrow, to sit beside the glow orb */
  compact?: boolean;
}) {
  // The whole card asks Lune: her picture, the words and the empty space around them.
  return (
    <Pressable
      style={({ pressed }) => [styles.card, compact && styles.compact, pressed && onAsk && { opacity: 0.92 }]}
      onPress={onAsk}
      disabled={!onAsk}
      accessibilityRole={onAsk ? 'button' : undefined}
      accessibilityLabel={onAsk ? `Lune: ${line.before}${line.em ?? ''}${line.after ?? ''}` : undefined}
      accessibilityHint={onAsk ? tr('Ask Lune about your skin and routine') : undefined}>
      <Lune mood={mood} size={compact ? 50 : 64} react={react} outfit={outfit} onTap={onAsk} />
      <View style={{ flex: 1, alignSelf: 'stretch', justifyContent: 'center' }}>
        {compact ? null : <Text style={styles.who}>{tr('Lune')}</Text>}
        <Text style={[styles.text, compact && styles.textCompact]}>
          {line.before}
          {line.em ? <Text style={styles.em}>{line.em}</Text> : null}
          {line.after ?? ''}
        </Text>
        {onAsk ? (
          <View style={styles.ask}>
            <Icon name="sparkles" size={12} color={colors.rose} />
            <Text style={styles.askText}>{compact ? tr('Ask Lune') : tr('Ask me about your skin')}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.ink,
    borderRadius: radius.card,
    borderCurve: 'continuous',
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  compact: { flexDirection: 'column', alignItems: 'flex-start', gap: 6, paddingTop: 14, flex: 1 },
  textCompact: { fontSize: 14, lineHeight: 19, marginTop: 0 },
  who: { ...font.semibold, fontSize: 12, letterSpacing: 0.6, textTransform: 'uppercase', color: colors.rose },
  text: { ...font.regular, fontSize: 15.5, lineHeight: 21, color: colors.onInk, marginTop: 2 },
  em: { ...font.bold },
  ask: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 },
  askText: { ...font.semibold, fontSize: 13, color: colors.rose },
});
