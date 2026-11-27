import { DatePicker, Host } from '@expo/ui/swift-ui';
import { datePickerStyle, labelsHidden, tint } from '@expo/ui/swift-ui/modifiers';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActionSheetIOS, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { GrowBar } from '@/components/glow/GrowBar';
import { SheetDone } from '@/components/SheetDone';
import { Icon } from '@/components/bits';
import { ProductPic } from '@/components/shelf/bits';
import { Button, Pill, T } from '@/components/ui';
import { useStore } from '@/data/store';
import { useShelf } from '@/data/useShelf';
import { addDays, keyOf, parseKey, todayKey } from '@/logic/dates';
import { clashesFor } from '@/logic/clash';
import { SHAPES, STATUS_LABEL } from '@/logic/shelf';
import { cleanUpProductPhoto, deletePhoto, saveProductPhoto } from '@/shelf/photos';
import { canLiftSubject } from 'subject-lift';
import { ProductInsights } from '@/components/shelf/IngredientCard';
import { BuyAgain } from '@/components/shelf/BuyAgain';
import { PhotoSuggest } from '@/components/shelf/PhotoSuggest';
import { AURA, colors, font, minTouch, radius, SLOTS } from '@/theme/tokens';
import { withSystemPrompt } from '@/components/systemPrompt';
import { SheetBody } from '@/components/SheetBody';
import { locale, tr } from '@/i18n';

const LEVELS: [number, string][] = [
  [0.1, tr('Almost out')],
  [0.25, '¼'],
  [0.5, '½'],
  [0.75, '¾'],
  [1, 'Full'],
];

const OPENED: [number, string][] = [
  [0, 'Today'],
  [7, tr('A week ago')],
  [14, '2 weeks ago'],
  [30, tr('A month ago')],
  [60, '2 months ago'],
];

/** Coral for nearly empty, the one place progress isn't the aura gradient. */
const NEARLY_EMPTY = ['#F2A08F', '#E88F7F'] as const;

const fmt = (k: string) => parseKey(k).toLocaleDateString(locale(), { day: 'numeric', month: 'short' });

