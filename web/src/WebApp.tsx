import { useEffect, useMemo, useRef, useState } from 'react';

import type { Step } from '@/db/types';
import { parseKey, todayKey } from '@/logic/dates';
import { bmiOf, infoCache, overview, pct, rangeKeys } from '@/logic/progress';
import { goalViews, nextCheck } from '@/logic/goals';
import { quickCheckDue, quickReply, WORD, type Checkin } from '@/skin/model';
import { routineClashes } from '@/logic/clash';
import { readIngredients } from '@/logic/ingredients';
import { compareReads, READ_KEYS, readSummary } from '@/skin/read';
import { SEASON_LABEL, seasonAt, seasonTips } from '@/logic/season';
import { buyLink, shoppingText } from '@/logic/shopping';
import { rankOf, rewardsFor } from '@/logic/rewards';
import { MILES, streakCalc } from '@/logic/scoring';
import { matchProducts, products, shelfState, STATUS_LABEL } from '@/logic/shelf';
import { Packshot } from './Packshot';
import { AppBar, TodayDash, type Section } from './Dash';
import { ritualPhoto, stepPhotoUrl } from './photos';

import { APPLE_SERVICES_ID, GOOGLE_WEB_CLIENT_ID, EMAIL_SIGNIN } from './config';
import { useData } from './data';
import { useDark } from './ThemeToggle';
import { Lune, Medal } from './glow';

const SLOTS = [
  { id: 'am', name: 'Morning', color: 'var(--morning)' },
  { id: 'pm', name: 'Night', color: 'var(--night)' },
  { id: 'health', name: 'Health', color: 'var(--health)' },
] as const;

const RULE: Record<Step['on'], string> = {
  every: 'Every day',
  shampoo: 'Wash days',
  noshampoo: 'No-wash days',
  exfoliate: 'Exfoliation days',
  noexfoliate: 'Non-exfoliation days',
  optional: 'Only if needed',
};

type GlowTab = 'progress' | 'rewards' | 'body';

export function WebApp() {
  const s = useData();
  const [section, setSection] = useState<Section>('today');
  const [glow, setGlow] = useState<GlowTab>('progress');
  if (s.checking) return <div className="wrap app muted">Loading…</div>;
  if (!s.user) return <SignIn />;
  const c = s.data.config;
  // Same order as the app's Glow tab: progress, then rewards (hidden in Calm mode) and body (when on).
  const glowTabs = (
    [
      ['progress', 'Progress'],
      ['rewards', 'Rewards'],
      ['body', 'Body'],
    ] as [GlowTab, string][]
  ).filter(([t]) => (t !== 'rewards' || !c?.calm) && (t !== 'body' || c?.body !== false));
  const g = glowTabs.some(([t]) => t === glow) ? glow : 'progress';
  const initial = (c?.name || s.user.email || '?').trim().charAt(0).toUpperCase();
  return (
    <div className="app2">
      <AppBar
        on={section}
        onPick={setSection}
        right={
          <button className="avatar-btn" onClick={s.signOut} title={s.demo ? 'Leave the demo' : `Sign out${s.user.email ? ` (${s.user.email})` : ''}`}>
            <span className="avatar">{initial}</span>
            <span className="avatar-label">{s.demo ? 'Leave demo' : 'Sign out'}</span>
          </button>
        }
      />
      <div className="app2-body">
        {s.demo ? <div className="notice">This is a demo with sample data. Changes stay in this tab. Get the app to start your own ritual.</div> : null}
        {s.error ? <div className="notice">{s.error}</div> : null}
        {!c && !s.loading ? (
          <div className="card" style={{ marginTop: 18 }}>
            <h2>Nothing synced yet</h2>
            <p className="muted" style={{ marginTop: 6 }}>
              Open Daily Ritual on your iPhone or iPad, go to Profile › Account and sync, and sign in with this same
              account. Your routine and log appear here a moment later.
            </p>
          </div>
        ) : c ? (
          section === 'today' ? (
            <TodayDash quickSkin={c.startedAt < todayKey() ? <QuickSkin /> : null} />
          ) : (
            <div className="page">
              <h1 className="page-title">{section === 'routines' ? 'Routines' : section === 'shelf' ? 'Shelf' : 'Your glow'}</h1>
              {section === 'glow' && glowTabs.length > 1 ? (
                <div className="seg" role="tablist">
                  {glowTabs.map(([t, label]) => (
                    <button key={t} role="tab" aria-selected={g === t} className={g === t ? 'on' : ''} onClick={() => setGlow(t)}>
                      {label}
                    </button>
                  ))}
                </div>
              ) : null}
              {section === 'routines' ? (
                <Routine />
              ) : section === 'shelf' ? (
                <Shelf />
              ) : g === 'rewards' ? (
                <Rewards />
              ) : g === 'body' ? (
                <Body />
              ) : (
                <Progress />
              )}
            </div>
          )
        ) : (
          <p className="muted" style={{ marginTop: 18 }}>
            Loading your data…
          </p>
        )}
      </div>
    </div>
  );
}

