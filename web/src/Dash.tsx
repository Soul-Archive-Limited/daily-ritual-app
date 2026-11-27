import { useMemo, useState, type ReactNode } from 'react';

import { addDays, parseKey, todayKey } from '@/logic/dates';
import { PROGRAM_DAYS, programProgress } from '@/logic/programs';
import { infoCache, pct } from '@/logic/progress';
import { rewardsFor } from '@/logic/rewards';
import { currentSlot, dayInfo, frac, nextUp, streakCalc } from '@/logic/scoring';
import { products, shelfState } from '@/logic/shelf';

import { useData } from './data';
import { Icon, QuestRing } from './glow';
import { ritualPhoto, stepPhotoUrl } from './photos';
import { Link } from './router';
import { ThemeToggle } from './ThemeToggle';

type SlotId = 'am' | 'pm' | 'health';
const SLOTS: { id: SlotId; name: string }[] = [
  { id: 'am', name: 'Morning' },
  { id: 'pm', name: 'Night' },
  { id: 'health', name: 'Health' },
];

export type Section = 'today' | 'routines' | 'shelf' | 'glow';
const SECTIONS: [Section, string][] = [
  ['today', 'Today'],
  ['routines', 'Routines'],
  ['shelf', 'Shelf'],
  ['glow', 'Glow'],
];

/** The aura ring mark used as the logo. */
function Mark({ size = 30 }: { size?: number }) {
  return (
    <span className="mark" style={{ width: size, height: size }} aria-hidden="true">
      <i />
    </span>
  );
}

/** Sticky frosted header: logo, the four sections as pills, theme and account. */
export function AppBar({ on, onPick, right }: { on: Section; onPick: (s: Section) => void; right: ReactNode }) {
  return (
    <header className="appbar">
      <div className="appbar-in">
        <Link className="logo" to="/" aria-label="Daily Ritual home">
          <Mark />
          <span>Daily Ritual</span>
        </Link>
        <nav aria-label="Sections" className="pills">
          {SECTIONS.map(([id, label]) => (
            <button key={id} className={on === id ? 'on' : ''} aria-current={on === id ? 'page' : undefined} onClick={() => onPick(id)}>
              {label}
            </button>
          ))}
        </nav>
        <div className="appbar-right">
          <ThemeToggle />
          {right}
        </div>
      </div>
    </header>
  );
}

/** A progress ring in the aura gradient, with the percentage in the middle. */
function Ring({ p, size = 120 }: { p: number; size?: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={`${pct(p)} percent of today`}>
        <defs>
          <linearGradient id="dash-aura" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#FFB27A" />
            <stop offset="0.5" stopColor="#EC6A9C" />
            <stop offset="1" stopColor="#9B7BF2" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--fill)" strokeWidth="11" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke="url(#dash-aura)"
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(1, p))}
          transform="rotate(-90 60 60)"
          className="ring-arc"
        />
      </svg>
      <span>{pct(p)}%</span>
    </div>
  );
}

/** The bar that fills in the aura gradient. */
function Grow({ p }: { p: number }) {
  return (
    <span className="grow" aria-hidden="true">
      <i style={{ width: `${Math.max(3, Math.min(100, p * 100))}%` }} />
    </span>
  );
}

/**
 * Today on the web, built like the design: the routine that's up next as a big card with its
 * checklist, the three routines as tiles, and a side column with today's ring, the streak, water
 * and anything running low.
 */
