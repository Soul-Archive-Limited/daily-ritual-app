import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { ProductMatches } from '@/components/shelf/ProductMatches';
import { ProductSearch } from '@/components/shelf/ProductSearch';
import { ClashNote } from '@/components/ClashNote';
import { clashesFor } from '@/logic/clash';
import { slug } from '@/logic/shelf';
import { saveProductPhotoFromUrl } from '@/shelf/photos';
import { SheetDone } from '@/components/SheetDone';
import { Button, T } from '@/components/ui';
import { useStore } from '@/data/store';
import type { StepRule } from '@/db/types';
import { colors, font, minTouch, radius, SLOTS } from '@/theme/tokens';
import { tr } from '@/i18n';

const RULES: [StepRule, string][] = [
  ['every', tr('Every day')],
  ['shampoo', tr('Wash days')],
  ['noshampoo', tr('No-wash days')],
  ['exfoliate', tr('Exfoliation days')],
  ['noexfoliate', tr('Non-exfoliation days')],
  ['optional', tr('Only if needed')],
];

/** Edit one step. Every change saves straight away; old days keep what they were. */
export default function StepEditor() {
  const { id, isNew } = useLocalSearchParams<{ id: string; isNew?: string }>();
  const s = useStore();
  const step = s?.steps.find((x) => x.id === id);
  const [name, setName] = useState(step?.name ?? '');
  const [product, setProduct] = useState(step?.product ?? '');
  const [typing, setTyping] = useState(false);

  if (!s || !step) return <View style={styles.screen} />;
  const c = s.config;
  const slotSteps = s.steps.filter((x) => x.slot === step.slot);
  const pos = slotSteps.findIndex((x) => x.id === step.id);
  const rules = RULES.filter(([r]) => c.exfoliateMode || !/exfoliate/.test(r) || step.on === r);

  const close = () => router.back();

  return (
    <View style={styles.screen} collapsable={false}>
      <Stack.Title>{tr('{v} · step {v2}', { v: SLOTS.find((z) => z.id === step.slot)?.name, v2: pos + 1 })}</Stack.Title>
      <SheetDone onPress={close} />
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.body}
        contentInsetAdjustmentBehavior="automatic"
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive">
        <Field label={tr('Step')}>
          <TextInput
            value={name}
            autoFocus={isNew === '1'}
            selectTextOnFocus={isNew === '1'}
            onChangeText={(v) => {
              setName(v);
              if (v.trim()) s.updateStep(step.id, { name: v.trim() });
            }}
            onEndEditing={() => {
              if (!name.trim()) {
                setName(step.name);
              }
            }}
            style={styles.input}
            placeholder={tr('What you do')}
            placeholderTextColor={colors.dim}
            returnKeyType="done"
            accessibilityLabel={tr('Step name')}
          />
          {!name.trim() ? (
            <T variant="sub" style={{ color: colors.gold }}>
              {tr('A step needs a name. It stays “{name}” until you type one.', { name: step.name })}
            </T>
          ) : null}
        </Field>

        {step.type === 'water' ? (
          <Field label={tr('Daily goal')}>
            <View style={styles.chips}>
              {[2000, 2500, 3000, 3500, 4000].map((g) => (
                <Chip
                  key={g}
                  label={`${g / 1000} L`}
                  on={(step.goal || 3000) === g}
                  onPress={() => s.updateStep(step.id, { goal: g })}
                />
              ))}
            </View>
          </Field>
        ) : (
          <>
            <Field label={tr('Product')}>
              <TextInput
                value={product}
                onChangeText={(v) => {
                  setProduct(v);
                  s.updateStep(step.id, { product: v.trim() });
                }}
                onFocus={() => setTyping(true)}
                onBlur={() => setTyping(false)}
                style={styles.input}
                placeholder={tr('Brand and name')}
                placeholderTextColor={colors.dim}
                returnKeyType="done"
                autoCorrect={false}
                spellCheck={false}
                autoCapitalize="words"
                accessibilityLabel={tr('Product')}
              />
              {/* Pick a bottle already on the shelf (with its photo), so both steps share one product. */}
              {typing ? (
                <ProductMatches
                  query={product}
                  title={tr('Your products')}
                  action={tr('Use this')}
                  hideExact
                  onPick={(x) => {
                    setProduct(x.p.name);
                    s.updateStep(step.id, { product: x.p.name });
                  }}
                />
              ) : null}
              {/* Not on the shelf yet: find the exact bottle, with its photo and size. */}
              {typing && !s.steps.some((x) => x.id !== step.id && x.product === product.trim()) ? (
                <ProductSearch
                  query={product}
                  onPick={(p) => {
                    setProduct(p.name);
                    s.updateStep(step.id, { product: p.name });
                    setTyping(false);
                    // Keep its photo, cut out like a shop's product photo (unless one is already set).
                    const id = slug(p.name);
                    if (p.imageLarge && !s.shelf[id]?.photo)
                      void saveProductPhotoFromUrl(id, p.imageLarge).then(
                        (out) => out && s.saveShelf(id, { photo: out.name, photoCut: out.cut }),
                      );
                  }}
                />
              ) : null}
            </Field>
            <ClashNote
              clashes={clashesFor(step, s.steps, { skipId: step.id, exfoliateFollowsWash: !c.exfoliateMode })}
            />
            <Field label={tr('How / where / how much')}>
              <TextInput
                defaultValue={step.note}
                onChangeText={(v) => s.updateStep(step.id, { note: v })}
                style={[styles.input, styles.multi]}
                placeholder={tr('Optional: how much, where, or how long')}
                placeholderTextColor={colors.dim}
                multiline
                accessibilityLabel={tr('How to do it')}
              />
            </Field>
          </>
        )}

        <Field label={tr('When')}>
          <View style={styles.chips}>
            {rules.map(([r, label]) => (
              <Chip key={r} label={label} on={step.on === r} onPress={() => s.updateStep(step.id, { on: r })} />
            ))}
          </View>
          {step.on === 'optional' ? (
            <T variant="sub" style={{ marginTop: 6 }}>
              {tr('Listed under “Only if needed” on Today. Never counted.')}
            </T>
          ) : null}
        </Field>

        <Field label={tr('Routine')}>
          <View style={styles.seg}>
            {SLOTS.map((z) => {
              const on = step.slot === z.id;
              return (
                <Pressable
                  key={z.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => s.updateStep(step.id, { slot: z.id })}
                  style={[styles.segBtn, on && { backgroundColor: colors.text }]}>
                  <Text style={[styles.segText, on && { color: colors.bg }]}>{tr(z.name)}</Text>
                </Pressable>
              );
            })}
          </View>
        </Field>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <T>{tr('Keep on essentials days')}</T>
            <T variant="sub">{tr('On an essentials day (travel, sick, busy) only these count.')}</T>
          </View>
          <Switch
            value={!!step.essential}
            onValueChange={(v) => s.updateStep(step.id, { essential: v || undefined })}
            trackColor={{ true: colors.sage, false: colors.card2 }}
            accessibilityLabel={tr('Keep on essentials days')}
          />
        </View>

        <View style={styles.actions}>
          <Button
            label={tr('Up')}
            icon="arrow.up"
            kind="line"
            small
            disabled={pos <= 0}
            onPress={() => {
              Haptics.selectionAsync();
              s.moveStep(step.id, -1);
            }}
          />
          <Button
            label={tr('Down')}
            icon="arrow.down"
            kind="line"
            small
            disabled={pos >= slotSteps.length - 1}
            onPress={() => {
              Haptics.selectionAsync();
              s.moveStep(step.id, 1);
            }}
          />
          <Button
            label={tr('Duplicate')}
            kind="line"
            small
            onPress={() => {
              const nid = s.duplicateStep(step.id);
              if (nid) router.setParams({ id: nid, isNew: undefined });
            }}
          />
          <Button label={step.paused ? tr('Resume') : tr('Pause')} kind="line" small onPress={() => s.togglePause(step.id)} />
        </View>

        {step.type !== 'water' ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              close();
              s.removeStep(step.id);
            }}
            style={({ pressed }) => [styles.remove, pressed && { opacity: 0.7 }]}>
            <Text style={styles.removeText}>{tr('Remove step')}</Text>
          </Pressable>
        ) : null}

        <T variant="sub" style={{ textAlign: 'center', marginTop: 4 }}>
          {tr('Changes save as you type and apply from today. Days already logged keep their own list.')}
        </T>
      </ScrollView>
    </View>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <T variant="label">{tr(label)}</T>
      {children}
    </View>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={[styles.chip, on && { backgroundColor: colors.sage, borderColor: colors.sage }]}>
      <Text style={[styles.chipText, on && { color: colors.sageInk }]}>{tr(label)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: 20, paddingTop: 8, paddingBottom: 60, gap: 20 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 10,
  },
  input: {
    minHeight: minTouch + 4,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.small,
    backgroundColor: colors.fill,
    borderWidth: 1,
    borderColor: colors.line2,
    color: colors.text,
    ...font.regular,
    fontSize: 16,
  },
  multi: { minHeight: 76, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line2,
    backgroundColor: colors.fill,
  },
  chipText: { ...font.semibold, fontSize: 13.5, color: colors.text },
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
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radius.small,
    backgroundColor: colors.fill,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  remove: {
    minHeight: minTouch,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.emptySoft,
  },
  removeText: { ...font.semibold, fontSize: 15, color: colors.empty },
});