/** One product: how full it is, open date, your own photo (cut out), and the numbers behind the battery. */
export default function ProductSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useStore();
  const items = useShelf();
  const [busy, setBusy] = useState(false);
  const x = items.find((i) => i.p.id === id);
  if (!s || !x) return <View style={styles.screen} />;
  const { p, st } = x;
  const t = todayKey();
  const save = (patch: Parameters<typeof s.saveShelf>[1]) => {
    Haptics.selectionAsync();
    s.saveShelf(p.id, patch);
  };
  const statusTone = st.status === 'low' || st.status === 'empty' ? 'warn' : st.status === 'fresh' ? 'on' : 'plain';

  const takePhoto = async (from: 'camera' | 'library') => {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9 };
    if (from === 'camera') {
      const perm = await withSystemPrompt(() => ImagePicker.requestCameraPermissionsAsync());
      if (!perm.granted) return s.showToast(tr('Camera is off for Daily Ritual. Allow it in iPhone Settings.'));
    }
    const res =
      from === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled) return;
    setBusy(true);
    s.showToast(tr('Cutting out the product…'));
    try {
      const out = await saveProductPhoto(p.id, res.assets[0].uri);
      const old = st.r.photo;
      s.saveShelf(p.id, { photo: out.name, photoCut: out.cut });
      if (old) deletePhoto(old);
      s.showToast(
        out.cut ? tr('Photo saved, background removed') : tr('Photo saved. Couldn’t find a clear outline, so it’s kept as is.'),
      );
    } catch {
      s.showToast(tr('Couldn’t save the photo. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  // "Face wash · Morning & Night" — what it's for and when.
  const slotNames = [...new Set(p.steps.map((z) => z.slot))].map((id) => tr(SLOTS.find((q) => q.id === id)?.name ?? ''));
  const stepNames = [...new Set(p.steps.map((z) => tr(z.name)))];
  const eyebrow = p.steps.length ? `${stepNames.join(', ')} · ${slotNames.join(' & ')}` : tr('Not in your routine');
  const clashes = [
    ...new Map(
      p.steps
        .flatMap((z) => clashesFor(z, s.steps, { skipId: z.id, exfoliateFollowsWash: !s.config.exfoliateMode }))
        .map((x) => [x.text, x]),
    ).values(),
  ];

  const pickPhoto = () =>
    ActionSheetIOS.showActionSheetWithOptions(
      { options: [tr('Take a photo'), tr('Choose from Photos'), tr('Cancel')], cancelButtonIndex: 2 },
      (i) => (i === 0 ? takePhoto('camera') : i === 1 ? takePhoto('library') : undefined),
    );

  return (
    <SheetBody style={styles.body}>
      <SheetDone />
      {/* The product stands on its own studio tile, like a shop photo. */}
      <View style={styles.stage}>
        <ProductPic p={p} st={st} width={108} />
      </View>
      <PhotoSuggest id={p.id} name={p.name} current={st.r.photo} />
      <View style={styles.head}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.eyebrow}>{eyebrow}</Text>
          <Text style={styles.name} accessibilityRole="header">
            {tr(p.name)}
          </Text>
          <View style={{ alignSelf: 'flex-start', marginTop: 4 }}>
            <Pill tone={statusTone}>{STATUS_LABEL[st.status]}</Pill>
          </View>
        </View>
      </View>

      {/* Does it get on with the rest of the routine? Same check as when adding a step. */}
      {p.steps.length ? (
        <View style={styles.infoCard}>
          <View style={[styles.infoIcon, { backgroundColor: clashes.length ? colors.goldSoft : colors.sageSoft }]}>
            <Icon
              name={clashes.length ? 'exclamationmark.triangle.fill' : 'checkmark.seal.fill'}
              size={18}
              color={clashes.length ? colors.gold : colors.sage}
            />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.infoTitle}>
              {clashes.length ? tr('Check how it fits') : tr('Works with your routine')}
            </Text>
            {clashes.length ? (
              clashes.map((x) => (
                <Text key={x.text} style={styles.infoText}>
                  {x.text}
                </Text>
              ))
            ) : (
              <Text style={styles.infoText}>{tr('No clash with your other steps on the same days.')}</Text>
            )}
          </View>
        </View>
      ) : null}

      {st.opened && st.frac != null ? (
        <View style={styles.levelBox}>
          <View style={styles.levelHead}>
            <Text style={styles.infoTitle}>{tr('How much is left')}</Text>
            <Text style={styles.pct}>{Math.round(st.frac * 100)}%</Text>
          </View>
          <GrowBar p={st.frac} height={8} tint={st.frac <= 0.15 ? NEARLY_EMPTY : AURA} />
          <Text style={styles.infoText}>
            {st.left != null
              ? tr('About {left} days at your pace · runs out around {date}', { left: st.left, date: fmt(addDays(t, st.left)) })
              : STATUS_LABEL[st.status]}
          </Text>
        </View>
      ) : (
        <T variant="sub">{tr('Add roughly when you opened it and the bag tracks how much is left.')}</T>
      )}

      {st.opened ? (
        <T variant="mono">
          {st.guessed
            ? st.uses
              ? tr('Counted from your first use on {opened} · used {uses}× since ·', { opened: fmt(st.opened), uses: st.uses })
              : tr('Counted as a new bottle from today ·')
            : tr('Opened {opened} · used {uses}× since ·', { opened: fmt(st.opened), uses: st.uses })}{' '}
          {st.mode === 'uses' ? tr('drops each time you tick it') : tr('by date (no step uses it)')}
        </T>
      ) : null}

      {st.opened ? (
        <Field
          label={tr('How full is it really? {v}', { v: st.manual ? '· set by you, then counts your ticks' : '· estimated from your ticks' })}>
          <View style={styles.seg}>
            {LEVELS.map(([v, label]) => {
              const on = !!st.manual && Math.abs((st.r.level?.v ?? -1) - v) < 0.01;
              return (
                <Pressable
                  key={v}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => save({ level: { v, at: t } })}
                  style={[styles.segBtn, on && { backgroundColor: colors.text }]}>
                  <Text style={[styles.segText, on && { color: colors.bg }]}>{tr(label)}</Text>
                </Pressable>
              );
            })}
          </View>
        </Field>
      ) : null}

      {!st.opened || st.guessed ? (
        <Field label={tr('When did you open it?')}>
          <View style={styles.chips}>
            {OPENED.map(([d, label]) => (
              <Chip key={d} label={label} onPress={() => save({ openedAt: addDays(t, -d), level: null })} />
            ))}
          </View>
        </Field>
      ) : null}

      <View style={styles.photoRow}>
        <Button
          label={busy ? tr('Working…') : st.r.photo ? tr('Retake photo') : tr('Add a photo of it')}
          icon="camera"
          kind="line"
          small
          disabled={busy}
          onPress={pickPhoto}
        />
        {st.r.photo && !st.r.photoCut && canLiftSubject() ? (
          // Older photos still have their background: cut the product out like a shop's photo.
          <Button
            label={tr('Clean up photo')}
            icon="sparkles"
            kind="line"
            small
            disabled={busy}
            onPress={async () => {
              setBusy(true);
              try {
                const old = st.r.photo!;
                const out = await cleanUpProductPhoto(p.id, old);
                if (out) {
                  s.saveShelf(p.id, { photo: out.name, photoCut: true });
                  deletePhoto(old);
                  s.showToast(tr('Background removed'));
                } else s.showToast(tr('Couldn’t find a clear outline in this photo. Try a new one on a plain background.'));
              } finally {
                setBusy(false);
              }
            }}
          />
        ) : null}
        {st.r.photo ? (
          <Pressable
            hitSlop={10}
            accessibilityRole="button"
            onPress={() => {
              deletePhoto(st.r.photo);
              save({ photo: null, photoCut: false });
            }}>
            <Text style={styles.link}>{tr('Remove photo')}</Text>
          </Pressable>
        ) : null}
      </View>
      <T variant="sub" style={{ fontSize: 12.5 }}>
        {tr('Photograph your own bottle against a plain wall or table. The background is cut away on the phone; the photo never leaves it.')}
      </T>

      <BuyAgain name={p.name} r={st.r} />

      <ProductInsights id={p.id} name={p.name} steps={p.steps} />

      <View style={styles.settings}>
        {st.opened ? (
          <Setting label={tr('Opened')}>
            <Host matchContents>
              <DatePicker
                title={tr('Opened')}
                displayedComponents={['date']}
                selection={st.opened ? parseKey(st.opened) : new Date()}
                range={{ end: new Date() }}
                onDateChange={(d) => save({ openedAt: keyOf(d) })}
                modifiers={[datePickerStyle('compact'), labelsHidden(), tint(colors.sage)]}
              />
            </Host>
          </Setting>
        ) : null}
        {st.mode === 'uses' ? (
          <Setting label={tr('Uses per bottle')}>
            <NumberInput value={st.cap ?? 0} min={1} max={2000} onChange={(v) => save({ capacity: v })} />
          </Setting>
        ) : null}
        <Setting label={tr('Lasts about (weeks)')}>
          <NumberInput value={st.wk} min={1} max={104} onChange={(v) => save({ lastsWeeks: v })} />
        </Setting>
        <View style={{ gap: 8, paddingVertical: 10 }}>
          <T variant="label">{tr('Shape (for the drawing)')}</T>
          <View style={styles.chips}>
            {SHAPES.map((sh) => (
              <Chip key={sh} label={sh} on={st.shape === sh} onPress={() => save({ shape: sh })} />
            ))}
          </View>
        </View>
        <Setting label={tr('Packed')}>
          <Switch
            value={!!st.r.packed}
            onValueChange={(v) => save({ packed: v })}
            trackColor={{ true: colors.sage, false: colors.card2 }}
            accessibilityLabel={tr('Packed')}
          />
        </Setting>
      </View>

      <View style={styles.chips}>
        {st.opened ? (
          <Button
            label={tr('Opened a new one')}
            small
            onPress={() => {
              save({ openedAt: t, level: null, warnedFor: null, history: [...(st.r.history ?? []), t].slice(-12) });
              s.showToast(tr('New one opened today'));
            }}
          />
        ) : null}
        {p.standalone ? (
          <Button
            label={tr('Remove from bag')}
            kind="line"
            small
            onPress={() => {
              router.back();
              deletePhoto(st.r.photo);
              s.removeBagProduct(p.id);
            }}
          />
        ) : null}
      </View>
    </SheetBody>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <T variant="label">{tr(label)}</T>
      {children}
    </View>
  );
}

