import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { IconTile } from '@/components/bits';
import { Card, T } from '@/components/ui';
import { useStore } from '@/data/store';
import { todayKey } from '@/logic/dates';
import { quickCheckDue, quickReply, WORD, type Checkin } from '@/skin/model';
import { colors, font, radius } from '@/theme/tokens';
import { tr } from '@/i18n';

const now = () => Date.now();

/**
 * Once a week, ten seconds: how does your skin feel? One tap logs it as the overall score, so the
 * Skin chart keeps moving between photo check-ins.
 */
export function QuickSkinCard() {
  const s = useStore()!;
  const t = todayKey();
  const [said, setSaid] = useState<string | null>(null);
  if (!said && !quickCheckDue(s.checkins, t, s.config.quickSkip)) return null;

  const answer = (n: number) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const today = s.checkins.find((c) => c.date === t);
    const doc: Checkin = today
      ? { ...today, scores: { ...today.scores, overall: n } }
      : { id: `ck-${t}`, date: t, photos: {}, scores: { overall: n }, irritation: 'none', note: '', at: now(), quick: true };
    setSaid(quickReply(s.checkins, n, t));
    void s.saveCheckin(doc);
  };

  return (
    <Card style={{ gap: 12 }}>
      <View style={styles.head}>
        <IconTile name="face.smiling" color={colors.skin} />
        <View style={{ flex: 1 }}>
          <T variant="h2">{tr('How does your skin feel?')}</T>
          <T variant="sub">{said ? tr('Saved to your skin scores.') : tr('One tap, once a week.')}</T>
        </View>
      </View>
      {said ? (
        <Animated.View entering={FadeIn.duration(250)} style={{ gap: 8 }}>
          <T>{said}</T>
          <Pressable onPress={() => router.navigate('/skin')} accessibilityRole="button" hitSlop={6}>
            <Text style={styles.link}>{tr('See your skin scores')}</Text>
          </Pressable>
        </Animated.View>
      ) : (
        <>
          <View style={styles.row}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable
                key={n}
                onPress={() => answer(n)}
                accessibilityRole="button"
                accessibilityLabel={tr('{v}, {n} of 5', { v: WORD[n], n })}
                style={({ pressed }) => [styles.opt, pressed && { backgroundColor: colors.fill }]}>
                <Text style={styles.n}>{n}</Text>
                <Text style={styles.word}>{WORD[n]}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable
            onPress={() => s.updateConfig({ quickSkip: t })}
            accessibilityRole="button"
            hitSlop={6}
            style={{ alignSelf: 'flex-start' }}>
            <Text style={styles.link}>{tr('Not this week')}</Text>
          </Pressable>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', gap: 6 },
  opt: {
    flex: 1,
    minHeight: 58,
    borderRadius: radius.small,
    borderWidth: 1.5,
    borderColor: colors.line2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  n: { ...font.light, fontSize: 22, color: colors.text },
  word: { ...font.medium, fontSize: 11.5, color: colors.muted },
  link: { ...font.semibold, fontSize: 14, color: colors.muted },
});
