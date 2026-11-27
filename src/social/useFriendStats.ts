import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo } from 'react';

import { useStore } from '@/data/store';
import { useRewards } from '@/data/useRewards';
import { getKv, setKv } from '@/db/repo';
import { todayKey } from '@/logic/dates';
import { streakCalc } from '@/logic/scoring';
import { useSync } from '@/sync/SyncProvider';

import { getMe, postStats, saveProfile, type FriendStats } from './api';

/** Set once a Friends profile exists on this device, so nothing is sent before someone opts in. */
export const SOCIAL_JOINED = 'social.joined';

/** Today's shareable numbers. */
export function useMyStats(): FriendStats | null {
  const s = useStore();
  const r = useRewards();
  const t = todayKey();
  return useMemo(() => {
    if (!s || !r) return null;
    const info = r.today.info;
    return {
      day: t,
      pct: Math.round(info.p * 100),
      streak: streakCalc(s.config, s.steps, s.days, t).cur,
      level: r.level.n,
      weekXp: r.league.find((w) => w.you)?.xp ?? 0,
      rituals: r.today.rituals.length,
      ritualsTotal: (['am', 'pm', 'health'] as const).filter((id) => info.slot[id].n > 0).length,
    };
  }, [s, r, t]);
}

/** Sends today's numbers to friends a few seconds after they change (only once Friends is set up). */
export function useFriendStats() {
  const db = useSQLiteContext();
  const sync = useSync();
  const stats = useMyStats();
  const session = sync?.session ?? null;
  const key = stats ? JSON.stringify(stats) : '';
  useEffect(() => {
    if (!session || !key) return;
    const id = setTimeout(async () => {
      if (!(await getKv<boolean>(db, SOCIAL_JOINED))) return;
      postStats(session, JSON.parse(key) as FriendStats).catch(() => {});
    }, 4000);
    return () => clearTimeout(id);
  }, [db, session, key]);

  // The avatar friends see is the outfit Lune wears; send it again when it changes.
  const outfit = useStore()?.config.look?.outfit ?? 'none';
  useEffect(() => {
    if (!session) return;
    const id = setTimeout(async () => {
      if (!(await getKv<boolean>(db, SOCIAL_JOINED))) return;
      if ((await getKv<string>(db, 'social.avatar')) === outfit) return;
      try {
        const { profile } = await getMe(session);
        if (profile && profile.avatar !== outfit)
          await saveProfile(session, { name: profile.name, avatar: outfit, sharing: profile.sharing });
        await setKv(db, 'social.avatar', outfit);
      } catch {
        // Offline: try again next time.
      }
    }, 5000);
    return () => clearTimeout(id);
  }, [db, session, outfit]);
}