export function TodayDash({ quickSkin }: { quickSkin?: ReactNode }) {
  const s = useData();
  const { config, steps, days, checkins, shelf } = s.data;
  const t = todayKey();
  const [k, setK] = useState(t);
  const info = useMemo(() => dayInfo(k, config!, steps, days[k], t), [k, config, steps, days, t]);
  const streak = useMemo(() => streakCalc(config!, steps, days, t), [config, steps, days, t]);
  // A 28-day program started in the app (Plus): today's aim and the 28 days, read from the same log.
  const program = useMemo(() => {
    const st = config!.program;
    if (!st || st.ended) return null;
    const p = programProgress(st, infoCache(config!, steps, days, t), days, t);
    return p && p.day < PROGRAM_DAYS ? p : null;
  }, [config, steps, days, t]);
  const isToday = k === t;
  const nu = isToday ? nextUp(info) : null;
  // Morning, Night, Health, then extra routines happening this day (makeup, nails…).
  const extras = (config!.routines ?? []).filter((r) => info.extra[r.id]?.n).map((r) => ({ id: r.id as string, name: r.name }));
  const all: { id: string; name: string }[] = [...SLOTS, ...extras];
  const [picked, setPicked] = useState<string | null>(null);
  const slot: string =
    picked && all.some((x) => x.id === picked) ? picked : ((nu?.slot as SlotId | undefined) ?? (currentSlot() as SlotId));
  const sl = all.find((x) => x.id === slot)!;
  const z = (slot.startsWith('r_') ? info.extra[slot] : info.slot[slot as SlotId]) ?? { n: 0, d: 0, f: 0 };
  const cover = (id: string) =>
    id.startsWith('r_') ? stepPhotoUrl(info.exp.find((x) => x.slot === id) ?? { id, name: '', slot: id }, k) : ritualPhoto(id as SlotId);
  const list = info.exp.filter((x) => x.slot === slot && x.type !== 'water');
  const nextId = list.find((x) => !info.done[x.id])?.id;
  const water = steps.find((x) => x.type === 'water');
  const r = useMemo(
    () => (config!.calm ? null : rewardsFor(config!, steps, days, checkins.map((x) => x.date), t)),
    [config, steps, days, checkins, t],
  );
  const dx = r ? (r.byDay[k] ?? r.today) : null;
  const low = useMemo(
    () =>
      products(steps, shelf)
        .map((p) => ({ p, st: shelfState(p, shelf[p.id], config!, days) }))
        .filter((x) => x.st.status === 'low' || x.st.status === 'empty')
        .sort((a, b) => (a.st.left ?? 999) - (b.st.left ?? 999)),
    [steps, shelf, config, days],
  );
  const date = parseKey(k).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const hour = new Date().getHours();
  const hello = hour < 5 ? 'Late night' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="dash-page">
      <div className="dash-head">
        <div>
          <div className="dash-date">{date}</div>
          <h1 className="dash-hello">{isToday ? `${hello}, ${config!.name || 'there'}` : 'That day'}</h1>
        </div>
        <div className="pager">
          <button aria-label="Previous day" onClick={() => setK(addDays(k, -1))} disabled={k <= config!.startedAt}>
            ‹
          </button>
          <button className={isToday ? 'on' : ''} onClick={() => setK(t)}>
            Today
          </button>
          <button aria-label="Next day" onClick={() => setK(addDays(k, 1))} disabled={k >= t}>
            ›
          </button>
        </div>
      </div>

      <div className="dash">
        <main className="dash-main">
          <section className="next-card rise" aria-label={`${sl.name} routine`}>
            <img src={cover(slot)} alt="" className="next-photo" />
            <div className="next-body">
              <span className="next-eyebrow">{nu && nu.slot === slot ? 'UP NEXT' : sl.name.toUpperCase()}</span>
              <span className="next-title">{sl.name} ritual</span>
              <span className="next-sub">
                {!z.n
                  ? 'Nothing scheduled this day.'
                  : z.d === z.n
                    ? 'All done. Lovely.'
                    : `${z.d} of ${z.n} steps done · tick here, on your phone or your watch`}
              </span>
              {z.n ? <Grow p={z.d / z.n} /> : null}
              <ol className="checklist">
                {list.map((st) => {
                  const done = !!info.done[st.id];
                  const photo = stepPhotoUrl(st, k, info.exp);
                  return (
                    <li key={st.id} className={`${done ? 'done' : ''} ${st.id === nextId ? 'next' : ''}`}>
                      <button
                        className="tick"
                        role="checkbox"
                        aria-checked={done}
                        aria-label={`${st.name}${done ? ', done' : ''}`}
                        onClick={() => s.tick(k, st.id)}>
                        <span className="circle">{done ? <Icon name="check" size={13} /> : null}</span>
                        {photo ? <img src={photo} alt="" className="thumb" /> : null}
                        <span className="what">
                          <span className="name">{st.name}</span>
                          {st.product ? <span className="sub">{st.product}</span> : null}
                        </span>
                      </button>
                      {!done ? (
                        <button className="skip" onClick={() => s.skip(k, st.id, true)} aria-label={`Skip ${st.name} for this day`}>
                          Skip
                        </button>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
              {info.skipped.filter((x) => x.slot === slot).length ? (
                <div className="skipped">
                  Skipped (doesn’t count against you):{' '}
                  {info.skipped
                    .filter((x) => x.slot === slot)
                    .map((x) => (
                      <button key={x.id} onClick={() => s.skip(k, x.id, false)}>
                        Bring back {x.name}
                      </button>
                    ))}
                </div>
              ) : null}
            </div>
          </section>

          <div className="tiles">
            {all.map((x, i) => {
              const zz = (x.id.startsWith('r_') ? info.extra[x.id] : info.slot[x.id as SlotId]) ?? { n: 0, d: 0, f: 0 };
              const full = zz.n > 0 && zz.d === zz.n;
              return (
                <button
                  key={x.id}
                  className={`tile rise ${slot === x.id ? 'on' : ''}`}
                  style={{ animationDelay: `${80 + i * 60}ms` }}
                  onClick={() => setPicked(x.id)}
                  aria-pressed={slot === x.id}>
                  <img src={cover(x.id)} alt="" />
                  <span>
                    <span className="tile-name">{x.name}</span>
                    <span className="tile-sub">
                      {!zz.n ? 'Nothing today' : full ? 'Done' : `${zz.d} of ${zz.n} · ${nu?.slot === x.id ? 'next' : `${zz.n - zz.d} to do`}`}
                    </span>
                  </span>
                  {full ? (
                    <span className="tile-done">
                      <Icon name="check" size={12} />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {water && info.exp.some((x) => x.type === 'water') ? (
            <section className="panel water">
              <div className="bottle" aria-hidden="true">
                <i style={{ height: `${Math.max(4, frac(water, days[k]) * 100)}%` }} />
              </div>
              <div className="water-body">
                <span className="next-eyebrow" style={{ color: 'var(--health)' }}>
                  WATER
                </span>
                <div>
                  <span className="water-big">{(info.water / 1000).toFixed(1)}</span>
                  <span className="water-of"> of {((water.goal || 3000) / 1000).toFixed(1)} L</span>
                </div>
                <div className="water-btns">
                  {[250, 500, 1000].map((ml) => (
                    <button key={ml} onClick={() => s.setWater(k, info.water + ml)}>
                      +{ml >= 1000 ? '1 L' : `${ml} ml`}
                    </button>
                  ))}
                  <button onClick={() => s.setWater(k, info.water - 250)} disabled={!info.water}>
                    −250
                  </button>
                </div>
              </div>
            </section>
          ) : null}
          {isToday ? quickSkin : null}
        </main>

        <aside className="dash-side">
          <section className="panel ring-card rise">
            <Ring p={info.p} />
            <div>
              <div className="side-title">{streak.cur ? `${streak.cur}-day streak` : 'Start a streak'}</div>
              <div className="side-sub">
                {info.p >= 0.8 ? 'Today counts.' : `${Math.max(1, Math.ceil(info.total * 0.8 - info.n))} more steps and today counts.`}
                {streak.best > streak.cur ? ` Best: ${streak.best} days.` : ''}
              </div>
              {info.flags.shampoo ? <span className="pill-tag">Wash day</span> : null}
              {info.flags.travel ? <span className="pill-tag">Essentials day</span> : null}
            </div>
          </section>

          {program ? (
            <section className="panel program">
              <span className="next-eyebrow" style={{ color: `var(--${program.program.color})` }}>
                {`DAY ${program.day + 1} OF ${PROGRAM_DAYS} · ${program.program.name.toUpperCase()}`}
              </span>
              <div className="side-title">{program.program.aim(program.week)}</div>
              <div className="side-sub">{program.tip}</div>
              <div className="program-dots" aria-label={`Done on ${program.hits} of ${program.judged} days`}>
                {program.cells.map((c, i) => (
                  <i key={i} className={c} style={c === 'hit' || c === 'today' ? { ['--c' as string]: `var(--${program.program.color})` } : undefined} />
                ))}
              </div>
            </section>
          ) : null}

          {dx && info.total ? (
            <section className="panel">
              <div className="side-row">
                <span className="side-title">Daily quests</span>
                <span className="side-sub">
                  {dx.total} / {dx.goal} XP
                </span>
              </div>
              {dx.quests.map((q) => (
                <div key={q.id} className={`quest ${q.done ? 'done' : ''}`}>
                  <QuestRing p={q.p} />
                  <span className="t">{q.title}</span>
                  <span className="xp">+{q.xp}</span>
                </div>
              ))}
            </section>
          ) : null}

          {low.length ? (
            <section className="panel restock">
              <span className="next-eyebrow" style={{ color: 'var(--gold)' }}>
                RESTOCK SOON
              </span>
              {low.slice(0, 3).map(({ p, st }) => (
                <div key={p.id} className="side-row">
                  <span className="side-title" style={{ fontSize: 15 }}>
                    {p.name}
                  </span>
                  <span className="side-sub">{st.left != null ? `~${st.left} days` : 'probably finished'}</span>
                </div>
              ))}
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
