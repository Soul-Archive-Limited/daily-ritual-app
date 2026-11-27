import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { readSkinPhoto } from 'skin-read';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Icon } from '@/components/bits';
import { FaceScan } from '@/components/skin/FaceScan';
import { GuidedCamera } from '@/components/skin/GuidedCamera';
import { canFaceScan } from 'face-scan';
import { Button, T } from '@/components/ui';
import { useStore } from '@/data/store';
import { parseKey, todayKey } from '@/logic/dates';
import {
  ANCHORS,
  ANGLES,
  DEFAULT_SCORES,
  METRIC_HINT,
  METRICS,
  WORD,
  type Angle,
  type Checkin,
  type Irritation,
  type Metric,
} from '@/skin/model';
import { checkinPhotoUri, keepCheckinPhoto } from '@/skin/photos';
import { colors, font, minTouch, radius, onPhoto } from '@/theme/tokens';
import { locale, tr } from '@/i18n';

/** Current time; kept outside the component so it's clearly only called from handlers. */
const now = () => Date.now();

const IRRITATION: [Irritation, string][] = [
  ['none', tr('None')],
  ['mild', tr('Mild')],
  ['strong', tr('Strong')],
];

/** Skin check-in: front/left/right photos with the live guide (optional), 5 scores, irritation, notes. */
export default function CheckinScreen() {
  const s = useStore();
  const k = todayKey();
  const existing = s?.checkins.find((c) => c.date === k);
  const prev = s?.checkins.find((c) => c.date < k);

  const [scores, setScores] = useState<Partial<Record<Metric, number>>>({ ...DEFAULT_SCORES, ...existing?.scores });
  const [irritation, setIrritation] = useState<Irritation>(existing?.irritation ?? 'none');
  const [note, setNote] = useState(existing?.note ?? '');
  /** New photos this session (temporary files) */
  const [fresh, setFresh] = useState<Partial<Record<Angle, string>>>({});
  const [camera, setCamera] = useState<Angle | null>(null);
  const [scanning, setScanning] = useState(false);
  const [canScan] = useState(canFaceScan);
  const [saving, setSaving] = useState(false);
  if (!s) return null;

  const photoFor = (a: Angle) => fresh[a] ?? checkinPhotoUri(existing?.photos[a]);
  const ghostFor = (a: Angle) => checkinPhotoUri(prev?.photos[a]);

  const save = async () => {
    setSaving(true);
    try {
      const photos: Checkin['photos'] = { ...existing?.photos };
      for (const [a, uri] of Object.entries(fresh) as [Angle, string][]) photos[a] = keepCheckinPhoto(uri, k, a);
      // A new front photo gets a fresh skin read, measured on the phone; otherwise keep the old one.
      let read = existing?.read;
      if (fresh.front && photos.front) {
        const raw = await readSkinPhoto(checkinPhotoUri(photos.front)!).catch(() => null);
        read = raw?.face ? { ...raw, at: now() } : undefined;
      }
      const doc: Checkin = {
        ...(read ? { read } : {}),
        id: `ck-${k}`,
        date: k,
        photos,
        scores,
        irritation,
        note: note.trim(),
        at: now(),
        ...(existing?.analysis && !Object.keys(fresh).length ? { analysis: existing.analysis } : {}),
      };
      await s.saveCheckin(doc);
      router.back();
      if (irritation === 'strong') {
        s.setFocus({ slot: 'pm', at: now() });
        s.showToast(tr('Saved. Rest the actives tonight. If it doesn’t settle in a few days, see a dermatologist.'));
      } else if (irritation === 'mild') s.showToast(tr('Saved. Consider skipping actives tonight.'));
      else s.showToast(tr('Check-in saved'));
    } catch {
      setSaving(false);
      s.showToast(tr('Couldn’t save the check-in. Try again.'));
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.top} collapsable={false}>
        <View>
          <T variant="label">
            {parseKey(k).toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' })}
          </T>
          <T variant="title" accessibilityRole="header">
            {tr('Skin check-in')}
          </T>
        </View>
        <Button label={tr('Cancel')} kind="line" small onPress={() => router.back()} />
      </View>
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive">
        <T variant="sub">
          {tr('Same spot, same light, no filter. Daylight from a window works best. The camera shows a face guide {v}, so every check-in matches. Photos and scores are optional, and photos stay on this phone.', { v: prev ? ' and last time’s photo' : '' })}
        </T>

        {canScan ? (
          <Pressable
            onPress={() => setScanning(true)}
            accessibilityRole="button"
            accessibilityHint={tr('Look at the camera, then turn your head one way and the other. Photos are taken by themselves.')}
            style={({ pressed }) => [styles.scan, pressed && { transform: [{ scale: 0.98 }] }]}>
            <View style={styles.scanIc}>
              <Icon name="faceid" size={26} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.scanTitle}>{Object.keys(fresh).length ? tr('Scan again') : tr('Scan my face')}</Text>
              <Text style={styles.scanSub}>
                {tr('Like setting up Face ID: look ahead, then turn slowly. All three photos in one go.')}
              </Text>
            </View>
          </Pressable>
        ) : null}

        <View style={styles.tiles}>
          {ANGLES.map(([a, label]) => {
            const uri = photoFor(a);
            return (
              <Pressable
                key={a}
                onPress={() => setCamera(a)}
                accessibilityRole="button"
                accessibilityLabel={`${label} photo${uri ? tr(', taken. Retake') : ''}`}
                style={({ pressed }) => [styles.tile, pressed && { opacity: 0.8 }]}>
                {uri ? (
                  <>
                    <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                    <View style={styles.tileTag}>
                      <Text style={styles.tileTagText}>{tr(label)}</Text>
                    </View>
                  </>
                ) : (
                  <View style={styles.tileEmpty}>
                    <Icon name="camera" size={20} color={colors.skin} />
                    <Text style={styles.tileText}>{tr(label)}</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        {METRICS.map(([m, label]) => (
          <View key={m} style={{ gap: 8 }}>
            <View style={styles.rh}>
              <View style={{ flex: 1 }}>
                <Text style={styles.metric}>{tr(label)}</Text>
                <T variant="sub" style={{ fontSize: 12.5 }}>
                  {METRIC_HINT[m]}
                </T>
              </View>
              {scores[m] != null ? (
                <Text style={styles.score}>
                  {scores[m]}
                  <Text style={styles.word}> {WORD[scores[m]!]}</Text>
                </Text>
              ) : (
                <Text style={styles.word}>{tr('Not rated')}</Text>
              )}
            </View>
            <View style={styles.ruler} accessibilityRole="radiogroup" accessibilityLabel={`${label} score`}>
              {[1, 2, 3, 4, 5].map((v) => {
                const on = scores[m] === v;
                return (
                  <Pressable
                    key={v}
                    onPress={() => {
                      Haptics.selectionAsync();
                      // Tap the chosen number again to leave this one unrated
                      setScores((sc) => ({ ...sc, [m]: sc[m] === v ? undefined : v }));
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={`${v}, ${WORD[v]}`}
                    style={[styles.stop, v <= (scores[m] ?? 0) && { backgroundColor: colors.skinSoft }, on && styles.stopOn]}>
                    <Text style={[styles.stopText, on && { color: colors.bg }]}>{v}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.ends}>
              <T variant="mono">1 · {ANCHORS[m][0]}</T>
              <T variant="mono">5 · {ANCHORS[m][1]}</T>
            </View>
          </View>
        ))}

        <View style={{ gap: 8 }}>
          <T variant="label">{tr('Any irritation since last time?')}</T>
          <View style={styles.seg}>
            {IRRITATION.map(([v, label]) => {
              const on = irritation === v;
              return (
                <Pressable
                  key={v}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => setIrritation(v)}
                  style={[styles.segBtn, on && { backgroundColor: colors.text }]}>
                  <Text style={[styles.segText, on && { color: colors.bg }]}>{tr(label)}</Text>
                </Pressable>
              );
            })}
          </View>
          {irritation === 'strong' ? (
            <T variant="sub" style={{ color: colors.gold }}>
              {tr('Rest the actives (acids, exfoliants) until it calms. If it doesn’t settle in a few days, see a dermatologist.')}
            </T>
          ) : null}
        </View>

        <View style={{ gap: 8 }}>
          <T variant="label">{tr('Notes')}</T>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder={tr('New breakout on chin, tried a new sunscreen, dry after the flight…')}
            placeholderTextColor={colors.dim}
            multiline
            style={styles.input}
            accessibilityLabel={tr('Notes')}
          />
        </View>

        <Button label={saving ? tr('Saving…') : tr('Save check-in')} onPress={save} disabled={saving} />
      </ScrollView>

      <FaceScan
        visible={scanning}
        onClose={() => setScanning(false)}
        onDone={(photos) => {
          setFresh((f) => ({ ...f, ...photos }));
          setScanning(false);
        }}
      />
      <GuidedCamera
        visible={camera != null}
        angle={camera ?? 'front'}
        ghostUri={camera ? ghostFor(camera) : null}
        onClose={() => setCamera(null)}
        onDone={(uri) => {
          if (camera) setFresh((f) => ({ ...f, [camera]: uri }));
          setCamera(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg2 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 8,
  },
  body: { padding: 20, paddingTop: 8, paddingBottom: 60, gap: 22 },
  tiles: { flexDirection: 'row', gap: 8 },
  scan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: radius.card,
    backgroundColor: colors.ink,
  },
  scanIc: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.skin,
  },
  scanTitle: { ...font.semibold, fontSize: 17, color: colors.onInk },
  scanSub: { ...font.regular, fontSize: 13, lineHeight: 18, color: colors.dim, marginTop: 2 },
  tile: {
    flex: 1,
    aspectRatio: 3 / 4,
    borderRadius: radius.small,
    overflow: 'hidden',
    backgroundColor: colors.fill,
    borderWidth: 1,
    borderColor: colors.line2,
    borderStyle: 'dashed',
  },
  tileEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 },
  tileText: { ...font.semibold, fontSize: 13, color: colors.muted },
  tileTag: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: onPhoto.scrim,
  },
  tileTagText: { ...font.semibold, fontSize: 11, color: colors.text },
  rh: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  metric: { ...font.semibold, fontSize: 15.5, color: colors.text },
  score: { ...font.light, fontSize: 30, lineHeight: 32, color: colors.text },
  word: { ...font.medium, fontSize: 13, color: colors.muted },
  ruler: { flexDirection: 'row', gap: 6 },
  stop: {
    flex: 1,
    height: minTouch,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.fill,
  },
  stopOn: { backgroundColor: colors.skin },
  stopText: { ...font.semibold, fontSize: 15, color: colors.muted },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  seg: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.fill,
    borderWidth: 1,
    borderColor: colors.line,
  },
  segBtn: { flex: 1, minHeight: 38, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segText: { ...font.medium, fontSize: 14, color: colors.muted },
  input: {
    minHeight: 84,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.small,
    backgroundColor: colors.fill,
    borderWidth: 1,
    borderColor: colors.line2,
    color: colors.text,
    ...font.regular,
    fontSize: 15,
    textAlignVertical: 'top',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radius.small,
    backgroundColor: colors.fill,
  },
});
