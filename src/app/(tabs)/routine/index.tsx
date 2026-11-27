import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import type { SFSymbol } from 'expo-symbols';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconTile } from '@/components/bits';
import { Hero } from '@/components/Hero';
import { ReorderList } from '@/components/routine/ReorderList';
import { RoutineView } from '@/components/routine/RoutineView';
import { GoalsCard } from '@/components/routine/GoalsCard';
import { RoutineCheckCard } from '@/components/routine/RoutineCheckCard';
import { SeasonCard } from '@/components/routine/SeasonCard';
import { ScheduleCard } from '@/components/routine/ScheduleCard';
import { StepCard } from '@/components/routine/StepCard';
import { ProductPic } from '@/components/shelf/bits';
import { TAB_BAR_SPACE } from '@/components/Screen';
import { TabHeader } from '@/components/TabHeader';
import { Card, T } from '@/components/ui';
import { useStore } from '@/data/store';
import { useShelf } from '@/data/useShelf';
import { addDays, parseKey, todayKey, WD } from '@/logic/dates';
import { ruleOk } from '@/logic/schedule';
import { colors, font, radius, SLOTS, type SlotId, onPhoto } from '@/theme/tokens';
import { searchable, slug } from '@/logic/shelf';
import { lang, tn, tr } from '@/i18n';

const ICONS: Record<SlotId, SFSymbol> = { am: 'sun.max', pm: 'moon', health: 'waveform.path.ecg' };
const enter = (i: number) => FadeInDown.duration(360).delay(40 * i);

