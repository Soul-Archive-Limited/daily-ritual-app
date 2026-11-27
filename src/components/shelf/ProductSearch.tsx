import { Image } from 'expo-image';
import { getLocales } from 'expo-localization';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/bits';
import { T } from '@/components/ui';
import { useShelf } from '@/data/useShelf';
import { searchForgiving, searchProducts, type FoundProduct } from '@/products/search';
import { useCutout } from '@/shelf/cutouts';

import { Packshot } from './Packshot';
import { colors, font, minTouch, radius } from '@/theme/tokens';
import { tr } from '@/i18n';

/**
 * Products from Open Beauty Facts matching what's typed, with their photo, brand and size, so the
 * right bottle can be picked by sight. Searches a moment after typing stops.
 */
export function ProductSearch({ query, onPick }: { query: string; onPick: (p: FoundProduct) => void }) {
  const [list, setList] = useState<FoundProduct[]>([]);
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'offline'>('idle');
  // What actually found the results, when it isn't exactly what was typed.
  const [found, setFound] = useState<{ used: string; related: boolean } | null>(null);
  const q = query.trim();
  // The person's own products help fix typos too ("bioderna" → their Bioderma).
  const shelf = useShelf();
  const known = shelf.map((x) => x.p.name).join('|');
  const country = getLocales()[0]?.regionCode ?? '';

  useEffect(() => {
    if (q.length < 3) return;
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setState('busy');
      try {
        const r = await searchForgiving(q, known ? known.split('|') : [], ctl.signal, (t, sig) =>
          searchProducts(t, sig, country),
        );
        setList(r.list);
        setFound(r.used.toLowerCase() !== q.toLowerCase() ? { used: r.used, related: r.related } : null);
        setState('done');
      } catch {
        if (!ctl.signal.aborted) setState('offline');
      }
    }, 450);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [q, known, country]);

  if (q.length < 3 || state === 'idle') return null;
  return (
    <View style={styles.box}>
      <View style={styles.head}>
        <T variant="label">{tr('Find it')}</T>
        {state === 'busy' ? <ActivityIndicator size="small" color={colors.muted} /> : null}
      </View>
      {found && list.length ? (
        <T variant="sub">
          {found.related
            ? tr('No exact match. Related products for “{used}”:', { used: found.used })
            : tr('Showing results for “{used}”', { used: found.used })}
        </T>
      ) : null}
      {state === 'offline' ? (
        <T variant="sub">{tr('Couldn’t search right now. You can still add it by name.')}</T>
      ) : state === 'done' && !list.length ? (
        <T variant="sub">{tr('No match found. Check the spelling, or add it by name.')}</T>
      ) : null}
      <View style={styles.grid}>
        {list.map((p) => {
          const brand = p.brand.trim();
          const rest =
            brand && p.name.toLowerCase().startsWith(brand.toLowerCase()) ? p.name.slice(brand.length).trim() : p.name;
          return (
            <Pressable
              key={p.code}
              onPress={() => onPick(p)}
              accessibilityRole="button"
              accessibilityLabel={`${p.name}${p.quantity ? `, ${p.quantity}` : ''}. ${tr('Use this')}`}
              style={({ pressed }) => [styles.card, pressed && { opacity: 0.7, transform: [{ scale: 0.98 }] }]}>
              <View style={styles.pic}>
                {p.image ? (
                  <SearchPic code={p.code} image={p.image} large={p.imageLarge} />
                ) : (
                  <Packshot name={p.name} brand={brand} size={92} />
                )}
                <View style={styles.add}>
                  <Icon name="plus" size={13} color="#FFFFFF" />
                </View>
              </View>
              {brand ? (
                <Text style={styles.brand} numberOfLines={1}>
                  {brand.toUpperCase()}
                </Text>
              ) : null}
              <Text style={styles.name} numberOfLines={2}>
                {tr(rest || p.name)}
              </Text>
              {p.quantity ? (
                <Text style={styles.sub} numberOfLines={1}>
                  {p.quantity}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      {list.length ? <Text style={styles.credit}>{tr('Products and photos from Open Beauty Facts')}</Text> : null}
    </View>
  );
}

/**
 * The product's photo filling its tile, swapped for a cut-out on white (no hands or background) once the
 * phone has made a clean one. Ragged cut-outs are refused on the phone, so the photo stays.
 */
function SearchPic({ code, image, large }: { code: string; image: string; large?: string | null }) {
  const cut = useCutout(`obf-${code}`, large ?? image);
  return cut ? (
    <Image
      source={{ uri: cut }}
      style={styles.img}
      contentFit="contain"
      transition={180}
      accessibilityIgnoresInvertColors
    />
  ) : (
    <Image
      source={{ uri: large ?? image }}
      placeholder={{ uri: image }}
      style={styles.photo}
      contentFit="cover"
      accessibilityIgnoresInvertColors
    />
  );
}

const styles = StyleSheet.create({
  box: { gap: 8, padding: 10, borderRadius: radius.small, backgroundColor: colors.card },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: 6,
    paddingLeft: 2,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 },
  card: { width: '48%', minHeight: minTouch },
  pic: {
    aspectRatio: 1,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderCurve: 'continuous',
    marginBottom: 8,
  },
  img: { width: '84%', height: '84%' },
  photo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  add: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(20,20,30,0.78)',
  },
  brand: { ...font.semibold, fontSize: 10.5, letterSpacing: 0.6, color: colors.dim, marginBottom: 2 },
  name: { ...font.semibold, fontSize: 14, lineHeight: 18, color: colors.text },
  sub: { ...font.regular, fontSize: 12, color: colors.muted, marginTop: 2 },
  credit: { ...font.regular, fontSize: 11, color: colors.dim, paddingHorizontal: 2, paddingTop: 2 },
});
