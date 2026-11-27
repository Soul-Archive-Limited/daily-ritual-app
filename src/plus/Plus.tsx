import * as Notifications from 'expo-notifications';
import { useSQLiteContext } from 'expo-sqlite';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert } from 'react-native';

import { getKv, setKv } from '@/db/repo';
import { tr } from '@/i18n';
import { currentTheme } from '@/theme/tokens';
import { setThemeNextLaunch } from '@/theme/useTheme';
import { resetIcon } from './icons';

/**
 * Daily Ritual Plus: optional extras on top of the free app. Everything free stays free.
 * Bought through the App Store (StoreKit 2); nothing goes through our server.
 */
export const PLUS_SUBS = ['com.soularchive.dailyritual.plus.yearly', 'com.soularchive.dailyritual.plus.monthly'];
export const PLUS_LIFETIME = 'com.soularchive.dailyritual.plus.lifetime';
const ALL = [...PLUS_SUBS, PLUS_LIFETIME];

export type PlusProduct = {
  id: string;
  kind: 'yearly' | 'monthly' | 'lifetime';
  /** "¥3,000", in the shopper's own currency */
  price: string;
  /** Price as a number, for "¥250 a month" */
  amount: number;
  currency: string;
  /** Days of free trial, when the App Store offers one */
  trialDays: number;
};

/** Cached on the phone so Plus works offline; re-checked with the App Store at each launch. */
type Saved = { active: boolean; product?: string; until?: number | null };

type PlusCtx = {
  /** Plus is on */
  active: boolean;
  /** What's on sale here, empty until the App Store answers (or if Plus isn't on sale yet) */
  products: PlusProduct[];
  /** Still asking the App Store */
  loading: boolean;
  /** This build can buy at all (an older build updated over the air can't) */
  available: boolean;
  buy: (id: string) => Promise<boolean>;
  restore: () => Promise<boolean>;
  /** Which plan is on, and when it renews or ends (null for lifetime) */
  plan?: { product: string; until: number | null };
  /** Development builds only: switch Plus on or off without buying, to try it out */
  setTesting?: (on: boolean) => Promise<void>;
};

const Ctx = createContext<PlusCtx>({
  active: false,
  products: [],
  loading: false,
  available: false,
  buy: async () => false,
  restore: async () => false,
});
export const usePlus = () => useContext(Ctx);

type IAP = typeof import('expo-iap');
let iap: IAP | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  iap = require('expo-iap') as IAP;
} catch {
  iap = null;
}

type Purchase = Awaited<ReturnType<IAP['getAvailablePurchases']>>[number];

const kindOf = (id: string): PlusProduct['kind'] =>
  id.endsWith('yearly') ? 'yearly' : id.endsWith('monthly') ? 'monthly' : 'lifetime';

/** Days in a StoreKit period like 1 week or 7 days. */
function periodDays(unit?: string | null, count?: string | number | null) {
  const n = Number(count ?? 1) || 1;
  const u = (unit ?? '').toLowerCase();
  return u.startsWith('day') ? n : u.startsWith('week') ? n * 7 : u.startsWith('month') ? n * 30 : u.startsWith('year') ? n * 365 : 0;
}

/** Which of these purchases unlock Plus right now, and until when. */
function entitlement(purchases: Purchase[], now = Date.now()): Saved {
  let best: Saved = { active: false };
  for (const p of purchases) {
    if (!ALL.includes(p.productId)) continue;
    if (p.productId === PLUS_LIFETIME) return { active: true, product: p.productId, until: null };
    const until = 'expirationDateIOS' in p ? (p.expirationDateIOS ?? null) : null;
    if (until != null && until < now) continue;
    if (!best.active || (until ?? Infinity) > (best.until ?? 0)) best = { active: true, product: p.productId, until };
  }
  return best;
}

