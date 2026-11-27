import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { useStore } from '@/data/store';
import { useRewards } from '@/data/useRewards';
import { addDays, parseKey, todayKey } from '@/logic/dates';
import { rankOf } from '@/logic/rewards';

import { sunWidgetProps, waterWidgetProps, widgetProps } from './props';

/**
 * Push today's summary to the home-screen widget whenever the log or routine changes, plus fresh
 * days for the next two midnights, so the widget never shows yesterday if the app isn't opened.
 */
export function useWidgetSync() {
  const s = useStore();
  const level = useRewards()?.level.n ?? 1;
  // Coming back to the app (or a tap on a widget while it runs) looks for taps made on the widgets.
  const [wake, setWake] = useState(0);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => st === 'active' && setWake((n) => n + 1));
    let off: (() => void) | undefined;
    import('expo-widgets')
      .then((m) => {
        const l = m.addUserInteractionListener(() => setWake((n) => n + 1));
        off = () => l.remove();
      })
      .catch(() => {});
    return () => {
      sub.remove();
      off?.();
    };
  }, []);
  const applying = useRef(false);
  useEffect(() => {
    if (!s || Platform.OS !== 'ios') return;
    const t = setTimeout(async () => {
      try {
        const { default: TodayWidget } = await import('./TodayWidget');
        const k = todayKey();
        // Ticks and glasses tapped on the widgets since the app last ran: log them once, today only.
        if (!applying.current) {
          applying.current = true;
          try {
            const { default: WaterWidgetQ } = await import('./WaterWidget');
            // The entry the widget is showing now: the latest one that has started.
            const shown = (entries: { date: Date | number | string; props: object }[]) => {
              const now = Date.now();
              const started = entries.filter((e) => new Date(e.date).getTime() <= now);
              const e = started.length ? started[started.length - 1] : entries[0];
              return String((e?.props as { queue?: string } | undefined)?.queue ?? '');
            };
            const queued =
              shown(await TodayWidget.getTimeline().catch(() => [])) + shown(await WaterWidgetQ.getTimeline().catch(() => []));
            const seen = new Set<string>();
            for (const item of queued.split(';')) {
              const [kind, day, val] = item.split(':');
              if (!kind || day !== k) continue;
              if (kind === 't' && val && !seen.has(item)) {
                seen.add(item);
                if (!s.days[k]?.done?.[val]) s.tick(k, val);
              } else if (kind === 'w') {
                s.setWater(k, (s.days[k]?.water ?? 0) + Number(val || 0));
              }
            }
          } finally {
            applying.current = false;
          }
        }
        const rank = rankOf(level).name;
        const at = (n: number) => parseKey(addDays(k, n));
        // Sun and water for today; both refresh whenever the app changes anything.
        const [{ default: SunWidget }, { default: WaterWidget }] = await Promise.all([
          import('./SunWidget'),
          import('./WaterWidget'),
        ]);
        SunWidget.updateTimeline([{ date: new Date(), props: sunWidgetProps(s.sun, s.config.place?.name) }]);
        WaterWidget.updateTimeline([
          { date: new Date(), props: waterWidgetProps(k, s.config, s.steps, s.days) },
          { date: at(1), props: waterWidgetProps(addDays(k, 1), s.config, s.steps, s.days) },
        ]);
        TodayWidget.updateTimeline([
          { date: new Date(), props: widgetProps(k, s.config, s.steps, s.days, rank) },
          { date: at(1), props: widgetProps(addDays(k, 1), s.config, s.steps, s.days, rank) },
          { date: at(2), props: widgetProps(addDays(k, 2), s.config, s.steps, s.days, rank) },
        ]);
      } catch {
        // An older build without the widget extension: nothing to update.
      }
    }, 800);
    return () => clearTimeout(t);
  }, [s, level, wake]);
}
