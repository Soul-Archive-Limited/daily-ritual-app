import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, IconTile } from '@/components/bits';
import { Card, T } from '@/components/ui';
import { aiErrorText, skinReadNote, useOnDeviceAI } from '@/ai/coach';
import { useStore } from '@/data/store';
import { locale, onDevice, tr } from '@/i18n';
import { parseKey } from '@/logic/dates';
import { canReadSkin, readSkinPhoto } from 'skin-read';
import { checkinPhotoUri } from '@/skin/photos';
import { compareReads, lightNote, READ_KEYS, readContext, readSummary } from '@/skin/read';
import { colors, font } from '@/theme/tokens';

/**
 * The phone's read of the latest front photo: five measured numbers, what changed since the read
 * before, and a few kind sentences (Apple Intelligence when it's there, plain rules otherwise).
 * Everything is worked out on this iPhone; it tracks change, it doesn't diagnose.
 */
export function SkinReadCard() {
  const s = useStore()!;
  const ai = useOnDeviceAI();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const withRead = s.checkins.filter((c) => c.read);
  const latest = withRead[0];
  // The newest front photo that hasn't been read yet (taken before reads existed, or the read failed).
  const unread = s.checkins.find((c) => c.photos.front);
  const canRead = canReadSkin() && unread && !unread.read && (!latest || unread.date > latest.date);

  const readNow = async () => {
    if (!unread) return;
    setBusy(true);
    setErr(null);
    try {
      const raw = await readSkinPhoto(checkinPhotoUri(unread.photos.front)!);
      if (raw?.face) {
        const { face: _f, ...m } = raw;
        await s.saveCheckin({ ...unread, read: { ...m, at: Date.now() } });
      } else setErr(tr('Couldn’t find a face in that photo. Next time, face the camera in good light.'));
    } catch (e) {
      if (__DEV__) console.warn('skin read', e);
      setErr(tr('Couldn’t read that photo.'));
    } finally {
      setBusy(false);
    }
  };

  if (canRead && !latest)
    return (
      <Card style={{ gap: 10 }}>
        <View style={styles.head}>
          <IconTile name="sparkle.magnifyingglass" color={colors.skin} />
          <View style={{ flex: 1 }}>
            <T variant="h2">{tr('Skin read')}</T>
            <T variant="sub">{onDevice(tr('Redness, even tone, marks, shine and under-eye shadow, measured on this iPhone.'))}</T>
          </View>
        </View>
        <Pressable onPress={readNow} disabled={busy} accessibilityRole="button" style={({ pressed }) => [styles.readBtn, pressed && { opacity: 0.8 }]}>
          {busy ? <ActivityIndicator size="small" color={colors.onInk} /> : <Icon name="sparkles" size={15} color={colors.onInk} />}
          <Text style={styles.readText}>{tr('Read my latest photo')}</Text>
        </Pressable>
        {err ? <Text style={styles.light}>{err}</Text> : null}
      </Card>
    );
  if (!latest?.read) return null;
  const now = latest.read;
  const prev = withRead[1]?.read;
  const changes = compareReads(prev, now);
  const light = lightNote(now);

  const write = async () => {
    setBusy(true);
    setErr(null);
    try {
      const routine = s.steps.map((x) => x.name + (x.product ? ` (${x.product})` : '')).join('; ');
      const note = (await skinReadNote(readContext(now, prev, routine))).trim();
      await s.saveCheckin({ ...latest, read: { ...now, note } });
    } catch (e) {
      setErr(aiErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={{ gap: 14 }}>
      <View style={styles.head}>
        <IconTile name="sparkle.magnifyingglass" color={colors.skin} />
        <View style={{ flex: 1 }}>
          <T variant="h2">{tr('Skin read')}</T>
          <T variant="sub">
            {onDevice(tr('From your {date} photo, measured on this iPhone', {
              date: parseKey(latest.date).toLocaleDateString(locale(), { day: 'numeric', month: 'short' }),
            }))}
          </T>
        </View>
      </View>

      <View style={{ gap: 12 }}>
        {READ_KEYS.map(({ key, name, hint }) => {
          const c = changes.find((x) => x.key === key)!;
          const v = now[key];
          const d = c.to - c.from;
          return (
            <View key={key} style={{ gap: 6 }}>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{tr(name)}</Text>
                  <Text style={styles.hint}>{tr(hint)}</Text>
                </View>
                {prev && c.better !== null ? (
                  <View style={[styles.delta, { backgroundColor: c.better ? colors.sageSoft : colors.goldSoft }]}>
                    <Icon name={d > 0 ? 'arrow.up' : 'arrow.down'} size={10} color={c.better ? colors.sage : colors.gold} />
                    <Text style={[styles.deltaText, { color: c.better ? colors.sage : colors.gold }]}>{Math.abs(d)}</Text>
                  </View>
                ) : null}
                <Text style={styles.val}>{v}</Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${Math.max(3, v)}%`, backgroundColor: colors.skin }]} />
              </View>
            </View>
          );
        })}
      </View>

      <View style={styles.note}>
        <Text style={styles.noteText}>{now.note || readSummary(now, prev)}</Text>
        {light ? <Text style={styles.light}>{light}</Text> : null}
        {ai && !now.note ? (
          <Pressable onPress={write} disabled={busy} accessibilityRole="button" style={({ pressed }) => [styles.ai, pressed && { opacity: 0.7 }]}>
            {busy ? <ActivityIndicator size="small" /> : <Icon name="sparkles" size={14} color={colors.roseInk} />}
            <Text style={styles.aiText}>{tr('Ask Lune to read it')}</Text>
          </Pressable>
        ) : null}
        {err ? <Text style={styles.light}>{err}</Text> : null}
      </View>
      <Text style={styles.small}>
        {tr('Rough measurements from your photo to see change over time. Same light and angle make them fair. Not medical advice.')}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { ...font.semibold, fontSize: 15, color: colors.text },
  hint: { ...font.regular, fontSize: 12.5, color: colors.dim },
  val: { ...font.light, fontSize: 22, color: colors.text, fontVariant: ['tabular-nums'], minWidth: 36, textAlign: 'right' },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 999 },
  deltaText: { ...font.bold, fontSize: 12, fontVariant: ['tabular-nums'] },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.line2, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  note: { padding: 14, borderRadius: 16, backgroundColor: colors.fill, gap: 8 },
  noteText: { ...font.regular, fontSize: 15, lineHeight: 21, color: colors.text },
  light: { ...font.medium, fontSize: 13, color: colors.gold },
  ai: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 4 },
  aiText: { ...font.semibold, fontSize: 14, color: colors.roseInk },
  readBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 999, backgroundColor: colors.ink },
  readText: { ...font.semibold, fontSize: 15.5, color: colors.onInk },
  small: { ...font.regular, fontSize: 12, color: colors.dim, lineHeight: 16 },
});
