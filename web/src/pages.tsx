import type { ReactNode } from 'react';

import { COMPANY, CONTACT_EMAIL } from './config';
import { useData } from './data';
import { Link } from './router';

export function Footer() {
  const { user } = useData();
  return (
    <footer className="foot">
      <div className="wrap">
        <span className="brand">Daily Ritual</span>
        <span>
          © {new Date().getFullYear()} {COMPANY}
        </span>
        <Link to="/features">Features</Link>
        <Link to="/how">How it works</Link>
        <Link to="/faq">FAQ</Link>
        <Link to="/support">Support</Link>
        <Link to="/privacy">Privacy</Link>
        <Link to="/terms">Terms</Link>
        <Link to="/app">{user && user.id !== 'demo' ? 'Open your ritual' : 'Sign in'}</Link>
      </div>
    </footer>
  );
}

function Prose({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="wrap narrow prose">{children}</div>
      <Footer />
    </>
  );
}

export function Privacy() {
  return (
    <Prose>
      <h1>Privacy policy</h1>
      <p className="muted">Last updated 25 November 2026</p>

      <h2>The short version</h2>
      <p>
        Daily Ritual is made by {COMPANY}. It works without an account and keeps your data on your device. If you choose
        to sign in, we store a copy of your routine and log so it can sync between your devices and this website. We do
        not sell data, show ads or use analytics or tracking.
      </p>

      <h2>What stays on your device</h2>
      <ul>
        <li>Skin check-in photos and product photos. These are never uploaded, not even when you sign in.</li>
        <li>
          The face scan for skin check-ins (and the optional day-one scan) uses the iPhone’s face-tracking camera
          (ARKit) to see which way your head is turned and to draw the face mesh on screen, so it can take the front and
          side photos for you. That face data is used live on the phone, never stored and never sent anywhere; only the
          photos you keep are saved, on your phone. A before-and-after image leaves your phone only if you tap Share
          and choose where it goes.
        </li>
        <li>
          The skin read. When you take a front photo in a check-in, the iPhone measures redness, even tone, marks, shine
          and under-eye shadow in it, on the device. Only those numbers are kept with your check-in (and synced like your
          scores if you sign in); the photo is never sent anywhere.
        </li>
        <li>Your precise location. It is used on the device to show sunrise, sunset and UV for where you are.</li>
        <li>
          Questions you ask Lune, and her answers. They are written by Apple Intelligence on your device and are not
          sent to us or anyone else. Weekly reviews are written on the device too; if you sign in, the finished review
          is synced like the rest of your log (see below).
        </li>
        <li>
          The Apple Watch app, widgets, Live Activities and Siri shortcuts get today’s summary (steps, water, sun) straight
          from the app on your iPhone. Nothing goes through our server for them.
        </li>
      </ul>

      <h2>Apple Health (only if you turn it on)</h2>
      <p>
        If you turn on Apple Health in Profile, the app saves one thing there: your total water for each day, kept equal to
        what you log in Daily Ritual. The app does not read anything from Apple Health. Health data is never sent to us,
        never used for advertising or marketing, and never shared with anyone. You can turn it off in Profile or in the
        Health app at any time.
      </p>

      <h2>What we store if you sign in</h2>
      <ul>
        <li>
          An account id, and the email address Apple or Google shares with us (Apple may give a private relay address).
        </li>
        <li>
          Your settings, routine steps and products, daily log (ticks, skips, water, activity, SPF reapplies and the
          city name for each day), skin check-in scores and notes (not photos), weigh-ins and weekly reviews. Your exact
          location, reminder settings and photos are not synced.
        </li>
      </ul>
      <p>
        This data is stored with Cloudflare (our hosting provider) and is used only to sync your devices. Sign in with
        Apple and Google sign-in are provided by Apple and Google under their own privacy policies.
      </p>

      <h2>Friends (only if you turn it on)</h2>
      <p>
        If you use Friends, we store the display name and avatar you choose, a friend code, who you are friends with,
        and a few numbers you share with them each day: today’s percentage, your streak, your level and this week’s XP.
        Your routine, products, notes and photos are never shared. You can stop sharing, remove friends, block people or
        report a name at any time. Reports are kept so we can act on them.
      </p>

      <h2>Services the app uses</h2>
      <ul>
        <li>Open-Meteo, for today’s UV and sun times. The app sends approximate coordinates, never who you are.</li>
        <li>
          Product search: the words you type and your phone’s country code (for example “IN”) go to our server, which
          looks them up in our product list, and to Open Beauty Facts, an open cosmetics database. Searches are not
          stored or linked to you. Product photos come from Open Beauty Facts, or from shops in our affiliate programmes
          that license their product photos. Shop photos are fetched through our server, so a shop never learns that you
          looked at a product. A photo is saved on your phone only when you pick that product.
        </li>
        <li>
          Speaking instead of typing: when you tap the microphone, Apple’s speech recognition turns your voice into
          text. Apple may process the audio on its servers under its own privacy policy; we never receive the audio,
          only the text stays in the app.
        </li>
        <li>
          Scanning a barcode, or “Find the ingredients” on a product: only the barcode number or the product name goes to
          Open Beauty Facts to get the name, photo and ingredient list. The ingredient check itself happens on the phone.
        </li>
        <li>
          “Buy again” and “Find” open a shop: the one you pick in Profile, or Amazon’s store or a regional shop for the
          region set on your phone (not your location), else a web search. Nothing is sent until you tap. Shop links are
          affiliate links (for example Amazon Associates or Awin). If you buy, the shop may pay us a
          small commission at no extra cost to you. The shop and the affiliate network may set their own cookies under
          their privacy policies. The link carries nothing about you (no account, device or ad identifier), so we can't see
          who bought what: we receive only the shop's commission report.
        </li>
        <li>
          Our server, to guess your city from your internet connection when location is turned off. The address is not
          stored.
        </li>
      </ul>

      <h2>Daily Ritual Plus</h2>
      <p>
        Plus is bought through your Apple account and Apple handles the payment. We never see your card or payment
        details. The app only learns from Apple whether Plus is active, and keeps that on your device. A 28-day program you
        start is saved with your settings like everything else.
      </p>

      <h2>Deleting your data</h2>
      <p>
        In the app, open Profile and tap Delete account. This permanently deletes your account, your friends list and
        everything stored on our server. To remove what is on your iPhone too, tap Erase everything on this iPhone in
        Profile (or delete the app). You can also email us and we will delete it for you.
      </p>

      <h2>Children</h2>
      <p>Daily Ritual is not directed at children under 13.</p>

      <h2>Contact</h2>
      <p>
        {COMPANY}, United Kingdom. Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </Prose>
  );
}

