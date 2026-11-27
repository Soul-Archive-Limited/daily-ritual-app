import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, IconTile } from '@/components/bits';
import { Card, T } from '@/components/ui';
import { useStore } from '@/data/store';
import type { Step } from '@/db/types';
import { tr } from '@/i18n';
import { alternativesFor } from '@/logic/alternatives';
import { readIngredients } from '@/logic/ingredients';
import { lookupBarcode } from '@/products/lookup';
import { searchProducts } from '@/products/search';
import { colors, font } from '@/theme/tokens';

/**
 * "What's in it": the ingredients that matter in plain words, things worth knowing, and how it fits
 * the routine. From the printed list in Open Beauty Facts; general guidance, not a safety rating.
 */
export function IngredientCard({ text, name, self = [] }: { text: string; name: string; self?: Step[] }) {
  const s = useStore()!;
  const [all, setAll] = useState(false);
  const r = readIngredients(text, s.steps, self, name);
  return (
    <Card style={{ gap: 12 }}>
      <View style={styles.head}>
        <IconTile name="list.bullet.clipboard" color={colors.health} />
        <View style={{ flex: 1 }}>
          <T variant="h2">{tr('What’s in it')}</T>
          <T variant="sub">{tr('{n} ingredients, from the printed list', { n: r.count })}</T>
        </View>
      </View>
      {r.found.length ? (
        <View style={{ gap: 10 }}>
          {r.found.map((f) => (
            <View key={f.id} style={styles.item}>
              <View style={[styles.dot, { backgroundColor: colors.sage }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{f.name}</Text>
                <Text style={styles.does}>{f.does}</Text>
              </View>
            </View>
          ))}
        </View>
      ) : (
        <T variant="sub">{tr('No standout actives: a simple, basic formula.')}</T>
      )}
      {r.flags.map((f) => (
        <View key={f} style={styles.item}>
          <Icon name="exclamationmark.circle" size={15} color={colors.gold} />
          <Text style={[styles.does, { flex: 1, color: colors.text }]}>{f}</Text>
        </View>
      ))}
      <View style={styles.fit}>
        <Text style={styles.fitTitle}>{tr('With your routine')}</Text>
        {r.fit.map((f) => (
          <Text key={f} style={styles.does}>
            {f}
          </Text>
        ))}
      </View>
      <Pressable onPress={() => setAll((v) => !v)} accessibilityRole="button" hitSlop={8}>
        <Text style={styles.link}>{all ? tr('Hide the full list') : tr('Show the full list')}</Text>
      </Pressable>
      {all ? <Text style={styles.full}>{text}</Text> : null}
      <Text style={styles.small}>{tr('General guidance from the ingredient list, not medical advice. Patch-test anything new.')}</Text>
    </Card>
  );
}

/**
 * For a product on the shelf: its ingredient card, or a button to look them up by name; and
 * picks for the same job at three prices.
 */
export function ProductInsights({ id, name, steps }: { id: string; name: string; steps: Step[] }) {
  const s = useStore()!;
  const r = s.shelf[id] ?? {};
  const [busy, setBusy] = useState(false);
  const [none, setNone] = useState(false);
  const alts = alternativesFor(name, r.ingredients ?? '', steps, s.config.region);

  const find = async () => {
    setBusy(true);
    setNone(false);
    try {
      const hits = await searchProducts(name);
      const withCode = hits.find((h) => /^\d{8,14}$/.test(h.code));
      const d = withCode ? await lookupBarcode(withCode.code) : null;
      if (d?.ingredients) s.saveShelf(id, { code: d.code, ingredients: d.ingredients, category: d.category || undefined });
      else setNone(true);
    } catch {
      setNone(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 12 }}>
      {r.ingredients ? (
        <IngredientCard text={r.ingredients} name={name} self={steps} />
      ) : (
        <Card style={{ gap: 10 }}>
          <T variant="h2">{tr('What’s in it')}</T>
          <T variant="sub">
            {none
              ? tr('Couldn’t find its ingredient list. Scan the barcode when you add it, or check the box.')
              : tr('Look up the ingredient list to see the actives, anything worth knowing and how it fits your routine.')}
          </T>
          <Pressable onPress={find} disabled={busy} accessibilityRole="button" style={({ pressed }) => [styles.btn, pressed && { opacity: 0.7 }]}>
            {busy ? <ActivityIndicator size="small" /> : <Icon name="magnifyingglass" size={14} color={colors.text} />}
            <Text style={styles.btnText}>{tr('Find the ingredients')}</Text>
          </Pressable>
        </Card>
      )}
      {alts.length ? (
        <Card style={{ gap: 12 }}>
          <View style={styles.head}>
            <IconTile name="arrow.left.arrow.right" color={colors.gold} />
            <View style={{ flex: 1 }}>
              <T variant="h2">{tr('Alternatives')}</T>
              <T variant="sub">{tr('Well-known picks for the same job, cheapest first')}</T>
            </View>
          </View>
          {alts.map((a) => (
            <View key={a.name} style={styles.alt}>
              <Text style={styles.price}>{'$'.repeat(a.tier)}</Text>
              <Text style={[styles.name, { flex: 1 }]}>{a.name}</Text>
            </View>
          ))}
          <Text style={styles.small}>{tr('Suggestions to compare, not checked against local stock or prices.')}</Text>
        </Card>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 7 },
  name: { ...font.semibold, fontSize: 15, color: colors.text },
  does: { ...font.regular, fontSize: 13.5, lineHeight: 19, color: colors.muted },
  fit: { padding: 12, borderRadius: 14, backgroundColor: colors.fill, gap: 4 },
  fitTitle: { ...font.semibold, fontSize: 13, color: colors.text },
  link: { ...font.semibold, fontSize: 14, color: colors.roseInk },
  full: { ...font.regular, fontSize: 12.5, lineHeight: 18, color: colors.dim },
  small: { ...font.regular, fontSize: 12, color: colors.dim, lineHeight: 16 },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, backgroundColor: colors.fill },
  btnText: { ...font.semibold, fontSize: 14, color: colors.text },
  alt: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  price: { ...font.bold, fontSize: 13, color: colors.gold, width: 30 },
});
