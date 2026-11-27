import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View, type HostInstance, type ScrollViewInstance } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/bits';
import { useLayout } from '@/components/layout';
import { Screen } from '@/components/Screen';
import { ActivityCard } from '@/components/today/ActivityCard';
import { Coach, type CoachStep } from '@/components/today/Coach';
import { DayTypePill } from '@/components/today/DayTypePill';
import { WeekTiles } from '@/components/today/WeekTiles';
import { MoreToday, type MoreTab } from '@/components/today/MoreToday';
import { QuestsCard } from '@/components/today/QuestsCard';
import { RemindersCard } from '@/components/today/RemindersCard';
import { QuickSkinCard } from '@/components/today/QuickSkinCard';
import { ProgramCard } from '@/components/today/ProgramCard';
import { RestockCard } from '@/components/today/RestockCard';
import { RitualCards } from '@/components/today/RitualCards';
import { SlotSection } from '@/components/today/SlotSection';
import { SunCard } from '@/components/today/SunCard';
import { TodayRing } from '@/components/today/TodayRing';
import { UpNext } from '@/components/today/UpNext';
import { Water } from '@/components/today/Water';
import { useCelebrations } from '@/components/today/useCelebrations';
import { useStore } from '@/data/store';
import type { StepSlot } from '@/db/types';
import { useRewards } from '@/data/useRewards';
import { lowItems, useShelf } from '@/data/useShelf';
import { getKv, setKv } from '@/db/repo';
import { greeting, parseKey, todayKey } from '@/logic/dates';
import { currentSlot, dayInfo, nextUp, streakCalc } from '@/logic/scoring';
import { colors, font, SLOTS } from '@/theme/tokens';
import { locale, tr } from '@/i18n';

/** Re-render every minute and when the app comes back, so greeting, Up next and "today" stay right. */
function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    const sub = AppState.addEventListener('change', (st) => st === 'active' && setNow(new Date()));
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);
  return now;
}

const enter = (i: number) => FadeInDown.duration(380).delay(50 * i);