export function Terms() {
  return (
    <Prose>
      <h1>Terms of use</h1>
      <p className="muted">Last updated 25 November 2026</p>

      <h2>Using Daily Ritual</h2>
      <p>
        Daily Ritual is an app from {COMPANY} for keeping a personal skin, hair and health routine. The app and everything
        in its core are free. It is provided as it is, without warranties. The Apple Standard Licensed Application End
        User License Agreement also applies to the iPhone, iPad and Apple Watch app.
      </p>

      <h2>Daily Ritual Plus</h2>
      <p>
        Plus is optional and adds extra themes, app icons, the monthly Glow report and 28-day programs. It is offered as a
        yearly or monthly subscription, or as a one-time Lifetime purchase. Prices are shown in the app in your currency
        before you buy.
      </p>
      <ul>
        <li>
          The yearly and monthly plans can start with a free week. If you don’t cancel before the free week ends, the
          plan starts and is charged to your Apple account.
        </li>
        <li>
          Subscriptions renew automatically at the same length and price unless you turn off auto-renew at least 24 hours
          before the end of the current period. Your Apple account is charged within 24 hours before the renewal.
        </li>
        <li>
          You can manage or cancel a subscription in your iPhone’s Settings › your name › Subscriptions. Cancelling stops
          the next renewal; Plus stays on until the end of the period you paid for.
        </li>
        <li>Refunds are handled by Apple under its own rules (reportaproblem.apple.com).</li>
        <li>Lifetime is paid once and does not renew. Use Restore purchase on the Plus page on a new device.</li>
      </ul>

      <h2>Not medical advice</h2>
      <p>
        The app, Lune’s tips and Ask Lune give general routine guidance only. They are not medical advice and do not
        diagnose or treat anything. For a rash that will not settle, pain, an infection or any change that worries you,
        see a dermatologist or doctor.
      </p>

      <h2>Friends and names</h2>
      <p>
        If you use Friends, you agree to choose a display name that is not offensive, hateful, sexual, threatening or
        misleading, and not to harass anyone. There is no tolerance for objectionable content or abusive users. You can
        block or report anyone from their row in your leaderboard. We review reports within 24 hours and may remove names
        or close accounts that break these rules.
      </p>

      <h2>Your account</h2>
      <p>
        Signing in is optional. You can delete your account at any time in Profile, which removes your data from our
        server.
      </p>

      <h2>Contact</h2>
      <p>
        {COMPANY}, United Kingdom. Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
    </Prose>
  );
}

export function Support() {
  return (
    <Prose>
      <h1>Support</h1>
      <p className="muted">Questions, bugs or ideas? We read everything.</p>

      <h2>Contact</h2>
      <p>
        Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. Include your device and what you were doing, and
        a screenshot if you can.
      </p>

      <h2>Common questions</h2>
      <h3 style={{ marginTop: 14 }}>Do I need an account?</h3>
      <p className="muted">No. Everything works on your device. Signing in only adds backup and sync.</p>
      <h3 style={{ marginTop: 14 }}>How do I move to a new phone?</h3>
      <p className="muted">
        Sign in with the same Apple or Google account on the new phone and your routine and log come back (photos don’t
        sync). Or use Profile › Backup to export one file with everything, skin and product photos included, and
        restore it on the new phone.
      </p>
      <h3 style={{ marginTop: 14 }}>How do I cancel Plus or get it back on a new phone?</h3>
      <p className="muted">
        Cancel in your iPhone’s Settings › your name › Subscriptions; Plus stays on until the period you paid for ends.
        On a new phone, open the Plus page and tap Restore purchase, with the same Apple account.
      </p>
      <h3 style={{ marginTop: 14 }}>Why don’t I see the AI features?</h3>
      <p className="muted">
        They use Apple Intelligence on your device, which needs a supported iPhone or iPad with Apple Intelligence
        turned on in Settings. Everything else works without it.
      </p>
      <h3 style={{ marginTop: 14 }}>How do streaks work?</h3>
      <p className="muted">
        A day counts at 80% of its steps. Every 7 days in a row earns a shield (you can hold 2), which saves the streak
        on a missed day. Skipped steps don’t count against you.
      </p>
      <h3 style={{ marginTop: 14 }}>How do I delete my account?</h3>
      <p className="muted">In the app: Profile › Account and sync › Delete account.</p>
    </Prose>
  );
}
