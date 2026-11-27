import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useRef, useState, type ComponentRef } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';

import { IconTile } from '@/components/bits';
import { Button, Card, Seg, T } from '@/components/ui';
import { parseKey } from '@/logic/dates';
import { beforeAfter, type Checkin } from '@/skin/model';
import { checkinPhotoUri } from '@/skin/photos';
import { colors, font } from '@/theme/tokens';
import { locale, tr } from '@/i18n';

const fmt = (k: string) => parseKey(k).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Your face then and now, side by side: this month, or since day one. "Share" makes one image of the
 * card (only when tapped; photos otherwise never leave the phone).
 */
export function BeforeAfter({ checkins }: { checkins: Checkin[] }) {
  const [mode, setMode] = useState<'month' | 'all'>('month');
  const shot = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState(false);
  const month = beforeAfter(checkins, 'month');
  const all = beforeAfter(checkins, 'all');
  // Offer the choice only when the two views differ.
  const both = !!month && !!all && month.before.id !== all.before.id;
  const pair = (mode === 'month' ? month : all) ?? month ?? all;
  if (!pair) return null;
  const a = checkinPhotoUri(pair.before.photos.front);
  const b = checkinPhotoUri(pair.after.photos.front);
  if (!a || !b) return null;
  const o1 = pair.before.scores.overall;
  const o2 = pair.after.scores.overall;
  const change = o1 != null && o2 != null ? o2 - o1 : null;
  const weeks = Math.round(pair.days / 7);

  const share = async () => {
    if (!shot.current || busy) return;
    setBusy(true);
    try {
      Haptics.selectionAsync();
      // Loaded only when sharing, so a build without the native part simply can't share.
      const { captureRef } = await import('react-native-view-shot');
      const uri = await captureRef(shot, { format: 'jpg', quality: 0.92, result: 'tmpfile' });
      await Share.share({ url: uri });
    } catch {
      // Share sheet closed, or this build can't make the image yet: nothing to do.
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={{ gap: 12 }}>
      <View style={styles.head}>
        <IconTile name="square.split.2x1" color={colors.skin} />
        <View style={{ flex: 1 }}>
          <T variant="h2">{tr('Before and after')}</T>
          <T variant="sub">{tr('Same light and angle each time makes this honest.')}</T>
        </View>
      </View>
      {both ? (
        <Seg
          options={[
            ['month', tr('This month')],
            ['all', tr('Since day one')],
          ]}
          value={mode}
          onChange={setMode}
          label={tr('Compare')}
        />
      ) : null}
      {/* What gets shared: just this panel. */}
      <View ref={shot} collapsable={false} style={styles.panel}>
        <View style={styles.pics}>
          {[
            [a, 'Before', pair.before.date],
            [b, 'Now', pair.after.date],
          ].map(([uri, label, date]) => (
            <View key={label} style={styles.pic}>
              <Image
                source={{ uri }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                accessibilityLabel={`${label}, ${fmt(date)}`}
              />
              <View style={styles.tag}>
                <Text style={styles.tagText}>{tr(label)}</Text>
                <Text style={styles.tagDate}>{fmt(date)}</Text>
              </View>
            </View>
          ))}
        </View>
        <View style={styles.foot}>
          <Text style={styles.footText}>
            {weeks >= 2 ? `${weeks} weeks` : `${pair.days} days`}
            {change != null ? tr(' · overall {v}', { v: change > 0 ? `+${change}` : change === 0 ? '±0' : change }) : ''}
          </Text>
          <Text style={styles.brand}>{tr('Daily Ritual')}</Text>
        </View>
      </View>
      <Button
        label={busy ? tr('Making the image…') : tr('Share')}
        icon="square.and.arrow.up"
        kind="line"
        small
        disabled={busy}
        style={{ alignSelf: 'flex-start' }}
        onPress={share}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  panel: { borderRadius: 20, overflow: 'hidden', backgroundColor: '#121214' },
  pics: { flexDirection: 'row', gap: 2 },
  pic: { flex: 1, aspectRatio: 3 / 4, backgroundColor: '#1A1A20' },
  tag: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  tagText: { ...font.semibold, fontSize: 13, color: '#FFFFFF' },
  tagDate: { ...font.regular, fontSize: 11, color: 'rgba(255,255,255,0.8)' },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  footText: { ...font.semibold, fontSize: 14, color: '#FFFFFF' },
  brand: { ...font.serif, fontSize: 18, color: '#FFFFFF' },
});
