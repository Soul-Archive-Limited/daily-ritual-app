// The site's other pages: Features in depth, How it works, and FAQ.
import { useState, type ReactNode } from 'react';

import { Icon, Lune, Medal, Orb, WaterBody } from './glow';
import { Phone } from './landing';
import { Footer } from './pages';
import { Link } from './router';
import { useReveal } from './scroll';

function Row({
  flip,
  art,
  eyebrow,
  title,
  children,
}: {
  flip?: boolean;
  art: ReactNode;
  eyebrow: string;
  title: ReactNode;
  children: ReactNode;
}) {
  const ref = useReveal<HTMLDivElement>();
  return (
    <div className={`frow ${flip ? 'flip' : ''}`} ref={ref}>
      <div className="fart">{art}</div>
      <div className="ftext">
        <div className="eyebrow">{eyebrow}</div>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

function PageHead({ thin, bold, lead }: { thin: string; bold: string; lead: string }) {
  return (
    <section className="wrap center phead">
      <h1>
        {thin} <b>{bold}</b>
      </h1>
      <p className="lead">{lead}</p>
    </section>
  );
}

export function FeaturesPage() {
  return (
    <div className="lp">
      <PageHead
        thin="Everything in"
        bold="Daily Ritual."
        lead="One calm place for your skin, hair, body and health habits. Here is all of it, step by step."
      />
      <div className="wrap frows">
        <Row
          eyebrow="Today"
          title={
            <>
              Your day, <b>at a glance.</b>
            </>
          }
          art={<Phone shot="/shots/today.jpg" alt="Today: greeting, this week's rings, Up next and your rituals" />}>
          <p>
            This week's rings fill as you go, Up next shows the very next step with its photo, and Start walks you
            through it step by step, with a timer when a step has one. More than three rituals? They slide sideways.
          </p>
          <ul>
            <li>Morning, night and health rituals, one open at a time</li>
            <li>Skip a step for today without losing your streak</li>
            <li>Wash days, no-wash days and essentials days for travel, illness or busy days</li>
          </ul>
        </Row>
        <Row
          flip
          eyebrow="Water"
          title={
            <>
              Watch yourself <b>fill up.</b>
            </>
          }
          art={
            <div className="fbody">
              <WaterBody p={0.62} health={0.66} size={1.4} />
            </div>
          }>
          <p>
            Water fills a body from the feet up, with moving water. Tap it for a glass. It turns from red to amber to
            green as you get closer to your goal for the day.
          </p>
        </Row>
        <Row
          eyebrow="Lune"
          title={
            <>
              A buddy who <b>never nags.</b>
            </>
          }
          art={
            <div className="lune-trio">
              <Lune mood="happy" size={130} id="f1" />
              <Lune mood="cheer" size={150} id="f2" />
              <Lune mood="sleepy" size={130} id="f3" />
            </div>
          }>
          <p>
            Lune breathes, blinks, waves and jumps when you tick a step. She worries a little when your streak is at
            risk and goes to sleep once your night ritual is done. Tap her and she plays.
          </p>
          <p>
            Ask Lune about your routine, products and log. Answers come from Apple Intelligence on your iPhone, free and
            private. Not medical advice: for anything that worries you, see a dermatologist.
          </p>
        </Row>
        <Row
          flip
          eyebrow="Rewards"
          title={
            <>
              Earn your glow, <b>like a game.</b>
            </>
          }
          art={<Phone shot="/shots/badge.jpg" alt="A new badge: Early bird" />}>
          <ul>
            <li>XP for every step, bonuses for finished rituals and perfect days</li>
            <li>Three daily quests and a daily XP goal</li>
            <li>8 ranks from Seed to Celestial, each with three divisions, and the road keeps going</li>
            <li>Each level unlocks something: outfits for Lune and new orb colours</li>
            <li>24 badges, personal records, and a league against your own past weeks</li>
            <li>Prefer it quiet? Calm mode hides XP, ranks and quests, and keeps your streak and Lune</li>
          </ul>
        </Row>
        <Row
          eyebrow="Celebrations"
          title={
            <>
              Every finish <b>feels good.</b>
            </>
          }
          art={<Phone shot="/shots/celebrate.jpg" alt="Morning ritual done, celebrated" />}>
          <p>
            Finish a ritual, reach a level or earn a badge and the screen fills with aura and confetti. Streaks forgive
            the odd miss: every 7 days in a row earns a shield.
          </p>
        </Row>
        <Row
          flip
          eyebrow="Skin read"
          title={
            <>
              Your skin, <b>read privately.</b>
            </>
          }
          art={<Phone shot="/shots/read.jpg" alt="Skin read: redness, even tone, marks, shine and under-eye shadow" />}>
          <p>
            Each check-in photo is measured on your iPhone: redness, even tone, marks, shine and under-eye shadow. You
            see what changed since last time, and Lune puts it in plain words. The photo never leaves your phone.
          </p>
          <p className="muted">Rough measurements to follow change over time, not a diagnosis.</p>
        </Row>
        <Row
          eyebrow="Scan"
          title={
            <>
              Know what <b>you put on.</b>
            </>
          }
          art={<Phone shot="/shots/scan.jpg" alt="Scan: skin check-in, skin history and add a product" />}>
          <ul>
            <li>Scan a product's barcode to add it, with its photo</li>
            <li>What's in it: the actives in plain words, fragrance and drying alcohol flagged</li>
            <li>How it fits your routine: clashes, two acids at once, no sunscreen yet</li>
            <li>Well-known picks for the same job, cheapest first</li>
          </ul>
        </Row>
        <Row
          flip
          eyebrow="Sun, skin and shelf"
          title={
            <>
              The details, <b>handled.</b>
            </>
          }
          art={
            <div className="fmini">
              <div className="card">
                <Icon name="sun" size={22} />
                <b>Sun and UV</b>
                <p>Live UV where you are, sunrise and sunset, and when to reapply sunscreen.</p>
              </div>
              <div className="card">
                <Icon name="camera" size={22} />
                <b>Skin check-ins</b>
                <p>A Face ID style scan with a live face mesh, scores over time and a before and after. Photos never leave your phone.</p>
              </div>
              <div className="card">
                <Icon name="drop" size={22} />
                <b>Shelf</b>
                <p>
                  Find your exact product with its photo, even with a typo. Each bottle empties a little every time you
                  use it, so you know what to restock.
                </p>
              </div>
              <div className="card">
                <Icon name="sparkles" size={22} />
                <b>Set up in a minute</b>
                <p>Tick what you already do, say it out loud, or let Lune build one from your goals, budget and time.</p>
              </div>
              <div className="card">
                <Icon name="sparkles" size={22} />
                <b>Goals that move with you</b>
                <p>Lune checks in every four weeks. Dandruff gone? It offers a gentler shampoo, only if you tap.</p>
              </div>
              <div className="card">
                <Icon name="check" size={22} />
                <b>New phone, no fuss</b>
                <p>Sign in to bring your routine back, and one backup file brings your photos too.</p>
              </div>
              <div className="card">
                <Orb p={0.8} size={90} label="Week" />
                <b>Progress</b>
                <p>Trends, a month view, weigh-ins and a weekly review.</p>
              </div>
            </div>
          }>
          <p>
            Location and time zone follow your phone, so it works wherever you travel. Reminders arrive in your local
            time, only if that ritual isn’t done.
          </p>
        </Row>
      </div>
      <Footer />
    </div>
  );
}

const STEPS: [string, string, ReactNode][] = [
  [
    'Tell Lune about you',
    'A few quick questions: your name, your skin, your goals (pick several), and what you already do. Type it or just say it.',
    <Lune key="1" size={110} id="h1" />,
  ],
  [
    'Get your starting ritual',
    'New to this? Lune builds one from your goals, budget and time, with example products. Add an optional day-one face scan for your before.',
    <Medal key="2" badge={{ icon: 'sparkles', tone: 'aura', got: true }} size={96} />,
  ],
  [
    'Slide through your day',
    'Up next shows the one thing to do now. Tick steps, sip water, and watch this week’s rings fill.',
    <Orb key="3" p={0.62} size={120} />,
  ],
  [
    'Keep the glow going',
    'XP, quests, levels and badges make it a habit. Lune celebrates with you every step of the way.',
    <Lune key="4" mood="cheer" size={120} id="h4" />,
  ],
];

export function HowPage() {
  return (
    <div className="lp">
      <PageHead thin="How it" bold="works." lead="From first open to a daily habit in four steps. No account needed." />
      <div className="wrap howgrid">
        {STEPS.map(([t, p, art], i) => (
          <div key={t} className="card how">
            <div className="howart">{art}</div>
            <div className="eyebrow">Step {i + 1}</div>
            <h3>{t}</h3>
            <p className="muted">{p}</p>
          </div>
        ))}
      </div>
      <section className="wrap section center">
        <div className="actions" style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <a className="btn" href="/app?demo">
            Try the demo
          </a>
          <Link className="btn line" to="/faq">
            Questions? Read the FAQ
          </Link>
        </div>
      </section>
      <Footer />
    </div>
  );
}

const FAQ: [string, ReactNode][] = [
  [
    'Is Daily Ritual free?',
    'Yes. The whole routine is free, with no ads and no tracking: checklists, reminders, water, sun, shelf, skin check-ins, the skin read, barcode scanning, widgets, the Apple Watch app and Siri.',
  ],
  [
    'What does Plus add?',
    'Daily Ritual Plus is optional: extra themes and app icons, a monthly Glow report and 28-day programs (SPF habit, Calm skin, Barrier reset). It is yearly or monthly with a free week, or a one-time Lifetime. No weekly plans, and you can cancel in two taps in Settings.',
  ],
  [
    'What is the skin read?',
    'When you take a front photo in a skin check-in, your iPhone measures redness, even tone, marks, shine and under-eye shadow, and shows what changed since last time. It all happens on the phone; the photo is never sent anywhere. It tracks change, it does not diagnose.',
  ],
  [
    'Does it work on Apple Watch and iPad?',
    'Yes. The Watch app shows today’s ring, the next step with Done and a timer, your checklist, water and sunscreen, plus a watch face complication. On iPad it has a sidebar and two columns.',
  ],
  [
    'Which languages?',
    'English, Spanish, French, German, Portuguese, Hindi, Japanese, Chinese, Korean, Arabic and Polish, including Siri.',
  ],
  [
    'Do I need an account?',
    'No. Everything works on your phone without one. Sign in with Apple or Google only if you want your routine on your iPad and this website too.',
  ],
  [
    'Where is my data?',
    'On your device. If you sign in, a copy of your settings, routine, products, log, skin scores and notes, weigh-ins and weekly reviews syncs through our server. Skin and product photos never leave your phone. The full privacy policy lists everything.',
  ],
  [
    'How does Ask Lune work, and is it really free?',
    'It uses Apple Intelligence, the model that runs on your iPhone. Nothing is sent to us or anyone else, so it costs nothing. It needs an iPhone 15 Pro or newer with Apple Intelligence turned on.',
  ],
  [
    'How do streaks work?',
    'A day counts when 80% of its steps are done. Every 7 days in a row earns a shield (you can hold 2). Miss a day with a shield and the streak carries on.',
  ],
  [
    'What do levels unlock?',
    'Every few levels unlock something new for Lune, from a pink bow and a spa headband to a flower crown, a golden halo and the Celestial crown, plus new colours for your orb. Prefer it quiet? Calm mode hides XP and ranks.',
  ],
  [
    'I travel a lot. Will it follow me?',
    'Yes. Your city, sun, UV and reminders follow your phone’s location and time zone. For long flights, sick or packed days, set an Essentials day and only your essentials count.',
  ],
  [
    'Is this medical advice?',
    'No. Daily Ritual helps you keep a routine. For anything that worries you about your skin or health, see a dermatologist or doctor.',
  ],
  ['Is it on the App Store?', 'Not yet. The iPhone app is in testing. Until it launches, the web demo shows the main features with sample data.'],
];

export function FaqPage() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="lp">
      <PageHead thin="Questions," bold="answered." lead="Everything people ask about Daily Ritual and Lune." />
      <div className="wrap narrow faq">
        {FAQ.map(([q, a], i) => (
          <div key={q} className={`qa ${open === i ? 'open' : ''}`}>
            <button aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
              {q}
              <span className="pm">{open === i ? '−' : '+'}</span>
            </button>
            {open === i ? <p className="muted">{a}</p> : null}
          </div>
        ))}
        <p className="center muted" style={{ marginTop: 30 }}>
          Still stuck? <Link to="/support">Contact support</Link>.
        </p>
      </div>
      <Footer />
    </div>
  );
}
