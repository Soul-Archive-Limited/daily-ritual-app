import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { useStore } from '@/data/store';
import { tr } from '@/i18n';
import { findPhotoFor } from '@/products/search';
import { deletePhoto, saveProductPhotoFromUrl } from '@/shelf/photos';
import { colors, font } from '@/theme/tokens';

/**
 * On a product's page: looks for a photo of this exact product (brand and every word must match, a large
 * front photo from Open Beauty Facts) and shows it first, so nothing is used without a yes. "Use it"
 * cuts it out onto the clean studio tile; "Not this one" never offers that photo again.
 */
export function PhotoSuggest({ id, name, current }: { id: string; name: string; current?: string | null }) {
  const s = useStore()!;
  const skip = s.shelf[id]?.photoSkip;
  const [found, setFound] = useState<{ url: string; shop?: string; link?: string; where?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const ac = new AbortController();
    void findPhotoFor(name, ac.signal).then((r) => {
      if (!ac.signal.aborted && r && r.url !== skip) setFound({ url: r.url, shop: r.match.shop, link: r.match.link, where: r.match.linkCountries });
    });
    return () => ac.abort();
  }, [name, skip]);

  if (!found || gone) return null;
  const preview = found.url.replace(/\.full\.jpg$/, '.400.jpg');

  const use = async () => {
    setBusy(true);
    Haptics.selectionAsync();
    const out = await saveProductPhotoFromUrl(id, found.url);
    setBusy(false);
    if (!out) return s.showToast(tr('Couldn’t get that photo. Try again later.'));
    if (current) deletePhoto(current);
    s.saveShelf(id, { photo: out.name, photoCut: out.cut, photoSkip: found.url, ...(found.link ? { shop: found.shop, buy: found.link, buyCountries: found.where } : {}) });
    s.showToast(out.cut ? tr('Photo added, background removed') : tr('Photo added'));
    setGone(true);
  };
  const no = () => {
    Haptics.selectionAsync();
    s.saveShelf(id, { photoSkip: found.url });
    setGone(true);
  };

  return (
    <Animated.View entering={FadeIn.duration(220)} style={styles.card}>
      <Image source={{ uri: preview }} style={styles.thumb} contentFit="cover" />
      <View style={{ flex: 1, gap: 8 }}>
        <Text style={styles.title}>{current ? tr('Found another photo of this product') : tr('Found a photo of this product')}</Text>
        <Text style={styles.sub}>
          {found.link && found.shop
            ? tr('Studio photo from {shop}. The background is cut away on your phone.', { shop: found.shop })
            : tr('From Open Beauty Facts. The background is cut away on your phone.')}
        </Text>
        <View style={styles.row}>
          <Pressable onPress={use} disabled={busy} accessibilityRole="button" style={({ pressed }) => [styles.btn, styles.primary, pressed && { opacity: 0.8 }]}>
            {busy ? <ActivityIndicator size="small" color={colors.onInk} /> : null}
            <Text style={[styles.btnText, { color: colors.onInk }]}>{current ? tr('Replace mine') : tr('Use it')}</Text>
          </Pressable>
          <Pressable onPress={no} accessibilityRole="button" style={({ pressed }) => [styles.btn, pressed && { opacity: 0.7 }]}>
            <Text style={styles.btnText}>{tr('Not this one')}</Text>
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: 12, padding: 12, borderRadius: 22, borderCurve: 'continuous', backgroundColor: colors.card },
  thumb: { width: 84, height: 112, borderRadius: 14, backgroundColor: colors.fill },
  title: { ...font.semibold, fontSize: 15, color: colors.text },
  sub: { ...font.regular, fontSize: 12.5, color: colors.dim, lineHeight: 16 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, minHeight: 38, borderRadius: 999, backgroundColor: colors.fill },
  primary: { backgroundColor: colors.ink },
  btnText: { ...font.semibold, fontSize: 14, color: colors.text },
});
