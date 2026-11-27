import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/bits';
import { Button } from '@/components/ui';
import { tr } from '@/i18n';
import { lookupBarcode } from '@/products/lookup';
import { colors, font, onPhoto } from '@/theme/tokens';

/**
 * Point the camera at a product's barcode: it's looked up in Open Beauty Facts (only the number is
 * sent) and opens "Add a product" filled in, with its photo and ingredients. Unknown codes go to
 * typing the name instead.
 */
export default function ScanBarcode() {
  const insets = useSafeAreaInsets();
  const [perm, requestPerm] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState<string | null>(null);
  const seen = useRef<string | null>(null);

  const found = async (code: string) => {
    if (busy || seen.current === code) return;
    seen.current = code;
    setBusy(true);
    setMissing(null);
    Haptics.selectionAsync();
    const p = await lookupBarcode(code);
    setBusy(false);
    if (p) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace({ pathname: '/product/new', params: { code: p.code, name: p.name } });
    } else {
      setMissing(code);
      // Let the same code be tried again after a moment (a blurry first read happens).
      setTimeout(() => (seen.current = null), 2500);
    }
  };

  if (!perm) return <View style={styles.screen} />;
  if (!perm.granted)
    return (
      <View style={[styles.screen, styles.center, { padding: 24 }]}>
        <Icon name="barcode.viewfinder" size={44} color={onPhoto.text} />
        <Text style={styles.title}>{tr('Scan a barcode')}</Text>
        <Text style={styles.sub}>{tr('The camera reads the barcode on the bottle. Nothing is recorded.')}</Text>
        <Button
          label={perm.canAskAgain ? tr('Allow camera') : tr('Open Settings')}
          onPress={() => (perm.canAskAgain ? requestPerm() : Linking.openSettings())}
        />
        <Pressable onPress={() => router.back()} style={{ padding: 12 }}>
          <Text style={styles.link}>{tr('Cancel')}</Text>
        </Pressable>
      </View>
    );

  return (
    <View style={styles.screen}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
        onBarcodeScanned={(r) => void found(r.data)}
      />
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={tr('Close')} style={styles.close}>
          <Icon name="xmark" size={16} color={onPhoto.text} />
        </Pressable>
      </View>
      <View style={styles.center} pointerEvents="none">
        <View style={styles.frame}>
          <View style={[styles.corner, { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3 }]} />
          <View style={[styles.corner, { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3 }]} />
          <View style={[styles.corner, { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3 }]} />
          <View style={[styles.corner, { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3 }]} />
        </View>
      </View>
      <View style={[styles.panel, { paddingBottom: insets.bottom + 18 }]}>
        {busy ? (
          <View style={styles.row}>
            <ActivityIndicator color={onPhoto.text} />
            <Text style={styles.sub}>{tr('Looking it up…')}</Text>
          </View>
        ) : missing ? (
          <>
            <Text style={styles.title}>{tr('Not in the database yet')}</Text>
            <Text style={styles.sub}>{tr('Try another side of the box, or type the name instead.')}</Text>
            <Button label={tr('Type the name')} onPress={() => router.replace('/product/new')} />
          </>
        ) : (
          <>
            <Text style={styles.title}>{tr('Point at the barcode')}</Text>
            <Text style={styles.sub}>{tr('Only the number is looked up, in Open Beauty Facts.')}</Text>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 14 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'flex-end' },
  close: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: onPhoto.chip },
  frame: { width: 270, height: 150 },
  corner: { position: 'absolute', width: 34, height: 34, borderColor: '#FFFFFF', borderRadius: 6 },
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 22,
    paddingTop: 20,
    gap: 8,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { ...font.semibold, fontSize: 19, color: onPhoto.text },
  sub: { ...font.regular, fontSize: 14.5, color: 'rgba(255,255,255,0.82)', lineHeight: 20, marginBottom: 4 },
  link: { ...font.semibold, fontSize: 15, color: colors.sage },
});