declare global {
  interface Window {
    AppleID?: { auth: { init: (o: object) => void; signIn: () => Promise<{ authorization: { id_token: string } }> } };
    google?: {
      accounts: {
        id: {
          initialize: (o: object) => void;
          renderButton: (el: HTMLElement, o: object) => void;
        };
      };
    };
  }
}

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const el = document.createElement('script');
    el.src = src;
    el.async = true;
    el.onload = () => resolve();
    el.onerror = () => reject(new Error(`Couldn’t load ${src}`));
    document.head.appendChild(el);
  });
}

const EMAIL_ERRORS: Record<string, string> = {
  invalid_email: 'That doesn’t look like an email address.',
  wait: 'A code was just sent. Check your inbox (and spam), or try again in a moment.',
  email_unavailable: 'Email sign-in isn’t available right now. Use Apple or Google.',
  invalid_code: 'That code didn’t work. Check it, or send a new one.',
};

/** Email address → 6-digit code by email → signed in. */
function EmailCode() {
  const s = useData();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr(EMAIL_ERRORS[(e as Error).message] ?? 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      className="stack"
      style={{ width: 280, gap: 8 }}
      onSubmit={(e) => {
        e.preventDefault();
        if (!sent) run(async () => { await s.sendCode(email.trim()); setSent(true); });
        else run(() => s.signInWithCode(email.trim(), code.trim()));
      }}>
      {!sent ? (
        <input className="field" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email address" required />
      ) : (
        <>
          <p className="label">We sent a 6-digit code to {email.trim()}. It works for 10 minutes.</p>
          <input className="field" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} aria-label="Code from the email" required />
        </>
      )}
      <button className="btn line" type="submit" disabled={busy || (sent ? code.length !== 6 : !email.includes('@'))}>
        {busy ? 'One moment…' : sent ? 'Sign in' : 'Sign in with email'}
      </button>
      {sent ? (
        <button type="button" className="btn ghost small" onClick={() => { setSent(false); setCode(''); }}>
          Use another email or send a new code
        </button>
      ) : null}
      {err ? <p role="alert" style={{ color: 'var(--empty)' }}>{err}</p> : null}
    </form>
  );
}

