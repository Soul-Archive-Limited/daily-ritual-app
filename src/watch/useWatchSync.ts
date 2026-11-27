import { useEffect, useRef } from 'react';

import { useStore } from '@/data/store';
import { tr } from '@/i18n';
import { todayKey } from '@/logic/dates';
import { dayInfo, nextUp, streakCalc } from '@/logic/scoring';
import { stepKind } from '@/logic/stepKind';
import { stepSeconds } from '@/logic/timer';
import { sunAdvice } from '@/sun/sun';
import { onWatchAction, sendToWatch, watchLinkAvailable } from '../../modules/watch-link';

const SLOT_NAME = { am: 'Morning', pm: 'Night', health: 'Health' } as const;

/**
 * Keeps the Apple Watch app current: today's share, the routine that's up next with its steps,
 * water and the sun. Words are sent already translated, so the watch speaks the app's language.
 * Taps on the watch (a tick, a glass of water, "Reapplied SPF") come back and are logged here.
 */
export function useWatchSync() {
  const s = useStore();
  const store = useRef(s);
  useEffect(() => {
    store.current = s;
  }, [s]);

  // Taps on the watch.
  useEffect(() => {
    if (!watchLinkAvailable()) return;
    return onWatchAction((a) => {
      const st = store.current;
      if (!st) return;
      const k = todayKey();
      if (a.day && a.day !== k) return; // an old tap from yesterday's screen: ignore
      if (a.action === 'tick') {
        if (!st.days[k]?.done?.[a.id]) st.tick(k, a.id);
      } else if (a.action === 'water') {
        st.setWater(k, (st.days[k]?.water ?? 0) + Math.max(0, Math.min(2000, a.ml)));
      } else if (a.action === 'spf') {
        st.logReapply();
      }
    });
  }, []);

  // Today's summary, a moment after anything changes.
  useEffect(() => {
    if (!s || !watchLinkAvailable()) return;
    const t = setTimeout(() => {
      const k = todayKey();
      const info = dayInfo(k, s.config, s.steps, s.days[k], k);
      const streak = streakCalc(s.config, s.steps, s.days, k);
      const nu = nextUp(info);
      const slot = (nu?.slot ?? 'am') as keyof typeof SLOT_NAME;
      const water = s.steps.find((x) => x.type === 'water');
      const sun = s.sun && s.sun.date === k ? s.sun : null;
      const spfStep = s.steps.find((x) => x.slot === 'am' && /sunscreen|spf/i.test(`${x.name} ${x.product}`));
      const advice = sun ? sunAdvice(sun, spfStep ? (s.days[k]?.done?.[spfStep.id] ?? null) : null, s.days[k]?.spf ?? []) : null;
      sendToWatch({
        day: k,
        p: info.p,
        streak: streak.cur,
        counts: info.p >= 0.8,
        slots: (['am', 'pm', 'health'] as const).map((id) => ({
          id,
          name: tr(SLOT_NAME[id]),
          d: info.slot[id].d,
          n: info.slot[id].n,
        })),
        next: nu
          ? {
              id: nu.step.id,
              name: tr(nu.step.name),
              product: nu.step.product ?? '',
              slot: tr(SLOT_NAME[slot]),
              kind: stepKind(nu.step),
            }
          : null,
        steps: info.exp
          .filter((x) => x.slot === slot && x.type !== 'water')
          .map((x) => ({ id: x.id, name: tr(x.name), done: !!info.done[x.id], secs: stepSeconds(x.note ?? '') })),
        water: water ? { ml: info.water, goal: water.goal || 3000 } : null,
        sun: sun ? { uv: Math.round(sun.peak), line: advice?.line ?? '' } : null,
        words: {
          today: tr('Today'),
          upNext: tr('Up next').toUpperCase(),
          done: tr('Done'),
          allDone: tr('All done for now'),
          water: tr('Water'),
          glass: tr('+250 ml'),
          reapplied: tr('Reapplied SPF'),
          streak: tr('{n}-day streak', { n: streak.cur }),
          openPhone: tr('Open Daily Ritual on your iPhone'),
          timer: tr('Timer'),
        },
      });
    }, 600);
    return () => clearTimeout(t);
  }, [s]);
}
