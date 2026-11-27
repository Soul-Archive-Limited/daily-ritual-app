import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/bits';
import { useStore } from '@/data/store';
import { tr } from '@/i18n';
import { pickBuy } from '@/logic/shopping';
import type { ShelfRecord } from '@/logic/shelf';
import { homeCountry, useShops } from '@/products/shops';
import { colors, font, minTouch } from '@/theme/tokens';

/**
 * "Buy again at Amazon (in)": the shop the person picked in Profile, the shop this product came from, or the
 * best shop for their country; a plain shopping search when there's none. Opens in the in-app browser.
 * Says plainly when the app may earn a commission.
 */
export function BuyAgain({ name, r }: { name: string; r?: ShelfRecord }) {
  const s = useStore();
  const shops = useShops();
  const pick = pickBuy(name, r, { shops, country: homeCountry(), prefer: s?.config.shop });
  const link = pick.url;
  const shop = pick.shop;
  return (
    <View style={{ gap: 6 }}>
      <Pressable
        onPress={() => {
          Haptics.selectionAsync();
          void WebBrowser.openBrowserAsync(link);
        }}
        accessibilityRole="link"
        style={({ pressed }) => [styles.btn, pressed && { opacity: 0.85 }]}>
        <Icon name="bag" size={16} color={colors.text} />
        <Text style={styles.text} numberOfLines={1}>
          {shop ? tr('Buy again at {shop}', { shop }) : tr('Find it in shops')}
        </Text>
        <Icon name="arrow.up.right" size={12} color={colors.dim} />
      </Pressable>
      {pick.affiliate ? <Text style={styles.note}>{tr('Daily Ritual may earn a small commission, at no extra cost to you.')}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: minTouch + 4,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: colors.card,
  },
  text: { ...font.semibold, fontSize: 15, color: colors.text, flex: 1 },
  note: { ...font.regular, fontSize: 12, color: colors.dim, marginLeft: 4 },
});
