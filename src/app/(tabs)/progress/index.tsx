import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { BodyView } from '@/components/progress/Body';
import { MonthView } from '@/components/progress/Month';
import { PlusLinks } from '@/components/PlusLinks';
import { OverviewView } from '@/components/progress/Overview';
import { RewardsView } from '@/components/progress/Rewards';
import { Screen } from '@/components/Screen';
import { TabHeader } from '@/components/TabHeader';
import { Seg, T } from '@/components/ui';
import { useStore } from '@/data/store';
import { useRewards } from '@/data/useRewards';
import { todayKey } from '@/logic/dates';
import { infoCache } from '@/logic/progress';
import { streakCalc } from '@/logic/scoring';
import { colors } from '@/theme/tokens';
import { tr } from '@/i18n';

type View_ = 'rewards' | 'overview' | 'month' | 'body';
const VIEWS: [View_, string][] = [
  ['overview', tr('Overview')],
  ['month', tr('Month')],
  ['rewards', tr('Rewards')],
  ['body', tr('Body')],
];

export default function Progress() {
  const s = useStore();
  const [view, setView] = useState<View_>('overview');
  const rewards = useRewards();
  const t = todayKey();
  const info = useMemo(() => (s ? infoCache(s.config, s.steps, s.days, t) : null), [s, t]);
  const streak = useMemo(() => (s ? streakCalc(s.config, s.steps, s.days, t) : null), [s, t]);
  if (!s || !info || !streak || !rewards) return <View style={styles.screen} />;
  // Calm mode has no rewards; Body only when it's turned on (or was never set, for older setups).
  const views = VIEWS.filter(([v]) => (v !== 'rewards' || !s.config.calm) && (v !== 'body' || s.config.body !== false));
  const shownView = views.some(([v]) => v === view) ? view : 'overview';

  return (
    <Screen wide>
      <TabHeader title={tr('Your glow')} />
      <Animated.View entering={FadeInDown.duration(360)}>
        <Seg options={views} value={shownView} onChange={setView} label={tr('Progress views')} />
      </Animated.View>

      {!s.steps.length && shownView !== 'body' ? (
        <T variant="sub">{tr('Your routine is empty. Add steps on Routine and your progress fills in here.')}</T>
      ) : shownView === 'rewards' ? (
        <RewardsView r={rewards} />
      ) : shownView === 'overview' ? (
        <>
          <OverviewView info={info} today={t} streak={streak} />
          <PlusLinks />
        </>
      ) : shownView === 'month' ? (
        <MonthView info={info} today={t} />
      ) : (
        <BodyView today={t} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
});