function SignIn() {
  const s = useData();
  const google = useRef<HTMLDivElement>(null);
  const [err, setErr] = useState<string | null>(null);
  const dark = useDark();

  useEffect(() => {
    loadScript('https://accounts.google.com/gsi/client')
      .then(() => {
        window.google?.accounts.id.initialize({
          client_id: GOOGLE_WEB_CLIENT_ID,
          callback: (r: { credential: string }) =>
            s.signIn('google', r.credential).catch(() => setErr('Couldn’t sign in with Google. Try again.')),
        });
        if (google.current)
          window.google?.accounts.id.renderButton(google.current, {
            theme: dark ? 'filled_black' : 'outline',
            size: 'large',
            shape: 'pill',
            text: 'signin_with',
            locale: 'en',
            width: 280,
          });
      })
      .catch(() => {});
    loadScript('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js')
      .then(() =>
        window.AppleID?.auth.init({
          clientId: APPLE_SERVICES_ID,
          scope: 'email',
          redirectURI: `${location.origin}/app`,
          usePopup: true,
        }),
      )
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const apple = async () => {
    setErr(null);
    try {
      const r = await window.AppleID!.auth.signIn();
      await s.signIn('apple', r.authorization.id_token);
    } catch (e) {
      const code = (e as { error?: string }).error;
      if (code !== 'popup_closed_by_user' && code !== 'user_cancelled_authorize')
        setErr('Couldn’t sign in with Apple. Try again.');
    }
  };

  return (
    <div className="wrap signin">
      <Lune mood="happy" size={110} id="signin" />
      <h1>
        Welcome <b>back.</b>
      </h1>
      <p className="muted" style={{ marginTop: 8 }}>
        Use the same account you signed in with on your iPhone or iPad. Your routine and log appear here.
      </p>
      <div className="stack">
        <button className="btn" style={{ width: 280 }} onClick={apple}>
          Sign in with Apple
        </button>
        <div ref={google} />
        {EMAIL_SIGNIN ? <EmailCode /> : null}
        {err ? <p style={{ color: 'var(--empty)' }}>{err}</p> : null}
        <p className="label">Skin photos never leave your phone, so they don’t show here.</p>
      </div>
    </div>
  );
}

/** How Lune feels about today (same rules as the app). */
/** Once a week, one tap: how does your skin feel? Saved as the overall skin score, same as the app. */
function QuickSkin() {
  const s = useData();
  const t = todayKey();
  const [said, setSaid] = useState<string | null>(null);
  const [skipped, setSkipped] = useState(() => {
    try {
      return localStorage.getItem('quickSkip');
    } catch {
      return null;
    }
  });
  const list = s.data.checkins as unknown as Checkin[];
  if (!said && !quickCheckDue(list, t, skipped ?? s.data.config?.quickSkip)) return null;
  const answer = (n: number) => {
    setSaid(quickReply(list, n, t));
    s.quickSkin(n);
  };
  return (
    <div className="card">
      <h2>How does your skin feel?</h2>
      <p className="muted" style={{ marginTop: 4 }}>
        {said ? 'Saved to your skin scores.' : 'One tap, once a week.'}
      </p>
      {said ? (
        <p style={{ marginTop: 10 }}>{said}</p>
      ) : (
        <>
          <div className="quick-skin" role="group" aria-label="How your skin feels, 1 to 5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} className="btn ghost" onClick={() => answer(n)} aria-label={`${WORD[n]}, ${n} of 5`}>
                <b>{n}</b>
                <span>{WORD[n]}</span>
              </button>
            ))}
          </div>
          <button
            className="btn ghost small"
            style={{ marginTop: 10 }}
            onClick={() => {
              try {
                localStorage.setItem('quickSkip', t);
              } catch {}
              setSkipped(t);
            }}>
            Not this week
          </button>
        </>
      )}
    </div>
  );
}

