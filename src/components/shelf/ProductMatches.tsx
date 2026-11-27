import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/bits';
import { T } from '@/components/ui';
import { useShelf, type ShelfItem } from '@/data/useShelf';
import { matchProducts, searchable } from '@/logic/shelf';
import { colors, font, minTouch, radius, SLOTS } from '@/theme/tokens';

import { ProductPic } from './bits';
import { tr } from '@/i18n';

/** "Morning & Night · Face wash": each routine and step name once. */
const usedIn = (x: ShelfItem) => {
  const uniq = (a: string[]) => [...new Set(a)];
  const slots = uniq(x.p.steps.map((z) => SLOTS.find((y) => y.id === z.slot)?.name ?? '')).filter(Boolean);
  const names = uniq(x.p.steps.map((z) => z.name));
  return names.length ? `${slots.join(' & ')} · ${names.join(' · ')}` : tr('In your bag');
};

/**
 * Products already on the shelf that match what's being typed, each with its own photo (or its drawn
 * bottle), so the same bottle isn't added twice under a slightly different name.
 */
export function ProductMatches({
  query,
  title,
  action,
  onPick,
  hideExact,
}: {
  query: string;
  title: string;
  /** Words on the right of each row, e.g. "Use this" or "Open" */
  action: string;
  onPick: (x: ShelfItem) => void;
  /** Leave out a product whose name is exactly what's typed (it's already chosen) */
  hideExact?: boolean;
}) {
  const items = useShelf();
  const list = matchProducts(items, query).filter(
    (x) => !hideExact || searchable(x.p.name) !== searchable(query.trim()),
  );
  if (!list.length) return null;
  return (
    <View style={styles.box}>
      <T variant="label">{tr(title)}</T>
      {list.map((x) => (
        <Pressable
          key={x.p.id}
          onPress={() => onPick(x)}
          accessibilityRole="button"
          accessibilityLabel={`${x.p.name}. ${action}`}
          style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.fill }]}>
          <View style={styles.pic}>
            <ProductPic p={x.p} st={x.st} width={30} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.name} numberOfLines={2}>
              {tr(x.p.name)}
            </Text>
            <Text style={styles.sub} numberOfLines={1}>
              {usedIn(x)}
            </Text>
          </View>
          <Text style={styles.action}>{action}</Text>
          <Icon name="chevron.right" size={12} color={colors.dim} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 4, padding: 8, borderRadius: radius.small, backgroundColor: colors.card },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: minTouch + 12,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 14,
  },
  pic: { width: 34, alignItems: 'center' },
  name: { ...font.semibold, fontSize: 15, color: colors.text },
  sub: { ...font.regular, fontSize: 12.5, color: colors.muted, marginTop: 1 },
  action: { ...font.semibold, fontSize: 13, color: colors.sage },
});
