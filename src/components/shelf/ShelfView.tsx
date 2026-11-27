import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Icon } from '@/components/bits';
import { GrowBar } from '@/components/glow/GrowBar';
import { Battery, ProductPic, productColor } from '@/components/shelf/bits';
import { ProductSearch } from '@/components/shelf/ProductSearch';
import { Screen } from '@/components/Screen';
import { HeaderButton } from '@/components/TabHeader';
import { Card, Pill, T } from '@/components/ui';
import { useStore } from '@/data/store';
import { ShoppingList } from '@/components/shelf/ShoppingList';
import { lowItems, useShelf, type ShelfItem } from '@/data/useShelf';
import { searchable, STATUS_LABEL, type Status } from '@/logic/shelf';
import { AURA, colors, font, SLOTS } from '@/theme/tokens';
import { tn, tr } from '@/i18n';

const enter = (i: number) => FadeInDown.duration(360).delay(40 * i);
const ORDER: Record<Status, number> = { empty: 0, low: 1, unset: 2, half: 3, fresh: 4 };

const shortName = (n: string) => {
  const w = n.replace(/[’']/g, '').split(/\s+/);
  return w.length <= 2 ? n : `${w.slice(0, 2).join(' ')}…`;
};

/** "Morning & Night · Face wash", each routine and step name once. */
const usedIn = (x: ShelfItem) => {
  const uniq = (a: string[]) => [...new Set(a)];
  const slots = uniq(x.p.steps.map((z) => SLOTS.find((y) => y.id === z.slot)?.name ?? '')).filter(Boolean);
  const names = uniq(x.p.steps.map((z) => z.name));
  return names.length ? `${slots.join(' & ')} · ${names.join(' · ')}` : tr('Bag only');
};

/** Short time left for a tile: "5 d", "3 wk", "2 mo". */
const shortLeft = (days: number | null) =>
  days == null
    ? ''
    : days < 14
      ? tr('{n} d', { n: Math.max(0, days) })
      : days < 60
        ? tr('{n} wk', { n: Math.round(days / 7) })
        : tr('{n} mo', { n: Math.round(days / 30) });

type Filter = 'all' | 'am' | 'pm' | 'health' | 'bag';

/**
 * Every product with how full it is, as a restock list or a toiletry bag, with packing for a trip.
 * Shown on the Routine tab under "Shelf"; `header` is that tab's header, given the pack and add buttons.
 */
export function ShelfView({ header }: { header: (buttons: ReactNode) => ReactNode }) {
  const s = useStore();
  const items = useShelf();
  const [filter, setFilter] = useState<Filter>('all');
  const view: 'list' | 'bag' = filter === 'bag' ? 'bag' : 'list';
  const setView = (v: 'list' | 'bag') => setFilter(v === 'bag' ? 'bag' : 'all');
  const [pack, setPack] = useState(false);
  const [q, setQ] = useState('');
  if (!s) return <View style={styles.screen} />;

  // Search matches the product, its brand or the steps it's used in.
  const query = searchable(q.trim());
  const shown = query
    ? items.filter((x) =>
        searchable([x.p.name, ...x.p.steps.map((z) => `${z.name} ${tr(z.name)}`)].join(' ')).includes(query),
      )
    : items;

  const low = lowItems(items);
  const unset = items.filter((x) => x.st.status === 'unset');
  const packedN = items.filter((x) => s.shelf[x.p.id]?.packed).length;
  const slotOrder = { am: 0, pm: 1, health: 2 } as Record<string, number>;
  const bag = [...shown].sort((a, b) => (slotOrder[a.p.steps[0]?.slot] ?? 3) - (slotOrder[b.p.steps[0]?.slot] ?? 3));
  const list = [...shown]
    .filter((x) => filter === 'all' || filter === 'bag' || x.p.steps.some((z) => z.slot === filter))
    .sort((a, b) => ORDER[a.st.status] - ORDER[b.st.status] || (a.st.left ?? 999) - (b.st.left ?? 999));

  const open = (id: string) => router.push({ pathname: '/product/[id]', params: { id } });
  const add = () => router.push({ pathname: '/product/new', params: query ? { name: q.trim() } : {} });
  const togglePacked = (id: string) => {
    Haptics.selectionAsync();
    s.saveShelf(id, { packed: !s.shelf[id]?.packed });
  };

  return (
    <Screen wide>
      {header(
        <>
          <HeaderButton
            onPress={() => {
              setPack((v) => !v);
              if (!pack) setView('bag');
            }}
            label={pack ? tr('Done packing') : tr('Pack for a trip')}
            on={pack}>
            <Icon name={pack ? 'checkmark' : 'suitcase'} size={19} color={pack ? colors.sageInk : colors.text} />
          </HeaderButton>
          <HeaderButton onPress={add} label={tr('Add a product')}>
            <Icon name="plus" size={19} />
          </HeaderButton>
        </>,
      )}
      <Animated.View entering={enter(0)} style={{ gap: 12 }}>
        <Text style={styles.count}>{tn(items.length, '{n} product', '{n} products')}</Text>
        <View style={styles.search}>
          <Icon name="magnifyingglass" size={15} color={colors.dim} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={tr('Find a product or step')}
            placeholderTextColor={colors.dim}
            style={styles.searchInput}
            clearButtonMode="while-editing"
            returnKeyType="search"
            autoCorrect={false}
            spellCheck={false}
            autoCapitalize="none"
            accessibilityLabel={tr('Find a product or step')}
          />
        </View>
        {/* Filters like the design's chips; Bag shows them standing in the toiletry bag. */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {(
            [
              ['all', tr('All')],
              ['am', tr('Morning')],
              ['pm', tr('Night')],
              ['health', tr('Health')],
              ['bag', tr('Bag')],
            ] as [Filter, string][]
          ).map(([id, label]) => {
            const on = filter === id;
            return (
              <Pressable
                key={id}
                onPress={() => {
                  Haptics.selectionAsync();
                  setFilter(id);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={[styles.chip, on && styles.chipOn]}>
                <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </Animated.View>

      {pack ? (
        <T variant="sub" style={{ marginHorizontal: 4 }}>
          {tr(
            'Tap what’s packed. Cabin bag only? Liquids, gels and sprays over 100 ml go in checked luggage, and all small ones in one clear 1 L bag.',
          )}
        </T>
      ) : null}

      {query && !pack ? (
        <Animated.View entering={enter(1)} style={{ gap: 10 }}>
          <ProductSearch
            query={q}
            onPick={(p) => router.push({ pathname: '/product/new', params: { name: p.name } })}
          />
          <Pressable
            onPress={() => router.push({ pathname: '/product/new', params: { name: q.trim() } })}
            accessibilityRole="button"
            style={({ pressed }) => [styles.row, styles.addRow, pressed && { backgroundColor: colors.fill }]}>
            <View style={styles.addIcon}>
              <Icon name="plus" size={16} color={colors.sageInk} />
            </View>
            <Text style={styles.name} numberOfLines={1}>
              {tr('Add “{q}”', { q: q.trim() })}
            </Text>
          </Pressable>
        </Animated.View>
      ) : null}

      {view === 'list' && !pack && !query && low.length ? (
        <Animated.View entering={enter(2)} style={{ gap: 12 }}>
          {/* The one running out first, big, like the design. */}
          <Pressable
            onPress={() => open(low[0].p.id)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.banner, pressed && { transform: [{ scale: 0.985 }] }]}>
            <View style={styles.bannerPic}>
              <ProductPic p={low[0].p} st={low[0].st} width={40} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.bannerEyebrow}>
                {(low[0].st.left != null && low[0].st.left > 0
                  ? tn(low[0].st.left, 'Runs out in {n} day', 'Runs out in {n} days')
                  : tr('Probably finished')
                ).toUpperCase()}
              </Text>
              <Text style={styles.name} numberOfLines={2}>
                {tr(low[0].p.name)}
              </Text>
            </View>
            <View style={styles.bannerBtn}>
              <Text style={styles.bannerBtnText}>{tr('Restock')}</Text>
            </View>
          </Pressable>
          {low.length > 1 ? <ShoppingList items={low} /> : null}
        </Animated.View>
      ) : null}

      {view === 'list' && !pack ? (
        <Animated.View entering={enter(2)}>
          <View style={styles.tiles}>
            {list.map((x) => {
              return (
                <Pressable
                  key={x.p.id}
                  onPress={() => open(x.p.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${x.p.name}. ${STATUS_LABEL[x.st.status]}${x.st.frac != null ? tr(', about {Math}% left', { Math: Math.round(x.st.frac * 100) }) : ''}`}
                  style={({ pressed }) => [styles.tile, pressed && { transform: [{ scale: 0.98 }] }]}>
                  <View style={styles.tilePic}>
                    <ProductPic p={x.p} st={x.st} width={58} />
                  </View>
                  <Text style={styles.name} numberOfLines={2}>
                    {tr(x.p.name)}
                  </Text>
                  <View style={styles.meta}>
                    <View style={[styles.dot, { backgroundColor: productColor(x.p) }]} />
                    <Text style={styles.small} numberOfLines={1}>
                      {usedIn(x)}
                    </Text>
                  </View>
                  <View style={styles.tileFoot}>
                    {x.st.frac == null ? (
                      <Text style={[styles.small, { color: colors.text }]}>{tr('Add open date')}</Text>
                    ) : (
                      <>
                        <GrowBar
                          p={x.st.frac}
                          height={5}
                          tint={x.st.frac <= 0.15 ? LOW_TINT : AURA}
                          style={{ flex: 1 }}
                        />
                        <Text style={styles.short}>{shortLeft(x.st.left)}</Text>
                      </>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
          <Card style={{ paddingHorizontal: 8, paddingVertical: 8, marginTop: 12 }}>
            {!items.length ? (
              <T variant="sub" style={{ padding: 16, textAlign: 'center' }}>
                {tr('Your bag is empty. Add products to your steps on the Routine tab, or add one here.')}
              </T>
            ) : query && !list.length ? (
              <T variant="sub" style={{ padding: 16, textAlign: 'center' }}>
                {tr('Nothing on your shelf matches “{q}”. Add it from the matches below, or by name.', { q: q.trim() })}
              </T>
            ) : null}
            <Pressable
              onPress={add}
              accessibilityRole="button"
              style={({ pressed }) => [styles.row, styles.addRow, pressed && { backgroundColor: colors.fill }]}>
              <View style={styles.addIcon}>
                <Icon name="plus" size={16} color={colors.sageInk} />
              </View>
              <Text style={styles.name}>
                {query && !list.length ? tr('Add “{q}” as a product', { q: q.trim() }) : tr('Add a product')}
              </Text>
            </Pressable>
          </Card>
        </Animated.View>
      ) : (
        <Animated.View entering={enter(2)} style={{ gap: 12 }}>
          {!pack && (low.length || unset.length) ? (
            <View style={styles.pills}>
              {low.map((x) => (
                <Pressable key={x.p.id} onPress={() => open(x.p.id)} accessibilityRole="button">
                  <Pill tone="warn">
                    {tr(x.p.name)} · {x.st.status === 'empty' ? 'finished?' : tr('~{left}d left', { left: x.st.left })}
                  </Pill>
                </Pressable>
              ))}
              {unset.length ? (
                <Pill>{tr('{length} without an open date: tap them to add one', { length: unset.length })}</Pill>
              ) : null}
            </View>
          ) : null}
          <View style={styles.bag}>
            <View style={styles.flap} accessibilityElementsHidden>
              <View style={styles.zip} />
              <View style={styles.pull} />
            </View>
            <View style={styles.grid}>
              {bag.map((x) => {
                const packed = !!s.shelf[x.p.id]?.packed;
                return (
                  <Pressable
                    key={x.p.id}
                    onPress={() => (pack ? togglePacked(x.p.id) : open(x.p.id))}
                    accessibilityRole={pack ? 'checkbox' : 'button'}
                    accessibilityState={pack ? { checked: packed } : undefined}
                    accessibilityLabel={`${x.p.name}: ${STATUS_LABEL[x.st.status]}${x.st.frac != null ? tr(', about {Math}% left', { Math: Math.round(x.st.frac * 100) }) : ''}`}
                    style={({ pressed }) => [
                      styles.item,
                      pressed && { backgroundColor: colors.fill },
                      pack && !packed && { opacity: 0.45 },
                    ]}>
                    <ProductPic p={x.p} st={x.st} width={50} />
                    {x.st.frac != null ? (
                      <Battery frac={x.st.frac} big showPct={false} />
                    ) : (
                      <View style={{ height: 22 }} />
                    )}
                    {pack && packed ? (
                      <View style={styles.tick}>
                        <Icon name="checkmark" size={11} color={colors.sageInk} />
                      </View>
                    ) : null}
                    {!pack && (x.st.status === 'low' || x.st.status === 'empty') ? (
                      <View style={styles.warnDot} />
                    ) : null}
                    <Text style={styles.itemName} numberOfLines={2}>
                      {shortName(x.p.name)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.key}>
              <Text style={styles.keyText}>{tr('Colour = routine it’s used in:')}</Text>
              {[...SLOTS.map((z) => [z.name, z.color] as const), ['Extra', colors.extra] as const].map(([n, c]) => (
                <View key={n} style={styles.keyItem}>
                  <View style={[styles.dot, { backgroundColor: c }]} />
                  <Text style={styles.keyText}>{n}</Text>
                </View>
              ))}
            </View>
            {pack ? (
              <View style={styles.packFoot}>
                <Text style={styles.keyText}>{tr('{packedN}/{length} packed', { packedN, length: items.length })}</Text>
                <Pressable
                  hitSlop={10}
                  accessibilityRole="button"
                  onPress={() =>
                    items.forEach((x) => s.shelf[x.p.id]?.packed && s.saveShelf(x.p.id, { packed: false }))
                  }>
                  <Text style={[styles.keyText, { textDecorationLine: 'underline' }]}>{tr('Clear')}</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </Animated.View>
      )}
    </Screen>
  );
}

const LOW_TINT = ['#F2A08F', '#E88F7F'] as const;

const styles = StyleSheet.create({
  count: { ...font.semibold, fontSize: 15, color: colors.muted, marginTop: -6, marginHorizontal: 4 },
  chips: { gap: 8, paddingHorizontal: 2 },
  chip: { height: 36, paddingHorizontal: 16, borderRadius: 18, backgroundColor: colors.card, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.ink },
  chipText: { ...font.semibold, fontSize: 14, color: colors.muted },
  chipTextOn: { color: colors.onInk },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 24,
    borderCurve: 'continuous',
    backgroundColor: colors.card,
    boxShadow: '0 14px 32px -24px rgba(22,20,26,0.35)',
  },
  bannerPic: { width: 56, height: 72, alignItems: 'center', justifyContent: 'center' },
  bannerEyebrow: { ...font.bold, fontSize: 12, letterSpacing: 0.5, color: colors.roseInk },
  bannerBtn: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 19,
    backgroundColor: colors.ink,
    justifyContent: 'center',
  },
  bannerBtnText: { ...font.semibold, fontSize: 14, color: colors.onInk },
  short: { ...font.semibold, fontSize: 12, color: colors.muted, fontVariant: ['tabular-nums'] },
  screen: { flex: 1, backgroundColor: colors.bg },
  pressed: { transform: [{ scale: 0.94 }], opacity: 0.85 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: colors.card,
  },
  searchInput: { flex: 1, ...font.regular, fontSize: 16, color: colors.text, minHeight: 48 },
  addRow: { marginTop: 2 },
  addIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.sage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 14, minHeight: 60 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    padding: 12,
    gap: 4,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: colors.card,
    boxShadow: '0 14px 32px -26px rgba(22,20,26,0.35)',
  },
  tilePic: {
    height: 120,
    borderRadius: 16,
    borderCurve: 'continuous',
    backgroundColor: colors.card2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  tileFoot: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, minHeight: 20 },
  name: { ...font.semibold, fontSize: 14.5, color: colors.text },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  small: { ...font.regular, fontSize: 12.5, color: colors.muted, flexShrink: 1 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  bag: {
    paddingTop: 52,
    paddingHorizontal: 12,
    paddingBottom: 14,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    backgroundColor: colors.card2,
    borderWidth: 1,
    borderColor: colors.line2,
  },
  flap: {
    position: 'absolute',
    left: -1,
    right: -1,
    top: -1,
    height: 40,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    backgroundColor: colors.bg2,
    borderWidth: 1,
    borderColor: colors.line2,
  },
  zip: {
    position: 'absolute',
    left: 24,
    right: 24,
    bottom: 10,
    height: 0,
    borderTopWidth: 3,
    borderStyle: 'dotted',
    borderColor: colors.line2,
  },
  pull: {
    position: 'absolute',
    right: 46,
    bottom: 0,
    width: 10,
    height: 20,
    borderRadius: 5,
    backgroundColor: colors.extra,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  item: { width: '33.33%', alignItems: 'center', gap: 6, paddingTop: 10, paddingBottom: 8, borderRadius: 18 },
  itemName: { ...font.medium, fontSize: 12, color: colors.muted, textAlign: 'center', paddingHorizontal: 4 },
  tick: {
    position: 'absolute',
    top: 6,
    right: 14,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.sage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  warnDot: {
    position: 'absolute',
    top: 8,
    right: 18,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.gold,
  },
  key: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14, paddingHorizontal: 4 },
  keyItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  keyText: { ...font.regular, fontSize: 12, color: colors.dim },
  packFoot: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, paddingHorizontal: 4 },
});