function Setting({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.setting}>
      <T style={{ flex: 1 }}>{tr(label)}</T>
      {children}
    </View>
  );
}

function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[styles.chip, on && { backgroundColor: colors.sage, borderColor: colors.sage }]}>
      <Text style={[styles.chipText, on && { color: colors.sageInk }]}>{tr(label)}</Text>
    </Pressable>
  );
}

function NumberInput({
  value,
  min,
  max,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <TextInput
      defaultValue={String(value)}
      keyboardType="number-pad"
      returnKeyType="done"
      onEndEditing={(e) => {
        const v = Math.round(Number(e.nativeEvent.text));
        if (v >= min && v <= max && v !== value) onChange(v);
      }}
      style={styles.num}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: 20, paddingTop: 8, paddingBottom: 60, gap: 16 },
  stage: {
    height: 230,
    borderRadius: radius.card,
    borderCurve: 'continuous',
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  head: { flexDirection: 'row', gap: 14, alignItems: 'flex-start', paddingHorizontal: 4 },
  name: { ...font.semibold, fontSize: 28, lineHeight: 32, letterSpacing: -0.7, color: colors.text },
  stepsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stepTag: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  eyebrow: { ...font.bold, fontSize: 13, color: colors.muted },
  infoCard: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
    padding: 14,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: colors.card,
  },
  infoIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  infoTitle: { ...font.bold, fontSize: 16, color: colors.text },
  infoText: { ...font.medium, fontSize: 14, lineHeight: 20, color: colors.muted },
  levelHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  pct: { ...font.bold, fontSize: 14, color: colors.text },
  levelBox: {
    gap: 10,
    padding: 16,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: colors.card,
  },
  big: { ...font.light, fontSize: 40, lineHeight: 46, color: colors.text, letterSpacing: -1 },
  unit: { ...font.medium, fontSize: 16, color: colors.muted, letterSpacing: 0 },
  seg: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.fill,
    borderWidth: 1,
    borderColor: colors.line,
  },
  segBtn: { flex: 1, minHeight: 38, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segText: { ...font.medium, fontSize: 13, color: colors.muted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 36,
    paddingHorizontal: 13,
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line2,
    backgroundColor: colors.fill,
  },
  chipText: { ...font.semibold, fontSize: 13, color: colors.text },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  link: { ...font.medium, fontSize: 13.5, color: colors.muted, textDecorationLine: 'underline' },
  settings: { borderTopWidth: 1, borderTopColor: colors.line },
  setting: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  num: {
    minWidth: 72,
    minHeight: minTouch - 4,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: colors.fill,
    borderWidth: 1,
    borderColor: colors.line2,
    color: colors.text,
    ...font.regular,
    fontSize: 16,
    textAlign: 'right',
  },
});