/** Remind two days before a free trial turns into a paid plan, as the paywall promises. */
async function remindTrialEnd(trialDays: number) {
  if (trialDays < 3) return;
  const at = Date.now() + (trialDays - 2) * 86400e3;
  await Notifications.scheduleNotificationAsync({
    identifier: 'plus-trial-end',
    content: {
      title: tr('Your Plus trial ends in 2 days'),
      body: tr('Keep it and do nothing, or cancel in Settings › Apple Account › Subscriptions.'),
      data: { kind: 'plus' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
  }).catch(() => {});
}

export function PlusProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [saved, setSaved] = useState<Saved>({ active: false });
  const [products, setProducts] = useState<PlusProduct[]>([]);
  const [loading, setLoading] = useState(!!iap);
  const waiting = useRef<((ok: boolean) => void) | null>(null);
  // In a development build, Plus can be switched on for testing; the App Store check then leaves it alone.
  const testing = useRef(false);
  const trial = useRef(0);

  const save = useCallback(
    async (s: Saved) => {
      setSaved(s);
      await setKv(db, 'plus', s);
      // Plus ended: back to a free look and the usual icon.
      if (!s.active) {
        if (currentTheme().plus) setThemeNextLaunch('auto');
        void resetIcon();
      }
    },
    [db],
  );

  /** Asks the App Store what this Apple Account owns. */
  const check = useCallback(async () => {
    if (!iap) return;
    const owned = await iap.getAvailablePurchases({ onlyIncludeActiveItemsIOS: true });
    if (testing.current) return;
    await save(entitlement(owned));
  }, [save]);

  useEffect(() => {
    if (__DEV__) getKv<boolean>(db, 'plus.dev').then((v) => (testing.current = !!v));
    getKv<Saved>(db, 'plus').then((s) => {
      // Trust the cache until the App Store says otherwise (it may be offline), but never past its end.
      if (s?.active && (s.until == null || s.until > Date.now())) setSaved(s);
    });
    if (!iap) return;
    const api = iap;
    let alive = true;
    const bought = api.purchaseUpdatedListener(async (p) => {
      if (!ALL.includes(p.productId)) return;
      await api.finishTransaction({ purchase: p, isConsumable: false }).catch(() => {});
      const ent = entitlement([p]);
      if (ent.active) {
        await save(ent);
        if (trial.current) void remindTrialEnd(trial.current);
      }
      trial.current = 0;
      waiting.current?.(ent.active);
      waiting.current = null;
    });
    const failed = api.purchaseErrorListener((e) => {
      if (e.code !== api.ErrorCode.UserCancelled) Alert.alert(tr('Couldn’t buy Plus'), e.message);
      waiting.current?.(false);
      waiting.current = null;
    });
    (async () => {
      try {
        await api.initConnection();
        const [subs, once] = await Promise.all([
          api.fetchProducts({ skus: PLUS_SUBS, type: 'subs' }).catch(() => []),
          api.fetchProducts({ skus: [PLUS_LIFETIME], type: 'in-app' }).catch(() => []),
        ]);
        const list = [...(subs ?? []), ...(once ?? [])] as unknown as Record<string, unknown>[];
        if (!alive) return;
        setProducts(
          list
            .map((p) => ({
              id: String(p.id),
              kind: kindOf(String(p.id)),
              price: String(p.displayPrice ?? ''),
              amount: Number(p.price ?? 0),
              currency: String(p.currency ?? ''),
              trialDays:
                p.introductoryPricePaymentModeIOS === 'free-trial'
                  ? periodDays(p.introductoryPriceSubscriptionPeriodIOS as string, p.introductoryPriceNumberOfPeriodsIOS as string)
                  : 0,
            }))
            .sort((a, b) => ['yearly', 'monthly', 'lifetime'].indexOf(a.kind) - ['yearly', 'monthly', 'lifetime'].indexOf(b.kind)),
        );
        await check();
      } catch {
        // No App Store here (simulator without StoreKit, or offline): the cached state stands.
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
      bought.remove();
      failed.remove();
    };
  }, [db, check, save]);

  const buy = useCallback(
    async (id: string) => {
      if (!iap) return false;
      trial.current = products.find((p) => p.id === id)?.trialDays ?? 0;
      const done = new Promise<boolean>((resolve) => (waiting.current = resolve));
      try {
        await iap.requestPurchase({
          request: { apple: { sku: id }, google: { skus: [id] } },
          type: id === PLUS_LIFETIME ? 'in-app' : 'subs',
        });
      } catch (e) {
        waiting.current = null;
        Alert.alert(tr('Couldn’t buy Plus'), e instanceof Error ? e.message : String(e));
        return false;
      }
      return done;
    },
    [products],
  );

  const restore = useCallback(async () => {
    if (!iap) return false;
    try {
      await iap.restorePurchases();
      const owned = await iap.getAvailablePurchases({ onlyIncludeActiveItemsIOS: true });
      const ent = entitlement(owned);
      await save(ent);
      return ent.active;
    } catch {
      return false;
    }
  }, [save]);

  const setTesting = useCallback(
    async (on: boolean) => {
      testing.current = on;
      await setKv(db, 'plus.dev', on);
      await save(on ? { active: true, product: 'testing', until: null } : { active: false });
    },
    [db, save],
  );

  // A plan that runs out while the app is open turns off on time; the next App Store check confirms.
  useEffect(() => {
    if (!saved.active || saved.until == null) return;
    const id = setTimeout(() => setSaved({ active: false }), Math.max(0, Math.min(saved.until - Date.now(), 2 ** 31 - 1)));
    return () => clearTimeout(id);
  }, [saved]);

  const active = saved.active;
  return (
    <Ctx.Provider
      value={{
        active,
        products,
        loading,
        available: !!iap,
        buy,
        restore,
        plan: active && saved.product ? { product: saved.product, until: saved.until ?? null } : undefined,
        setTesting: __DEV__ ? setTesting : undefined,
      }}>
      {children}
    </Ctx.Provider>
  );
}
