import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import type { SFSymbol } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useOnDeviceAI } from '@/ai/coach';
import { Icon } from '@/components/bits';
import { StepPhoto } from '@/components/glow/StepPhoto';
import { useStore } from '@/data/store';
import { locale, tr } from '@/i18n';
import { parseKey, todayKey } from '@/logic/dates';
import { searchAll, type Hit } from '@/logic/search';
import { colors, font, minTouch } from '@/theme/tokens';

const GROUPS: { kind: Hit['kind']; title: string; icon: SFSymbol }[] = [
  { kind: 'step', title: 'Steps', icon: 'checklist' },
  { kind: 'product', title: 'Products', icon: 'shippingbox' },
  { kind: 'routine', title: 'Routines', icon: 'list.bullet.rectangle' },
  { kind: 'checkin', title: 'Skin check-ins', icon: 'camera' },
  { kind: 'place', title: 'In the app', icon: 'arrow.up.forward.app' },
];

const IDEAS = ['Sunscreen', 'Reminders', 'Themes', 'Barcode', 'Program'];

/**
 * Find anything: a step, a product (also by an ingredient), a routine, a skin check-in note, or a
 * place in the app. Forgiving of typos. When nothing matches, offer to ask Lune or add it as a product.
 */
export default function Search() {
  const s = useStore();
  const ai = useOnDeviceAI();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const hits = useMemo(
    () => (s ? searchAll(q, { config: s.config, steps: s.steps, shelf: s.shelf, checkins: s.checkins }) : []),
    [q, s],
  );
  if (!s) return null;

  const open = (h: Hit) => {
    Haptics.selectionAsync();
    router.back();
    setTimeout(() => {
      if (h.kind === 'step') router.push({ pathname: '/step/[id]', params: { id: h.id } });
      else if (h.kind === 'product') router.push({ pathname: '/product/[id]', params: { id: h.id } });
      else if (h.kind === 'routine') router.push({ pathname: '/routine-new', params: { id: h.id } });
      else if (h.kind === 'checkin') router.navigate('/skin');
      else router.push(h.href as never);
    }, 250);
  };
  const go = (fn: () => void) => () => {
    router.back();
    setTimeout(fn, 250);
  };
  const query = q.trim();

  return (
    <View style={[styles.screen, { paddingTop: 16 }]} collapsable={false}>
      <View style={styles.bar}>
        <Icon name="magnifyingglass" size={16} color={colors.dim} />
        <TextInput
          value={q}
          onChangeText={setQ}
          autoFocus
          placeholder={tr('Search steps, products, settings…')}
          placeholderTextColor={colors.dim}
          style={styles.input}
          autoCorrect={false}
          spellCheck={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
          accessibilityLabel={tr('Search')}
        />
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button">
          <Text style={styles.cancel}>{tr('Cancel')}</Text>
        </Pressable>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 40 }]}>
        {query.length < 2 ? (
          <View style={styles.ideas}>
            {IDEAS.map((w) => (
              <Pressable key={w} onPress={() => setQ(tr(w))} style={({ pressed }) => [styles.idea, pressed && { opacity: 0.7 }]}>
                <Text style={styles.ideaText}>{tr(w)}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {GROUPS.map((g) => {
          const list = hits.filter((h) => h.kind === g.kind);
          if (!list.length) return null;
          return (
            <Animated.View key={g.kind} entering={FadeIn.duration(160)} style={{ gap: 6 }}>
              <Text style={styles.group}>{tr(g.title)}</Text>
              <View style={styles.card}>
                {list.map((h, i) => (
                  <Pressable
                    key={`${h.kind}-${h.id}`}
                    onPress={() => open(h)}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.row, i > 0 && styles.rule, pressed && { opacity: 0.7 }]}>
                    {h.kind === 'step' ? (
                      <StepPhoto step={{ id: h.id, name: h.title, slot: h.slot as never }} day={todayKey()} size={36} radius={10} />
                    ) : (
                      <View style={styles.ic}>
                        <Icon name={g.icon} size={15} color={colors.text} />
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.title} numberOfLines={1}>
                        {h.title}
                      </Text>
                      {h.kind === 'checkin' ? (
                        <Text style={styles.sub} numberOfLines={1}>
                          {parseKey(h.date).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' })}
                          {h.sub !== h.date ? ` · ${h.sub}` : ''}
                        </Text>
                      ) : h.sub ? (
                        <Text style={styles.sub} numberOfLines={1}>
                          {h.sub}
                        </Text>
                      ) : null}
                    </View>
                    <Icon name="chevron.right" size={12} color={colors.dim} />
                  </Pressable>
                ))}
              </View>
            </Animated.View>
          );
        })}

        {query.length >= 2 ? (
          <View style={{ gap: 6 }}>
            {!hits.length ? <Text style={styles.none}>{tr('Nothing in your routine matches “{q}”.', { q: query })}</Text> : null}
            <View style={styles.card}>
              {ai ? (
                <Pressable
                  onPress={go(() => router.push({ pathname: '/ask', params: { q: query } }))}
                  style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
                  <View style={styles.ic}>
                    <Icon name="sparkles" size={15} color={colors.roseInk} />
                  </View>
                  <Text style={[styles.title, { flex: 1 }]} numberOfLines={1}>
                    {tr('Ask Lune: “{q}”', { q: query })}
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={go(() => router.push({ pathname: '/product/new', params: { name: query } }))}
                style={({ pressed }) => [styles.row, ai && styles.rule, pressed && { opacity: 0.7 }]}>
                <View style={styles.ic}>
                  <Icon name="plus" size={15} color={colors.text} />
                </View>
                <Text style={[styles.title, { flex: 1 }]} numberOfLines={1}>
                  {tr('Add “{q}” as a product', { q: query })}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    paddingLeft: 14,
    paddingRight: 12,
    minHeight: minTouch + 4,
    borderRadius: 999,
    backgroundColor: colors.card,
  },
  input: { flex: 1, ...font.regular, fontSize: 17, color: colors.text, paddingVertical: 10 },
  cancel: { ...font.semibold, fontSize: 15, color: colors.muted },
  body: { padding: 16, gap: 18 },
  ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  idea: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: colors.fill },
  ideaText: { ...font.medium, fontSize: 14, color: colors.text },
  group: { ...font.semibold, fontSize: 12.5, letterSpacing: 1, textTransform: 'uppercase', color: colors.dim, marginLeft: 4 },
  card: { borderRadius: 22, borderCurve: 'continuous', backgroundColor: colors.card, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line2 },
  ic: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.fill },
  title: { ...font.semibold, fontSize: 15.5, color: colors.text },
  sub: { ...font.regular, fontSize: 13, color: colors.dim, marginTop: 1 },
  none: { ...font.regular, fontSize: 14.5, color: colors.muted, marginLeft: 4 },
});