export default function Routine() {
  const s = useStore();
  const shelf = useShelf();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const sectionY = useRef<Partial<Record<SlotId, number>>>({});
  const bodyY = useRef(0);
  const [dragging, setDragging] = useState(false);
  // Each routine folds to its header so finding one step doesn't mean scrolling past all of them.
  const [open, setOpen] = useState<Partial<Record<SlotId, boolean>>>({});
  const [q, setQ] = useState('');
  // The design's one-routine view first; the full editor behind the top-right button.
  const [editing, setEditing] = useState(false);
  if (!s) return <View style={styles.screen} />;
  if (!editing) return <RoutineView onEdit={() => setEditing(true)} />;
  // The photo of each step's bottle (only real photos; drawn bottles would just be clutter here).
  const picFor = (step: { product: string }) => {
    const x = step.product ? shelf.find((y) => y.p.id === slug(step.product)) : undefined;
    return x?.st.r.photo ? <ProductPic p={x.p} st={x.st} width={28} /> : undefined;
  };
  const { config: c, steps } = s;

  const cnt = (sl: SlotId) => steps.filter((x) => x.slot === sl && x.on !== 'optional' && !x.paused).length;
  const total = cnt('am') + cnt('pm') + cnt('health');
  const noProduct = steps.filter((x) => x.type !== 'water' && !x.product).length;

  // A typical week: Monday to Sunday of this week.
  const t = todayKey();
  const mon = addDays(t, -((parseKey(t).getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => {
    const k = addDays(mon, i);
    const wd = parseKey(k).getDay();
    const f = { shampoo: c.shampooDays.includes(wd), exfoliate: c.exfoliateDays.includes(wd) };
    if (!c.exfoliateMode) f.exfoliate = f.shampoo;
    return { k, wd, f, n: steps.filter((x) => !x.paused && ruleOk(x.on, f)).length };
  });

  const jump = (sl: SlotId) => {
    setOpen((o) => ({ ...o, [sl]: true }));
    const y = sectionY.current[sl];
    if (y != null) setTimeout(() => scroll.current?.scrollTo({ y: bodyY.current + y - 60, animated: true }), 60);
  };
  const query = searchable(q.trim());
  const found = query ? steps.filter((x) => searchable(`${x.name} ${x.product} ${x.note}`).includes(query)) : [];

  return (
    <ScrollView
      ref={scroll}
      style={styles.screen}
      scrollEnabled={!dragging}
      contentInsetAdjustmentBehavior="never"
      scrollIndicatorInsets={{ top: insets.top, bottom: insets.bottom + TAB_BAR_SPACE - 16 }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 8, paddingBottom: insets.bottom + TAB_BAR_SPACE },
      ]}>
      <View style={{ marginBottom: 14 }}>
        <TabHeader title={tr('Routines')}>
          <Pressable
            onPress={() => setEditing(false)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.doneBtn, pressed && { opacity: 0.7 }]}>
            <Text style={styles.doneText}>{tr('Done')}</Text>
          </Pressable>
        </TabHeader>
      </View>
      <Animated.View entering={enter(0)}>
        <Hero height={200} photo={require('../../../../assets/images/rituals/routine.jpg')}>
          <Text style={styles.title}>
            {tn(total, '{n} step', '{n} steps')}
            {(() => {
              const n = SLOTS.filter((sl) => cnt(sl.id) > 0).length;
              return n > 1 ? tr(', {v} routines', { v: lang() === 'en' ? ['', 'one', 'two', 'three'][n] : n }) : '';
            })()}
          </Text>
          <T variant="sub" style={{ color: onPhoto.muted }}>
            {tr('Tap a routine to open it, then a step to edit it. Hold a step’s number and drag to reorder.')}
          </T>
          <View style={styles.counts}>
            {SLOTS.map((sl) => (
              <Pressable
                key={sl.id}
                onPress={() => jump(sl.id)}
                accessibilityRole="button"
                accessibilityLabel={tr('{name}: {cnt} steps. Jump to list', { name: sl.name, cnt: cnt(sl.id) })}
                style={({ pressed }) => [styles.count, pressed && { opacity: 0.8 }]}>
                <Icon name={ICONS[sl.id]} size={15} color={sl.color} />
                <Text style={styles.countNum}>{cnt(sl.id)}</Text>
                <T variant="label" style={{ color: onPhoto.muted }}>
                  {tr(sl.name)}
                </T>
              </Pressable>
            ))}
          </View>
        </Hero>
      </Animated.View>

      <View style={styles.body} onLayout={(e) => (bodyY.current = e.nativeEvent.layout.y)}>
        <View style={styles.search}>
          <Icon name="magnifyingglass" size={15} color={colors.dim} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={tr('Find a step or product')}
            placeholderTextColor={colors.dim}
            style={styles.searchInput}
            clearButtonMode="while-editing"
            returnKeyType="search"
            autoCorrect={false}
            spellCheck={false}
            autoCapitalize="none"
            accessibilityLabel={tr('Find a step or product')}
          />
        </View>

        {query ? (
          <Card>
            <T variant="sub" style={{ marginBottom: 4 }}>
              {found.length ? tn(found.length, '{n} match', '{n} matches') : tr('No step matches that.')}
            </T>
            {found.map((step, i) => {
              const sl = SLOTS.find((z) => z.id === step.slot)!;
              return (
                <StepCard
                  key={step.id}
                  step={step}
                  n={i + 1}
                  accent={sl.color}
                  last={i === found.length - 1}
                  handle={(c) => c}
                  pic={picFor(step)}
                />
              );
            })}
          </Card>
        ) : null}

        {query
          ? null
          : SLOTS.map((sl, si) => {
              const list = steps.filter((x) => x.slot === sl.id);
              const isOpen = !!open[sl.id];
              const preview =
                list
                  .slice(0, 4)
                  .map((x) => tr(x.name))
                  .join(', ') + (list.length > 4 ? ` +${list.length - 4}` : '');
              const ids = list.map((x) => x.id);
              return (
                <Animated.View
                  key={sl.id}
                  entering={enter(3 + si)}
                  onLayout={(e) => (sectionY.current[sl.id] = e.nativeEvent.layout.y)}>
                  <Card>
                    <Pressable
                      style={styles.head}
                      onPress={() => {
                        Haptics.selectionAsync();
                        setOpen((o) => ({ ...o, [sl.id]: !isOpen }));
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: isOpen }}
                      accessibilityLabel={tr('{name}, {length} steps', { name: sl.name, length: list.length })}>
                      <IconTile name={ICONS[sl.id]} color={sl.color} />
                      <View style={{ flex: 1 }}>
                        <T variant="h2">{tr(sl.name)}</T>
                        <T variant="sub" numberOfLines={isOpen ? 1 : 2}>
                          {tn(list.length, '{n} step', '{n} steps')}
                          {isOpen || !list.length ? '' : ` · ${preview}`}
                        </T>
                      </View>
                      <View style={[styles.chev, isOpen && { transform: [{ rotate: '180deg' }] }]}>
                        <Icon name="chevron.down" size={13} color={colors.muted} />
                      </View>
                    </Pressable>
                    {isOpen ? (
                      <>
                        <ReorderList
                          ids={ids}
                          onDragging={setDragging}
                          onReorder={(from, to) => {
                            const next = [...ids];
                            const [x] = next.splice(from, 1);
                            next.splice(to, 0, x);
                            s.reorderSlot(sl.id, next);
                          }}
                          renderRow={(id, i, handle) => {
                            const step = list.find((x) => x.id === id)!;
                            return (
                              <StepCard
                                step={step}
                                n={i + 1}
                                accent={sl.color}
                                last={false}
                                handle={handle}
                                pic={picFor(step)}
                              />
                            );
                          }}
                        />
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            Haptics.selectionAsync();
                            const id = s.addStep(sl.id);
                            router.push({ pathname: '/step/[id]', params: { id, isNew: '1' } });
                          }}
                          style={({ pressed }) => [styles.add, pressed && { backgroundColor: colors.fill }]}>
                          <View style={styles.addDot}>
                            <Icon name="plus" size={13} color={colors.muted} />
                          </View>
                          <T style={{ color: colors.muted }}>{tr('Add a {name} step', { name: sl.name.toLowerCase() })}</T>
                        </Pressable>
                      </>
                    ) : null}
                  </Card>
                </Animated.View>
              );
            })}

        {/* Overview and suggestions after the list, so editing never means scrolling past them */}
        {noProduct ? (
          <Animated.View entering={enter(1)} style={styles.nudge}>
            <Icon name="plus.circle" size={16} color={colors.muted} />
            <T variant="sub" style={{ flex: 1 }}>
              <Text style={{ ...font.semibold, color: colors.text }}>
                {tn(noProduct, '{n} step has no product.', '{n} steps have no product.')}
              </Text>{' '}
              {tr('That’s fine. Add one if you’d like Today to show what to use.')}
            </T>
          </Animated.View>
        ) : null}

        <Animated.View entering={enter(1)} style={styles.week}>
          {week.map((d) => (
            <View key={d.k} style={[styles.wday, d.k === t && styles.wdayToday]}>
              <Text style={[styles.wdName, d.k === t && { color: colors.sage }]}>{WD[d.wd]}</Text>
              <Text style={styles.wdNum}>{d.n}</Text>
              <Text style={styles.wdSteps}>{tr('steps')}</Text>
              {d.f.shampoo ? <Text style={styles.wdTag}>{tr('Wash')}</Text> : <Text style={styles.wdTag}> </Text>}
            </View>
          ))}
        </Animated.View>

        <Animated.View entering={enter(2)}>
          <RoutineCheckCard />
        </Animated.View>

        <Animated.View entering={enter(3)}>
          <GoalsCard />
        </Animated.View>

        <Animated.View entering={enter(4)}>
          <SeasonCard />
        </Animated.View>

        <Animated.View entering={enter(6)}>
          <ScheduleCard />
        </Animated.View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  doneBtn: { height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: colors.ink, justifyContent: 'center' },
  doneText: { ...font.semibold, fontSize: 15, color: colors.onInk },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: colors.card,
  },
  searchInput: { flex: 1, ...font.regular, fontSize: 16, color: colors.text, minHeight: 48 },
  chev: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.fill,
  },
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 8, gap: 14 },
  title: { ...font.semibold, fontSize: 28, lineHeight: 34, letterSpacing: -0.6, color: onPhoto.text },
  counts: { flexDirection: 'row', gap: 8, marginTop: 8 },
  count: {
    flex: 1,
    padding: 12,
    gap: 2,
    borderRadius: radius.small,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  countNum: { ...font.bold, fontSize: 24, lineHeight: 28, color: onPhoto.text, marginTop: 2 },
  body: { paddingBottom: 32, gap: 14 },
  nudge: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    padding: 14,
    borderRadius: radius.small,
    backgroundColor: colors.goldSoft,
  },
  week: { flexDirection: 'row', gap: 4 },
  wday: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  wdayToday: { borderColor: colors.sage },
  wdName: { ...font.semibold, fontSize: 11, color: colors.dim },
  wdNum: { ...font.semibold, fontSize: 22, lineHeight: 26, color: colors.text, marginTop: 2 },
  wdSteps: { ...font.regular, fontSize: 10, color: colors.dim },
  wdTag: { ...font.semibold, fontSize: 10, color: colors.health, marginTop: 4 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    marginTop: 8,
    borderRadius: radius.small,
  },
  addDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.line2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
