import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useStore } from '@/data/store';
import { tr } from '@/i18n';
import { todayKey } from '@/logic/dates';

/**
 * dailyritual://water?add=250 — from Siri, Shortcuts or a link: adds water to today, then shows
 * Today. Waits until the day's data has loaded so the glass is added to the right total.
 */
export default function AddWater() {
  const s = useStore();
  const { add } = useLocalSearchParams<{ add?: string }>();
  const done = useRef(false);
  useEffect(() => {
    if (!s || done.current) return;
    done.current = true;
    const ml = Math.max(50, Math.min(2000, Number(add) || 250));
    const k = todayKey();
    s.setWater(k, (s.days[k]?.water ?? 0) + ml);
    s.showToast(tr('+{ml} ml of water', { ml }));
  }, [s, add]);
  return s ? <Redirect href="/" /> : null;
}