function Rewards() {
  const { config, steps, days, checkins } = useData().data;
  const t = todayKey();
  const r = useMemo(
    () =>
      rewardsFor(
        config!,
        steps,
        days,
        checkins.map((x) => x.date),
        t,
      ),
    [config, steps, days, checkins, t],
  );
  const R = 32;
  const C = 2 * Math.PI * R;
  const rank = rankOf(r.level.n);
  const next = rankOf(r.level.n + 1).name;
  const onDark = rank.tier.id === 'celestial';
  const you = r.league.find((w) => w.you)!;
  const above = r.league.find((w) => w.rank === you.rank - 1);
  return (
    <div className="stack">
      <div
        className="dark-card level"
        style={{
          background: `linear-gradient(135deg, ${rank.tier.bg[0]}, ${rank.tier.bg[1]})`,
          color: onDark ? '#FFFFFF' : '#121214',
        }}>
        <div className="lv">
          <svg viewBox="0 0 74 74" width={74} height={74}>
            <defs>
              <linearGradient id="lvg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor={rank.tier.ring[0]} />
                <stop offset="1" stopColor={rank.tier.ring[1]} />
              </linearGradient>
            </defs>
            <circle cx={37} cy={37} r={R} fill="none" stroke="rgba(128,128,128,0.25)" strokeWidth={5} />
            <circle
              cx={37}
              cy={37}
              r={R}
              fill="none"
              stroke="url(#lvg)"
              strokeWidth={5}
              strokeLinecap="round"
              strokeDasharray={`${C * Math.max(0.02, r.level.p)} ${C}`}
              transform="rotate(-90 37 37)"
            />
          </svg>
          <b>{r.level.n}</b>
        </div>
        <div style={{ flex: 1 }}>
          <p style={{ fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', opacity: 0.6, margin: 0 }}>Your rank</p>
          <h3 style={{ fontSize: 26, color: onDark ? rank.tier.ring[0] : rank.tier.ink }}>{rank.name}</h3>
          <p style={{ opacity: 0.75 }}>
            {r.total.toLocaleString('en-GB')} XP · {r.level.to - r.total} to {next}
          </p>
          <div className="goal" style={{ marginTop: 10, maxWidth: 360 }}>
            <i style={{ width: `${r.level.p * 100}%` }} />
          </div>
        </div>
        <Lune mood="happy" size={70} id="lvl" />
      </div>
      <div className="grid">
        <div className="card">
          <h3>Glow league</h3>
          <p className="muted">
            {you.rank === 1
              ? 'This week is your best of the last five. Keep it there.'
              : above
                ? `${above.xp - you.xp + 1} XP to pass ${above.label.toLowerCase()}.`
                : 'You against your own past weeks.'}
          </p>
          <div className="league">
            {r.league.map((w) => (
              <div key={w.week} className={`lrow ${w.you ? 'you' : ''}`}>
                <span className="rk">{w.rank}</span>
                <b>{w.label}</b>
                <span>{w.xp} XP</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="row between">
            <h3>Badges</h3>
            <span className="label">
              {r.badges.filter((b) => b.got).length} of {r.badges.length}
            </span>
          </div>
          <div className="badges">
            {r.badges.map((b) => (
              <div key={b.id} className={b.got ? '' : 'off'} title={b.desc}>
                <Medal badge={b} />
                <b>{b.name}</b>
                <small>{b.got ? b.desc : `${b.have}/${b.need}`}</small>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Progress() {
  const { config, steps, days } = useData().data;
  const t = todayKey();
  const info = useMemo(() => infoCache(config!, steps, days, t), [config, steps, days, t]);
  const keys = useMemo(() => rangeKeys(30, config!.startedAt, t), [config, t]);
  const o = useMemo(() => overview(keys, info, days, config!.startedAt), [keys, info, days, config]);
  const sk = useMemo(() => streakCalc(config!, steps, days, t), [config, steps, days, t]);
  const next = MILES.find((m) => m > sk.cur) ?? sk.cur + 30;

  return (
    <div className="stack">
      <div className="grid">
        <div className="card">
          <div className="label">Last {keys.length} days</div>
          <div className="big" style={{ marginTop: 6 }}>
            {pct(o.avg)}
            <span className="unit">% of steps done</span>
          </div>
          <p className="muted" style={{ marginTop: 6 }}>
            {o.delta == null
              ? 'Not enough earlier history to compare yet.'
              : o.delta > 0
                ? `Up ${o.delta} points from the ${keys.length} days before.`
                : o.delta < 0
                  ? `Down ${Math.abs(o.delta)} points from the ${keys.length} days before.`
                  : 'Same as the period before.'}{' '}
            {o.perfect} perfect {o.perfect === 1 ? 'day' : 'days'}.
          </p>
        </div>
        <div className="card">
          <div className="label">Streak</div>
          <div className="big" style={{ marginTop: 6 }}>
            {sk.cur}
            <span className="unit"> {sk.cur === 1 ? 'day' : 'days'}</span>
          </div>
          <p className="muted" style={{ marginTop: 6 }}>
            {next - sk.cur} to {next} days · best {sk.best} · {sk.shields} of 2 shields
          </p>
        </div>
      </div>
      <div className="card">
        <h2 style={{ fontSize: 20 }}>Each day</h2>
        <div className="bars" aria-label="Share of steps done each day">
          {o.vals.map((v, i) => (
            <span
              key={keys[i]}
              title={`${parseKey(keys[i]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: ${v == null ? 'not logged' : `${pct(v)}%`}`}
              className={v == null ? 'none' : v >= 1 ? 'perfect' : ''}
              style={{ height: `${v == null ? 3 : Math.max(3, v * 100)}%` }}
            />
          ))}
        </div>
      </div>
      <div className="grid">
        {o.slots.map((z) => {
          const sl = SLOTS.find((x) => x.id === z.id)!;
          return (
            <div key={z.id} className="card">
              <div className="head">
                <span className="dot" style={{ background: sl.color }} />
                <h2>{sl.name}</h2>
                <strong>{pct(z.p)}%</strong>
              </div>
              <div className="meter">
                <i style={{ width: `${pct(z.p)}%`, background: sl.color }} />
              </div>
              <p className="label" style={{ marginTop: 10 }}>
                {z.missedMost ? `Missed most: ${z.missedMost[0]} (${z.missedMost[1]}×)` : 'Nothing missed'}
              </p>
            </div>
          );
        })}
      </div>
      <SkinReadCard />
      {o.logged >= 7 && o.top.length ? (
        <div className="card">
          <h2 style={{ fontSize: 20 }}>What you keep missing</h2>
          <ul style={{ margin: '10px 0 0', paddingLeft: 20 }}>
            {o.top.map((m) => (
              <li key={m.step.id}>
                <strong>{m.step.name}</strong>{' '}
                <span className="muted">
                  missed {m.n} of {m.of}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/** Goals and how they're going (answered and changed in the app, every four weeks). */
function Goals() {
  const { steps, config } = useData().data;
  const goals = config!.goals ?? [];
  if (!goals.length) return null;
  const views = goalViews(goals, config!.goalLog ?? {}, steps, todayKey());
  const date = (k: string) => parseKey(k).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return (
    <div className="card">
      <div className="head">
        <h2>Your goals</h2>
      </div>
      <ul className="steps">
        {views.map((v) => (
          <li key={v.goal} className="step" style={{ cursor: 'default' }}>
            <span>
              <div className="name">
                {v.state.reached ? '✓ ' : ''}
                {v.label}
              </div>
              <div className="sub">
                {v.state.reached
                  ? `Reached ${date(v.state.reached)}`
                  : [
                      v.weeks ? `Week ${v.weeks + 1}` : 'New',
                      v.step
                        ? `working on it: ${v.step.name}${v.step.product && v.step.product !== v.step.name ? ` (${v.step.product})` : ''}`
                        : 'nothing in the routine for it yet',
                      v.state.trend ? `last check: ${v.state.trend}` : '',
                      v.due ? 'check-in due in the app' : `next check ${date(nextCheck(v.state))}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
              </div>
            </span>
          </li>
        ))}
      </ul>
      <p className="label" style={{ marginTop: 8 }}>Change goals and answer check-ins in the app. General care tips, not medical advice.</p>
    </div>
  );
}

/** Ingredient clashes and this season's tweaks (changes are made in the app). */
function RoutineNotes() {
  const { steps, config } = useData().data;
  const clashes = routineClashes(steps, !config!.exfoliateMode);
  const season = seasonAt(new Date().getMonth(), null, Intl.DateTimeFormat().resolvedOptions().timeZone);
  const tips = seasonTips(season, steps, { budget: config!.budget, skin: config!.skinType });
  if (!clashes.length && !tips.length) return null;
  return (
    <div className="card">
      {clashes.length ? (
        <>
          <h2>Worth a look</h2>
          <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
            {clashes.map((c) => (
              <li key={`${c.a.id}-${c.b.id}`} style={{ marginTop: 6 }}>
                <b style={{ color: 'var(--gold)' }}>
                  {c.a.name} and {c.b.name}:
                </b>{' '}
                {c.text}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {tips.length ? (
        <>
          <h2 style={clashes.length ? { marginTop: 16 } : undefined}>{SEASON_LABEL[season]}</h2>
          <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
            {tips.map((t) => (
              <li key={t.text} style={{ marginTop: 6 }}>
                {t.text}
                {t.swap ? <span className="muted"> {t.swap.label} in the app.</span> : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

function Routine() {
  const { steps, config } = useData().data;
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return (
    <div className="stack">
      <p className="muted">
        Wash days: {config!.shampooDays.map((d) => wd[d]).join(', ') || 'none'}. Edit your routine in the app.
      </p>
      <Goals />
      <RoutineNotes />
      <div className="grid">
        {[
          ...SLOTS,
          // Extra routines (makeup, nails…) after the daily three, with the days they happen.
          ...(config!.routines ?? []).map((r) => ({
            id: r.id as string,
            name: r.name,
            days:
              (r.days.length && r.days.length < 7 ? r.days.map((d) => wd[d]).join(', ') : 'Every day') +
              (r.every === 2 ? ', every 2 weeks' : r.every === 4 ? ', every 4 weeks' : ''),
          })),
        ].map((sl) => (
          <div key={sl.id} className="card">
            <div className="head">
              <img
                src={
                  sl.id.startsWith('r_')
                    ? stepPhotoUrl(steps.find((x) => x.slot === sl.id) ?? { id: sl.id, name: '', slot: sl.id }, todayKey())
                    : ritualPhoto(sl.id as 'am' | 'pm' | 'health')
                }
                alt=""
                className="routine-cover"
              />
              <h2>{sl.name}</h2>
              {'days' in sl ? <span className="label">{sl.days}</span> : null}
            </div>
            <ul className="steps">
              {steps
                .filter((x) => x.slot === sl.id)
                .map((x, i) => (
                  <li key={x.id} className="step" style={{ cursor: 'default', opacity: x.paused ? 0.5 : 1 }}>
                    <span className="label" style={{ width: 20 }}>
                      {i + 1}
                    </span>
                    <img src={stepPhotoUrl(x, todayKey(), steps)} alt="" className="routine-thumb" />
                    <span>
                      <div className="name">{x.name}</div>
                      <div className="sub">
                        {[
                          x.product,
                          x.type === 'water' ? `${(x.goal || 3000) / 1000} L a day` : RULE[x.on],
                          x.paused ? 'Paused' : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </span>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function Shelf() {
  const { steps, shelf, config, days } = useData().data;
  const [q, setQ] = useState('');
  const all = useMemo(
    () =>
      products(steps, shelf)
        .map((p) => ({ p, st: shelfState(p, shelf[p.id], config!, days) }))
        .sort((a, b) => (a.st.left ?? 999) - (b.st.left ?? 999)),
    [steps, shelf, config, days],
  );
  // Same typo-forgiving search as the app ("cervae" still finds CeraVe).
  const items = q.trim().length >= 2 ? matchProducts(all, q, 50) : all;
  const color = (f: number | null) =>
    f == null ? 'var(--dim)' : f <= 0.15 ? 'var(--empty)' : f <= 0.35 ? 'var(--gold)' : 'var(--sage)';
  const low = all.filter((x) => x.st.status === 'low' || x.st.status === 'empty');
  return (
    <div className="stack">
    {low.length ? <ShoppingList items={low} /> : null}
    <div className="card">
      <h2 style={{ fontSize: 20 }}>What’s running low first</h2>
      <input
        className="field"
        type="search"
        placeholder="Find a product"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="Find a product"
        autoCorrect="off"
        spellCheck={false}
        style={{ marginTop: 10, width: '100%' }}
      />
      {q.trim() && !items.length && all.length ? (
        <p className="muted" style={{ marginTop: 8 }}>Nothing on your shelf matches “{q.trim()}”.</p>
      ) : null}
      {!all.length ? (
        <p className="muted" style={{ marginTop: 8 }}>
          No products yet. Add a product to a step in the iPhone app and it shows up here, with how full it is.
        </p>
      ) : null}
      <p className="label" style={{ marginTop: 8 }}>
        Estimates from how often your routine uses each bottle. Correct them in the app with “How full is it really?”.
      </p>
      <ul className="steps">
        {items.map(({ p, st }) => (
          <li key={p.id} className="step" style={{ cursor: 'default', gap: 14 }}>
            <span className="packshot">
              <Packshot name={p.name} size={46} />
            </span>
            <span style={{ flex: 1 }}>
              <div className="name">{p.name}</div>
              <div className="sub">
                {STATUS_LABEL[st.status]}
                {st.left != null ? ` · about ${st.left} days left` : ''}
              </div>
              <div className="meter" style={{ maxWidth: 260 }}>
                <i style={{ width: `${pct(st.frac ?? 0)}%`, background: color(st.frac) }} />
              </div>
              {shelf[p.id]?.ingredients ? <Ingredients text={shelf[p.id]!.ingredients!} name={p.name} steps={steps} self={p.steps} /> : null}
            </span>
            <strong style={{ color: color(st.frac) }}>{st.frac == null ? '–' : `${pct(st.frac)}%`}</strong>
          </li>
        ))}
      </ul>
    </div>
    </div>
  );
}

/** "What's in it" for a product whose ingredient list was looked up in the app. */
function Ingredients({ text, name, steps, self }: { text: string; name: string; steps: Step[]; self: Step[] }) {
  const r = readIngredients(text, steps, self, name);
  return (
    <details className="ingredients">
      <summary>What’s in it{r.found.length ? `: ${r.found.map((f) => f.name).join(', ')}` : ''}</summary>
      {r.found.map((f) => (
        <p key={f.id} className="sub">
          <strong>{f.name}</strong> · {f.does}
        </p>
      ))}
      {r.flags.map((f) => (
        <p key={f} className="sub" style={{ color: 'var(--gold)' }}>
          {f}
        </p>
      ))}
      {r.fit.map((f) => (
        <p key={f} className="sub">
          {f}
        </p>
      ))}
    </details>
  );
}

/** The phone's latest skin read (measured in the app from a check-in photo), with the change since the one before. */
function SkinReadCard() {
  const { checkins } = useData().data;
  const reads = (checkins as unknown as Checkin[]).filter((c) => c.read);
  if (!reads.length) return null;
  const now = reads[0].read!;
  const prev = reads[1]?.read;
  const ch = compareReads(prev, now);
  return (
    <div className="card">
      <h2 style={{ fontSize: 20 }}>Skin read</h2>
      <p className="label">
        From the {parseKey(reads[0].date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} photo, measured on
        the iPhone
      </p>
      {READ_KEYS.map(({ key, name }) => {
        const c = ch.find((x) => x.key === key)!;
        return (
          <div key={key} style={{ marginTop: 10 }}>
            <div className="head" style={{ marginBottom: 4 }}>
              <span style={{ flex: 1 }}>{name}</span>
              {c.better !== null ? (
                <span style={{ color: c.better ? 'var(--sage)' : 'var(--gold)', marginRight: 8 }}>
                  {c.to > c.from ? '+' : '−'}
                  {Math.abs(c.to - c.from)}
                </span>
              ) : null}
              <strong>{now[key]}</strong>
            </div>
            <div className="meter">
              <i style={{ width: `${now[key]}%`, background: 'var(--skin)' }} />
            </div>
          </div>
        );
      })}
      <p className="muted" style={{ marginTop: 12 }}>
        {now.note || readSummary(now, prev)}
      </p>
    </div>
  );
}

/** What to buy soon, with a shopping search for each and the whole list to share or copy. */
function ShoppingList({ items }: { items: { p: { id: string; name: string }; st: { status: string; left: number | null; r?: { buy?: string } } }[] }) {
  const [copied, setCopied] = useState(false);
  const text = shoppingText(items.map((x) => ({ name: x.p.name, left: x.st.left, finished: x.st.status === 'empty' })));
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      }
    } catch {
      // Closed the share sheet: nothing to do.
    }
  };
  return (
    <div className="card">
      <h2 style={{ fontSize: 20 }}>Shopping list</h2>
      <p className="muted" style={{ marginTop: 4 }}>
        {items.length} running low. “Find” searches shops near you.
      </p>
      <ul className="steps">
        {items.map(({ p, st }) => (
          <li key={p.id} className="step" style={{ cursor: 'default' }}>
            <span style={{ flex: 1 }}>
              <div className="name">{p.name}</div>
              <div className="sub" style={st.status === 'empty' ? { color: 'var(--empty)' } : undefined}>
                {st.status === 'empty' ? 'Probably finished' : `About ${st.left} days left`}
              </div>
            </span>
            <a className="btn small" href={buyLink(p.name, st.r)} target="_blank" rel="noopener noreferrer sponsored">
              Find
            </a>
          </li>
        ))}
      </ul>
      <button className="btn ghost small" style={{ marginTop: 10 }} onClick={share}>
        {copied ? 'Copied' : 'Share list'}
      </button>
    </div>
  );
}

function Body() {
  const s = useData();
  const { weighins, config } = s.data;
  const [kg, setKg] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const last = weighins[weighins.length - 1];
  const bmi = last ? bmiOf(last.kg, config!.heightCm) : null;
  const log = () => {
    const v = Number(kg.replace(',', '.'));
    if (v >= 30 && v <= 250) {
      s.logWeight(v);
      setKg('');
      setErr(null);
    } else setErr('Enter your weight in kilograms, between 30 and 250 (for example 72.4).');
  };
  return (
    <div className="stack">
      <div className="card">
        <div className="label">Latest weigh-in</div>
        <div className="big" style={{ marginTop: 6 }}>
          {last ? last.kg : '–'}
          <span className="unit"> kg</span>
        </div>
        <p className="muted" style={{ marginTop: 6 }}>
          {last
            ? parseKey(last.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
            : 'No weigh-ins yet.'}
          {bmi ? ` · BMI ${bmi.toFixed(1)}` : ''}
        </p>
        <div className="row" style={{ marginTop: 14 }}>
          <input
            className="field"
            inputMode="decimal"
            placeholder="kg"
            value={kg}
            onChange={(e) => {
              setKg(e.target.value);
              setErr(null);
            }}
            onKeyDown={(e) => e.key === 'Enter' && log()}
            aria-label="Weight in kilograms"
            aria-invalid={!!err}
            aria-describedby={err ? 'kg-err' : undefined}
          />
          <button className="btn small" onClick={log} disabled={!kg}>
            Log weight
          </button>
        </div>
        {err ? (
          <p id="kg-err" role="alert" style={{ marginTop: 8, color: 'var(--empty)', fontWeight: 600 }}>
            {err}
          </p>
        ) : null}
        <p className="label" style={{ marginTop: 12 }}>
          BMI is a rough screen from height and weight only. It doesn’t see muscle.
        </p>
      </div>
      {weighins.length ? (
        <div className="card">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Weight</th>
                {config!.heightCm ? <th>BMI</th> : null}
              </tr>
            </thead>
            <tbody>
              {[...weighins].reverse().map((w) => (
                <tr key={w.id}>
                  <td>
                    {parseKey(w.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' })}
                  </td>
                  <td>{w.kg} kg</td>
                  {config!.heightCm ? <td>{bmiOf(w.kg, config!.heightCm)!.toFixed(1)}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
