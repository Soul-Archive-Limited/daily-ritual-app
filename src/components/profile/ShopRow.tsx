import * as Haptics from 'expo-haptics';
import { ActionSheetIOS, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/bits';
import { useStore } from '@/data/store';
import { tr } from '@/i18n';
import { homeCountry, useShops } from '@/products/shops';
import { colors, font } from '@/theme/tokens';

/**
 * "Where you buy": the shop that Buy and Find open. Automatic picks the best shop for the phone's region
 * (Amazon's local store, regional shops); travellers can pin their home shop instead.
 */
export function ShopRow() {
  const s = useStore();
  const shops = useShops();
  if (!s || !shops.length) return null;
  const country = homeCountry();
  const chosen = shops.find((x) => x.id === s.config.shop);
  const local = shops.filter((x) => x.countries.includes(country));
  const others = shops.filter((x) => !x.countries.includes(country));
  const list = [...local, ...others];

  const open = () => {
    Haptics.selectionAsync();
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: tr('Where you buy'),
        message: tr('Buy and Find open this shop. Links never carry anything about you.'),
        options: [tr('Cancel'), tr('Automatic (best for where your phone is set)'), ...list.map((x) => x.name)],
        cancelButtonIndex: 0,
      },
      (i) => {
        if (i === 1) s.updateConfig({ shop: undefined });
        else if (i >= 2) s.updateConfig({ shop: list[i - 2].id });
      },
    );
  };

  return (
    <Pressable onPress={open} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{tr('Where you buy')}</Text>
        <Text style={styles.sub}>{chosen ? chosen.name : local[0] ? tr('Automatic: {shop}', { shop: local[0].name }) : tr('Automatic')}</Text>
      </View>
      <Icon name="chevron.right" size={14} color={colors.dim} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, minHeight: 44 },
  title: { ...font.semibold, fontSize: 17, color: colors.text },
  sub: { ...font.regular, fontSize: 13.5, lineHeight: 18, color: colors.muted, marginTop: 2 },
});
