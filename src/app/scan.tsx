import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { SFSymbol } from 'expo-symbols';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AskLuneRow } from '@/components/AskLuneRow';
import { Icon } from '@/components/bits';
import { useStore } from '@/data/store';
import { tr } from '@/i18n';
import { parseKey } from '@/logic/dates';
import { checkinDue } from '@/skin/model';
import { checkinPhotoUri } from '@/skin/photos';
import { AURA, colors, font, onPhoto } from '@/theme/tokens';
import { locale } from '@/i18n';

const enter = (i: number) => FadeInDown.duration(300).delay(40 + i * 45);

/**
 * What the raised scan button opens: a short sheet with the camera things as photo tiles instead of a
 * plain system list. The skin check-in leads (with "due" when it is); skin history and adding a
 * product sit side by side under it, and Ask Lune (the on-device coach) closes the sheet.
 */
export default function Scan() {
  const s = useStore();
  const insets = useSafeAreaInsets();
  const due = s ? checkinDue(s.checkins, s.config.checkinEvery) : null;
  const last = due?.last;
  const lastPhoto = checkinPhotoUri(last?.photos.front);
  const go = (fn: () => void) => () => {
    Haptics.selectionAsync();
    router.back();
    // After the sheet starts closing, so the next screen doesn't stack on top of it.
    setTimeout(fn, 250);
  };

  return (
    <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
      <Animated.View entering={enter(0)} style={styles.head}>
        <View style={styles.mark}>
          <LinearGradient colors={AURA} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <View style={styles.markHole}>
            <Icon name="viewfinder" size={15} color={colors.text} />
          </View>
        </View>
        <Text style={styles.title}>{tr('Scan')}</Text>
      </Animated.View>

      <Animated.View entering={enter(1)}>
        <Pressable
          onPress={go(() => router.push('/checkin'))}
          accessibilityRole="button"
          accessibilityLabel={tr('Skin check-in')}
          style={({ pressed }) => [styles.hero, pressed && styles.pressed]}>
          <Image
            source={lastPhoto ? { uri: lastPhoto } : require('../../assets/images/steps/cream-2.jpg')}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
          <LinearGradient
            colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.62)']}
            start={{ x: 0, y: 0.25 }}
            end={{ x: 0, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          {due?.due ? (
            <View style={styles.due}>
              <Text style={styles.dueText}>{tr('Due')}</Text>
            </View>
          ) : null}
          <View style={styles.heroText}>
            <Text style={styles.heroTitle}>{tr('Skin check-in')}</Text>
            <Text style={styles.heroSub}>
              {last
                ? tr('Last one {date}. Three photos and quick scores, about a minute.', {
                    date: parseKey(last.date).toLocaleDateString(locale(), { day: 'numeric', month: 'short' }),
                  })
                : tr('Three photos and quick scores, about a minute.')}
            </Text>
          </View>
          <View style={styles.go}>
            <Icon name="camera.fill" size={17} color={colors.onInk} />
          </View>
        </Pressable>
      </Animated.View>

      <View style={styles.pair}>
        <Animated.View entering={enter(2)} style={{ flex: 1 }}>
          <Tile
            icon="photo.on.rectangle"
            title={tr('Skin history')}
            sub={tr('Scores, before and after, timelapse')}
            image={require('../../assets/images/steps/serum-1.jpg')}
            onPress={go(() => router.navigate('/skin'))}
          />
        </Animated.View>
        <Animated.View entering={enter(3)} style={{ flex: 1 }}>
          <Tile
            icon="plus.viewfinder"
            title={tr('Add a product')}
            sub={tr('Scan the barcode or search by name')}
            image={require('../../assets/images/steps/toner-1.jpg')}
            onPress={go(() => router.push('/product/new'))}
          />
        </Animated.View>
      </View>

      <Animated.View entering={enter(4)}>
        <AskLuneRow onPress={go(() => router.push('/ask'))} />
      </Animated.View>
    </View>
  );
}

function Tile({ icon, title, sub, image, onPress }: { icon: SFSymbol; title: string; sub: string; image: number; onPress: () => void }): ReactNode {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title} style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
      <View style={styles.tilePhoto}>
        <Image source={image} style={StyleSheet.absoluteFill} contentFit="cover" />
        <View style={styles.tileIcon}>
          <Icon name={icon} size={15} color={colors.text} />
        </View>
      </View>
      <Text style={styles.tileTitle} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.tileSub} numberOfLines={2}>
        {sub}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: { paddingHorizontal: 16, paddingTop: 18, gap: 12, backgroundColor: colors.bg },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4, marginBottom: 2 },
  mark: { width: 30, height: 30, borderRadius: 15, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  markHole: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  title: { ...font.semibold, fontSize: 20, color: colors.text },
  pressed: { transform: [{ scale: 0.98 }], opacity: 0.92 },
  hero: { height: 196, borderRadius: 26, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.card, justifyContent: 'flex-end' },
  heroText: { padding: 18, paddingRight: 72, gap: 4 },
  heroTitle: { ...font.semibold, fontSize: 22, color: onPhoto.text },
  heroSub: { ...font.medium, fontSize: 13.5, color: 'rgba(255,255,255,0.85)', lineHeight: 18 },
  go: {
    position: 'absolute',
    right: 16,
    bottom: 18,
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.ink,
  },
  due: { position: 'absolute', top: 14, left: 14, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: colors.sage },
  dueText: { ...font.bold, fontSize: 12, color: colors.sageInk },
  pair: { flexDirection: 'row', gap: 12 },
  tile: { padding: 8, paddingBottom: 12, borderRadius: 24, borderCurve: 'continuous', backgroundColor: colors.card, gap: 4 },
  tilePhoto: { height: 96, borderRadius: 18, overflow: 'hidden', marginBottom: 6, backgroundColor: colors.fill },
  tileIcon: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  tileTitle: { ...font.semibold, fontSize: 15.5, color: colors.text, paddingHorizontal: 4 },
  tileSub: { ...font.regular, fontSize: 12.5, color: colors.dim, paddingHorizontal: 4, lineHeight: 16 },
});
