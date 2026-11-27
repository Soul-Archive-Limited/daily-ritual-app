import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { Icon, IconTile } from '@/components/bits';
import { ProductPic } from '@/components/shelf/bits';
import { Button, Card, T } from '@/components/ui';
import { useStore } from '@/data/store';
import type { ShelfItem } from '@/data/useShelf';
import { buyLink, shoppingText } from '@/logic/shopping';
import { homeCountry, useShops } from '@/products/shops';
import { colors, font, minTouch } from '@/theme/tokens';
import { tr } from '@/i18n';

/**
 * What to buy soon, most urgent first: tap Find to see it in shops near you, or share the whole list.
 * Opening a new bottle on the product page takes it off the list.
 */
export function ShoppingList({ items }: { items: ShelfItem[] }) {
  const s = useStore();
  const shops = useShops();
  if (!items.length) return null;
  const share = () => {
    Haptics.selectionAsync();
    void Share.share({
      message: shoppingText(items.map((x) => ({ name: x.p.name, left: x.st.left, finished: x.st.status === 'empty' }))),
    });
  };
  return (
    <Card style={{ gap: 4 }}>
      <View style={styles.head}>
        <IconTile name="cart" color={colors.gold} />
        <View style={{ flex: 1 }}>
          <T variant="h2">{tr('Shopping list')}</T>
          <T variant="sub">
            {tr('{length} running low. Opened a new one? Tap it and choose “Opened a new one”.', {
              length: items.length,
            })}
          </T>
        </View>
      </View>
      {items.map((x) => (
        <View key={x.p.id} style={styles.row}>
          <Pressable
            onPress={() => router.push({ pathname: '/product/[id]', params: { id: x.p.id } })}
            accessibilityRole="button"
            style={styles.main}>
            <ProductPic p={x.p} st={x.st} width={28} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.name} numberOfLines={2}>
                {tr(x.p.name)}
              </Text>
              <Text style={[styles.small, x.st.status === 'empty' && { color: colors.empty }]}>
                {x.st.status === 'empty' ? tr('Probably finished') : tr('About {left} days left', { left: x.st.left })}
              </Text>
            </View>
          </Pressable>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync();
              void WebBrowser.openBrowserAsync(buyLink(x.p.name, x.st.r, { shops, country: homeCountry(), prefer: s?.config.shop }));
            }}
            accessibilityRole="link"
            accessibilityLabel={tr('Find {name} in shops', { name: x.p.name })}
            hitSlop={6}
            style={styles.find}>
            <Icon name="magnifyingglass" size={13} color={colors.sageInk} />
            <Text style={styles.findText}>{tr('Find')}</Text>
          </Pressable>
        </View>
      ))}
      <Button
        label={tr('Share list')}
        kind="line"
        small
        icon="square.and.arrow.up"
        style={{ alignSelf: 'flex-start', marginTop: 8 }}
        onPress={share}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: minTouch + 8 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  name: { ...font.semibold, fontSize: 15, color: colors.text },
  small: { ...font.regular, fontSize: 12.5, color: colors.muted, marginTop: 1 },
  find: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    minHeight: 34,
    borderRadius: 999,
    backgroundColor: colors.sage,
  },
  findText: { ...font.semibold, fontSize: 13, color: colors.sageInk },
});