export default function Today() {
  const s = useStore();
  const now = useClock();
  const { regular, twoCol } = useLayout();
  const t = todayKey();
  const [picked, setPicked] = useState<string | null>(null);
  // One routine open at a time on a phone, so Today stays short. null = all folded.
  const [open, setOpen] = useState<StepSlot | null | undefined>(undefined);
  const rewards = useRewards();
  useCelebrations(rewards, !!s?.config.calm);

  // First-run tour, and "Replay the tour" from Profile.
  const db = useSQLiteContext();
  const [tour, setTour] = useState(false);
  // The tour opens the Quests tab when it talks about quests.
  const [tourTab, setTourTab] = useState<string | undefined>(undefined);
  // Waits for any sheet (Profile) to finish closing first: iOS won't show the tour's overlay
  // while another screen is still sliding away, which is why "Replay the tour" did nothing.
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      let t: ReturnType<typeof setTimeout> | undefined;
      getKv<string>(db, 'tutorial').then((v) => {
        if (!alive || v !== 'pending') return;
        setPicked(null);
        setOpen(undefined);
        scroller.current?.scrollTo({ y: 0, animated: false });
        t = setTimeout(() => alive && setTour(true), 700);
      });
      return () => {
        alive = false;
        if (t) clearTimeout(t);
      };
    }, [db]),
  );
  const scroller = useRef<ScrollViewInstance>(null);
  const scrollY = useRef(0);
  // The scroll offset that shows the very top of the page (iOS adds the status bar as a content inset).
  const topY = useRef<number | null>(null);
  const orbRef = useRef<HostInstance>(null);
  const nextRef = useRef<HostInstance>(null);
  const ritualRef = useRef<HostInstance>(null);
  const questRef = useRef<HostInstance>(null);
  const moreRef = useRef<HostInstance>(null);
  const avatarRef = useRef<HostInstance>(null);

  // A picked day only sticks while it's in the past; after midnight we follow the new today.
  const k = picked && picked < t ? picked : t;
  const isToday = k === t;
  const future = k > t;

  // A tapped reminder opens today with that routine unfolded and the others folded;
  // a day tapped in Progress opens that day.
  const focus = s?.focus;
  const [seenFocus, setSeenFocus] = useState<number | null>(null);
  if (focus && focus.at !== seenFocus) {
    setSeenFocus(focus.at);
    setPicked(focus.day && focus.day < t ? focus.day : null);
    setOpen(focus.slot);
  }

  const lowCount = lowItems(useShelf()).length;
  const streak = useMemo(() => (s ? streakCalc(s.config, s.steps, s.days, t) : null), [s, t]);
  const info = useMemo(() => (s ? dayInfo(k, s.config, s.steps, s.days[k], t) : null), [s, k, t]);

  if (!s || !info || !streak) return <View style={styles.screen} />;
  const { config } = s;

  const cur = currentSlot(now);
  const openSlot = open === undefined ? (isToday ? cur : null) : open;
  const isOpen = (id: StepSlot) => openSlot === id;
  const toggle = (id: StepSlot) => setOpen(openSlot === id ? null : id);
  const waterStep = info.exp.find((x) => x.type === 'water');
  const calm = !!config.calm;
  const dayXP = calm ? undefined : isToday ? rewards?.today : rewards?.byDay[k];

  const hero = (
    <Animated.View entering={enter(0)} style={styles.hero}>
      <View style={styles.top}>
        <View style={styles.titles}>
          <Text style={styles.date}>
            {parseKey(k).toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' })}
          </Text>
          <Text style={styles.greet} accessibilityRole="header" numberOfLines={2}>
            {isToday ? `${greeting(now)}, ${config.name || 'there'}` : tr('That day')}
          </Text>
        </View>
        {!isToday ? (
          <Pressable
            onPress={() => setPicked(null)}
            accessibilityRole="button"
            accessibilityLabel={tr('Back to today')}
            hitSlop={6}
            style={({ pressed }) => [styles.back, pressed && { opacity: 0.7 }]}>
            <Icon name="arrow.uturn.backward" size={16} />
          </Pressable>
        ) : null}
        {isToday ? (
          <Pressable
            onPress={() => router.push('/search')}
            accessibilityRole="button"
            accessibilityLabel={tr('Search')}
            hitSlop={6}
            style={({ pressed }) => [styles.search, pressed && { opacity: 0.7 }]}>
            <Icon name="magnifyingglass" size={17} />
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => router.push('/profile')}
          accessibilityRole="button"
          accessibilityLabel={tr('Profile and settings')}
          hitSlop={6}
          style={({ pressed }) => pressed && { transform: [{ scale: 0.94 }] }}>
          <View ref={avatarRef} collapsable={false} style={styles.avatarRing}>
            <Avatar id={config.look?.outfit} level={rewards?.level.n} size={40} badge={!calm} />
          </View>
        </Pressable>
      </View>
      {/* This week as seven tiles with a ring each; today is the black one. */}
      <View ref={orbRef} collapsable={false} style={styles.strip}>
        <WeekTiles k={k} today={t} onPick={(d) => setPicked(d === t ? null : d)} />
      </View>
    </Animated.View>
  );

  const upNext =
    config.cards?.next !== false ? (
      <Animated.View entering={enter(2)}>
        <View ref={nextRef} collapsable={false}>
          <UpNext k={k} info={info} isToday={isToday} />
        </View>
      </Animated.View>
    ) : null;

  const quests =
    dayXP && info.total ? (
      <View ref={questRef} collapsable={false}>
        <QuestsCard day={dayXP} />
      </View>
    ) : null;
  const sun = isToday && config.cards?.sun !== false ? <SunCard /> : null;
  const water = waterStep ? <Water k={k} step={waterStep} ml={info.water} future={future} /> : null;
  const activity = config.cards?.activity !== false ? <ActivityCard k={k} future={future} /> : null;
  const restock = isToday && config.cards?.restock !== false && lowCount ? <RestockCard /> : null;
  // The skin question sits right under the rituals in the evening, when skin is washed and easy to
  // judge; the rest of the day it waits at the bottom of the page.
  const night = now.getHours() >= 19 || now.getHours() < 4;
  // Weekly one-tap skin check, from day two (it hides itself once answered for the week).
  const quickSkin = isToday && !tour && config.startedAt < t ? <QuickSkinCard /> : null;
  // A 28-day program you're on: today's aim, under the rituals.
  const program = isToday && !tour && config.program && !config.program.ended ? <ProgramCard /> : null;

  // Everything after the rituals, as tabs over one card on a phone so Today stays short.
  const tabs: MoreTab[] = [
    water && { id: 'water', label: tr('Water'), icon: 'drop.fill', color: colors.health, body: water },
    quests && { id: 'quests', label: tr('Quests'), icon: 'star.fill', color: colors.orchid, body: quests },
    sun && { id: 'sun', label: tr('Sun'), icon: 'sun.max.fill', color: colors.morning, body: sun },
    activity && { id: 'move', label: tr('Activity'), icon: 'figure.run', color: colors.rose, body: activity },
    restock && {
      id: 'restock',
      label: tr('Restock'),
      icon: 'shippingbox.fill',
      color: colors.gold,
      badge: true,
      body: restock,
    },
  ].filter(Boolean) as MoreTab[];

  const routines = (
    <>
      <Animated.View entering={enter(3)} style={styles.sect}>
        <Text style={styles.sectTitle}>{tr('Your rituals')}</Text>
        <View style={styles.sectSide}>
          {!future ? <DayTypePill k={k} info={info} /> : null}
          <Pressable onPress={() => router.navigate('/routine')} accessibilityRole="button" hitSlop={10}>
            <Text style={styles.edit}>{tr('Edit')}</Text>
          </Pressable>
        </View>
      </Animated.View>
      <Animated.View entering={enter(3)}>
        <View ref={ritualRef} collapsable={false}>
          <RitualCards
            info={info}
            isOpen={regular ? () => true : isOpen}
            onOpen={regular ? () => {} : toggle}
            nextSlot={isToday ? nextUp(info, now)?.slot : null}
            dayKey={k}
          />
        </View>
      </Animated.View>
      {[
        ...SLOTS.map((x) => x.id as StepSlot),
        ...(Object.keys(info.extra).filter((id) => info.extra[id].n) as StepSlot[]),
      ]
        .filter((id) => regular || isOpen(id))
        .map((id) => (
          <Animated.View key={id} entering={FadeInDown.duration(260)}>
            <SlotSection
              k={k}
              slotId={id}
              info={info}
              future={future}
              folded={false}
              onToggle={() => (regular ? undefined : toggle(id))}
            />
          </Animated.View>
        ))}
    </>
  );

  // Learn by doing: practise the slide first, then a quick look at where things are and how
  // XP, quests, the league and friends work, as icon chips rather than paragraphs.
  const tourSteps: CoachStep[] = [
    {
      target: nextRef,
      title: tr('Up next'),
      text: tr('Slide to start it step by step, with a timer when a step has one.'),
    },
    {
      target: ritualRef,
      title: tr('Morning, Night, Health'),
      text: tr('Tap one to see its steps. Tap a step to tick it, again to undo.'),
      chips: [
        { icon: 'forward.end', label: tr('Skip: never counts against you'), color: colors.muted },
        { icon: 'airplane', label: tr('Essentials day for busy days'), color: colors.health },
      ],
    },
    {
      target: orbRef,
      title: tr('Today’s glow'),
      text: tr('Fills as you go. 80% and the day counts.'),
      chips: [
        { icon: 'flame.fill', label: tr('Streak'), color: colors.rose },
        { icon: 'shield.fill', label: tr('A shield every 7 days saves a missed day'), color: colors.sage },
      ],
    },
    ...(!regular && tabs.length
      ? [
          {
            target: moreRef,
            title: tr('Water, sun and more'),
            text: tr('Tap or swipe the tabs.'),
            onShow: () => setTourTab(tabs[0]?.id),
          },
        ]
      : []),
    ...(calm
      ? []
      : [
          ...(!regular && tabs.some((x) => x.id === 'quests')
            ? [
                {
                  target: moreRef,
                  title: tr('Daily quests'),
                  text: tr('Three small goals a day, new every morning.'),
                  onShow: () => setTourTab('quests'),
                  chips: [{ icon: 'star.fill' as const, label: tr('+20 XP each'), color: colors.orchid }],
                },
              ]
            : []),
          {
            target: avatarRef,
            round: true,
            title: tr('Level up'),
            text: tr('Your rank shows on your avatar. See it all in Progress › Rewards.'),
            onShow: () => setTourTab(undefined),
            chips: [
              { icon: 'sparkles' as const, label: tr('+10 XP a step'), color: colors.orchid },
              { icon: 'crown.fill' as const, label: tr('Seed → Celestial'), color: colors.gold },
              {
                icon: 'trophy.fill' as const,
                label: tr('Weekly league: you vs your last 4 weeks'),
                color: colors.morning,
              },
              { icon: 'person.2.fill' as const, label: tr('Friends leaderboard: today’s %'), color: colors.health },
            ],
          },
        ]),
    {
      target: avatarRef,
      round: true,
      title: tr('Settings live here'),
      text: tr('Reminders, backup, Friends, Calm mode and this tour.'),
      mood: 'cheer' as const,
    },
  ];

  const endTour = () => {
    setTour(false);
    setTourTab(undefined);
    setKv(db, 'tutorial', 'done');
  };

  return (
    <View style={styles.screen}>
      <Screen
        wide={regular}
        ref={scroller}
        scrollEventThrottle={32}
        onScroll={(e) => {
          scrollY.current = e.nativeEvent.contentOffset.y;
          topY.current = -(e.nativeEvent.contentInset?.top ?? 0);
        }}>
        {tour && isToday ? (
          <Coach steps={tourSteps} scroll={scroller} scrollY={scrollY} topY={topY} onDone={endTour} />
        ) : null}
        {/* Reminders are offered once the app has been useful: after a first tick, or from day two. */}
        {isToday && !tour && config.notify === undefined && (info.n > 0 || config.startedAt < t) ? (
          <RemindersCard />
        ) : null}
        {twoCol ? (
          // iPad: the day in a wide main column, and a side column led by today's ring, like the design.
          <View style={styles.columns}>
            <View style={[styles.col, { flex: 1.6 }]}>
              {hero}
              {upNext}
              {routines}
              {program}
            </View>
            <View style={styles.col}>
              <Animated.View entering={enter(2)}>
                <TodayRing info={info} streak={streak} />
              </Animated.View>
              {sun}
              {restock}
              {water}
              {quests}
              {activity}
              {quickSkin}
            </View>
          </View>
        ) : (
          <>
            {hero}
            {upNext}
            {routines}
            {program}
            {night ? quickSkin : null}
            <Animated.View entering={enter(4)} style={{ marginTop: 6 }}>
              <View ref={moreRef} collapsable={false}>
                <MoreToday tabs={tabs} show={tourTab} />
              </View>
            </Animated.View>
            {night ? null : quickSkin}
          </>
        )}
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    marginRight: 8,
    alignSelf: 'center',
  },
  screen: { flex: 1, backgroundColor: colors.bg },
  columns: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  col: { flex: 1, gap: 14 },
  hero: { gap: 0, paddingTop: 2 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titles: { flex: 1, minWidth: 0 },
  date: { ...font.semibold, fontSize: 14, color: colors.muted },
  greet: { ...font.semibold, fontSize: 32, lineHeight: 38, letterSpacing: -1, color: colors.text, marginTop: 2 },
  avatarRing: { padding: 2, borderRadius: 999, borderWidth: 2, borderColor: colors.rose },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  strip: { marginTop: 14 },
  sect: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  sectTitle: { ...font.bold, fontSize: 19, letterSpacing: -0.3, color: colors.text },
  sectSide: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  edit: { ...font.semibold, fontSize: 14, color: colors.muted },
});
