// Sign in with a 6-digit code sent by email. Codes last 10 minutes, allow 5 tries, and can be
// resent every 30 seconds. Only an HMAC of the code is stored.
import type { Bindings } from './env';

export const CODE_TTL = 10 * 60_000;
export const MAX_TRIES = 5;
export const RESEND_GAP = 30_000;

/** Sends the code. The app passes the real mailer; tests pass one that records it. */
export type Mailer = (env: Bindings, to: string, code: string) => Promise<void>;

export const normEmail = (e: string) => e.trim().toLowerCase();
export const validEmail = (e: string) => e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

export function newCode() {
  // Rejection sampling keeps every code equally likely.
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0] < 4_294_000_000) return String(buf[0] % 1_000_000).padStart(6, '0');
  }
}

async function hashCode(env: Bindings, email: string, code: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(env.SESSION_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`email-code:${email}:${code}`));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** 'sent', or 'wait' if a code went to this address less than 30 seconds ago. */
export async function startEmailCode(env: Bindings, email: string, send: Mailer, now = Date.now()) {
  const db = env.DB;
  const last = await db.prepare('SELECT sent_at FROM email_codes WHERE email = ?').bind(email).first<{ sent_at: number }>();
  if (last && now - last.sent_at < RESEND_GAP) return 'wait' as const;
  const code = newCode();
  await db
    .prepare(
      `INSERT INTO email_codes (email, code_hash, expires_at, tries, sent_at) VALUES (?, ?, ?, 0, ?)
       ON CONFLICT(email) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at,
         tries = 0, sent_at = excluded.sent_at`,
    )
    .bind(email, await hashCode(env, email, code), now + CODE_TTL, now)
    .run();
  await send(env, email, code);
  return 'sent' as const;
}

/** True once, for the right unexpired code; a wrong code uses up a try. */
export async function checkEmailCode(env: Bindings, email: string, code: string, now = Date.now()) {
  const db = env.DB;
  const row = await db
    .prepare('SELECT code_hash, expires_at, tries FROM email_codes WHERE email = ?')
    .bind(email)
    .first<{ code_hash: string; expires_at: number; tries: number }>();
  if (!row || row.expires_at < now || row.tries >= MAX_TRIES || !/^\d{6}$/.test(code)) return false;
  if (!same(await hashCode(env, email, code), row.code_hash)) {
    await db.prepare('UPDATE email_codes SET tries = tries + 1 WHERE email = ?').bind(email).run();
    return false;
  }
  await db.prepare('DELETE FROM email_codes WHERE email = ?').bind(email).run();
  return true;
}

/** The real mailer: Cloudflare Email Service, from the address in EMAIL_FROM. */
export const sendWithCloudflare: Mailer = async (env, to, code) => {
  const text = `Your Daily Ritual code is ${code}\n\nIt works for 10 minutes. If you didn't ask for it, you can ignore this email.`;
  const html = `<div style="font-family:-apple-system,Segoe UI,sans-serif;font-size:16px;color:#121214">
<p>Your Daily Ritual code is</p>
<p style="font-size:32px;font-weight:700;letter-spacing:6px;margin:8px 0">${code}</p>
<p style="color:#55555f">It works for 10 minutes. If you didn't ask for it, you can ignore this email.</p></div>`;
  // No binding until Email Sending is set up: the route answers "email_unavailable".
  const mail = (env as { EMAIL?: { send: (m: unknown) => Promise<unknown> } }).EMAIL;
  if (!mail) throw Object.assign(new Error('email sending is not set up'), { code: 'E_NOT_CONFIGURED' });
  await mail.send({ from: { email: env.EMAIL_FROM, name: 'Daily Ritual' }, to, subject: `${code} is your Daily Ritual code`, text, html });
};
