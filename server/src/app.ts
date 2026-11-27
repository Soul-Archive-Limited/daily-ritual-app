import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import {
  APPLE_ISSUER,
  clearSessionCookie,
  GOOGLE_ISSUERS,
  remoteKeySources,
  requireUser,
  setSessionCookie,
  signSession,
  verifyIdToken,
} from './auth';
import type { AppEnv, KeySources } from './env';
import { clientIp, fail, list, originGuard, rateLimit, requireJson } from './http';
import { proxied, serveImage } from './imageProxy';
import { shops } from './shops';
import { findProducts, productVocab, understand, type FoundRow } from './products';
import { nameAllowed } from './names';
import {
  acceptFriend,
  blockUser,
  Code,
  declineFriend,
  getProfile,
  listFriends,
  ProfileInput,
  removeFriend,
  reportUser,
  requestFriend,
  saveProfile,
  saveStats,
  StatsInput,
  userForCode,
} from './social';
import {
  MAX_PUSH_BYTES,
  MAX_PUSH_DOCS,
  MAX_USER_BYTES,
  MAX_USER_DOCS,
  PAGE_SIZE,
  PushBody,
  pullDocs,
  pushDocs,
  storageUsed,
  toRows,
} from './sync';
import { checkEmailCode, normEmail, sendWithCloudflare, startEmailCode, validEmail, type Mailer } from './emailAuth';
import { deleteUser, getUser, upsertUser, type Provider, type User } from './users';

const byIp = (c: Context<AppEnv>) => `ip:${clientIp(c)}`;
const byUser = (c: Context<AppEnv>) => `user:${c.get('userId')}`;

const token = z.string().min(20).max(8192);
const AppleBody = z.object({ identityToken: token, nonce: z.string().max(512).optional() });
const GoogleBody = z.object({ idToken: token, nonce: z.string().max(512).optional() });
const EmailStart = z.object({ email: z.string().trim().max(254) });
const EmailVerify = z.object({ email: z.string().trim().max(254), code: z.string().trim().max(12) });
const CodeBody = z.object({ code: Code });
const ReportBody = z.object({ code: Code, reason: z.string().trim().min(1).max(500) });
const SyncQuery = z.object({
  since: z.coerce.number().int().nonnegative().default(0),
  limit: z.coerce.number().int().min(1).max(PAGE_SIZE).default(PAGE_SIZE),
});

async function parseJson(c: Context<AppEnv>): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    return fail(c, 400, 'invalid_json');
  }
}

function validate<T extends z.ZodType>(c: Context<AppEnv>, schema: T, raw: unknown): z.output<T> | Response {
  const parsed = schema.safeParse(raw);
  if (parsed.success) return parsed.data;
  const issue = parsed.error.issues[0];
  return fail(c, 400, 'invalid_request', issue ? `${issue.path.join('.') || 'body'}: ${issue.message}` : undefined);
}

async function readJson<T extends z.ZodType>(c: Context<AppEnv>, schema: T): Promise<z.output<T> | Response> {
  const raw = await parseJson(c);
  return raw instanceof Response ? raw : validate(c, schema, raw);
}

/**
 * The other person behind a friend code. Unknown codes are 404 and your own code is 400; with `quiet`,
 * an unknown code just answers ok, so removing, declining, blocking or reporting can't be used to
 * find out which codes exist.
 */
async function otherUser(
  c: Context<AppEnv>,
  code: string,
  quiet = false,
): Promise<{ id: string; name: string } | Response> {
  const other = await userForCode(c.env.DB, code);
  if (!other) return quiet ? c.json({ ok: true }) : fail(c, 404, 'not_found');
  if (other.id === c.get('userId')) return fail(c, 400, 'self');
  return other;
}

const REQUEST_ERRORS = { no_profile: 404, not_found: 404, self: 400, too_many_friends: 409 } as const;

export function createApp(keys: KeySources = remoteKeySources(), mailer: Mailer = sendWithCloudflare) {
  const app = new Hono<AppEnv>();

  app.use('*', originGuard);

  app.get('/health', (c) => c.json({ ok: true }));

  // The world product list, typo-friendly: fixes spelling against the list's own words, then ranks.
  app.get('/products/search', rateLimit('PRODUCT_LIMIT', byIp), async (c) => {
    const q = (c.req.query('q') ?? '').slice(0, 120);
    const country = (c.req.query('country') ?? '').slice(0, 2);
    let rows: FoundRow[] = [];
    let used: string | null = null;
    if (q.trim().length >= 2) {
      const u = await understand(q, productVocab(c.env.DB));
      rows = (await findProducts(c.env.DB, u.words, country, Number(c.req.query('limit')) || 20)).rows;
      if (u.changed) used = u.words.join(' ');
    }
    // Shop photos are served through us, so the phone never contacts the shop to show one.
    const origin = new URL(c.req.url).origin;
    rows = await Promise.all(rows.map(async (r) => ({ ...r, img: await proxied(c.env, origin, r.img) })));
    const meta = await c.env.DB.prepare("SELECT v FROM catalog_meta WHERE k = 'updated'").first<{ v: string }>();
    c.header('Cache-Control', 'public, max-age=3600');
    return c.json({ products: rows, updated: meta?.v ?? null, used });
  });

  app.get('/products/img/:sig', serveImage);

  // Shops people can buy from, per country, with our affiliate tags (the same list for everyone, cached).
  app.get('/products/shops', (c) => {
    c.header('Cache-Control', 'public, max-age=3600');
    return c.json({ shops: shops((c.env as { SHOPS?: string }).SHOPS) });
  });

  app.get('/geo', rateLimit('GEO_LIMIT', byIp), (c) => {
    const cf = c.req.raw.cf as IncomingRequestCfProperties | undefined;
    const num = (v: unknown) => (v === undefined || v === null || v === '' ? null : Number(v));
    c.header('Cache-Control', 'private, no-store');
    return c.json({
      city: cf?.city ?? null,
      region: cf?.region ?? null,
      country: cf?.country ?? null,
      lat: num(cf?.latitude),
      lon: num(cf?.longitude),
      timezone: cf?.timezone ?? null,
    });
  });

  async function startSession(c: Context<AppEnv>, user: User) {
    const session = await signSession(c.env, user.id);
    setSessionCookie(c, session);
    c.header('Cache-Control', 'no-store');
    return c.json({ token: session, user });
  }

  async function signIn(c: Context<AppEnv>, provider: Provider, idToken: string, nonce?: string) {
    const identity = await verifyIdToken(idToken, provider === 'apple' ? keys.apple : keys.google, {
      issuer: provider === 'apple' ? APPLE_ISSUER : GOOGLE_ISSUERS,
      audiences: list(provider === 'apple' ? c.env.APPLE_AUDIENCES : c.env.GOOGLE_AUDIENCES),
      nonce,
    });
    if (!identity) return fail(c, 401, 'invalid_token');
    const user = await upsertUser(c.env.DB, provider, identity);
    return startSession(c, user);
  }

  app.post('/auth/apple', rateLimit('AUTH_LIMIT', byIp), requireJson, async (c) => {
    const body = await readJson(c, AppleBody);
    if (body instanceof Response) return body;
    return signIn(c, 'apple', body.identityToken, body.nonce);
  });

  app.post('/auth/google', rateLimit('AUTH_LIMIT', byIp), requireJson, async (c) => {
    const body = await readJson(c, GoogleBody);
    if (body instanceof Response) return body;
    // TODO(linking): same verified email on Apple and Google stays two users for now (see upsertUser).
    return signIn(c, 'google', body.idToken, body.nonce);
  });

  // Email: send a 6-digit code, then trade the right code for a session. The answer never says whether
  // an account exists for the address.
  app.post('/auth/email/start', rateLimit('AUTH_LIMIT', byIp), requireJson, async (c) => {
    const body = await readJson(c, EmailStart);
    if (body instanceof Response) return body;
    const email = normEmail(body.email);
    if (!validEmail(email)) return fail(c, 400, 'invalid_email', 'That doesn’t look like an email address.');
    try {
      const r = await startEmailCode(c.env, email, mailer);
      return r === 'wait' ? fail(c, 429, 'wait', 'A code was just sent. Check your inbox, or try again in a moment.') : c.json({ ok: true });
    } catch (e) {
      console.error('email code', (e as { code?: string }).code ?? e);
      return fail(c, 503, 'email_unavailable', 'Email sign-in isn’t available right now. Use Apple or Google.');
    }
  });

  app.post('/auth/email/verify', rateLimit('AUTH_LIMIT', byIp), requireJson, async (c) => {
    const body = await readJson(c, EmailVerify);
    if (body instanceof Response) return body;
    const email = normEmail(body.email);
    if (!validEmail(email) || !(await checkEmailCode(c.env, email, body.code)))
      return fail(c, 401, 'invalid_code', 'That code didn’t work. Check it, or send a new one.');
    const user = await upsertUser(c.env.DB, 'email', { sub: email, email });
    return startSession(c, user);
  });

  // The website asks this on load to know whether someone is signed in (cookie session).
  app.get('/me', requireUser, rateLimit('SYNC_LIMIT', byUser), async (c) => {
    const user = await getUser(c.env.DB, c.get('userId'));
    c.header('Cache-Control', 'no-store');
    return user ? c.json({ user }) : fail(c, 401, 'account_deleted');
  });

  app.post('/signout', (c) => {
    clearSessionCookie(c);
    return c.json({ ok: true });
  });

  app.get('/sync', requireUser, rateLimit('SYNC_LIMIT', byUser), async (c) => {
    const query = SyncQuery.safeParse(c.req.query());
    if (!query.success) return fail(c, 400, 'invalid_request', 'since must be a cursor from an earlier sync');
    const json = await pullDocs(c.env.DB, c.get('userId'), query.data.since, query.data.limit);
    return c.body(json, 200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  });

  app.post(
    '/sync',
    requireUser,
    rateLimit('SYNC_LIMIT', byUser),
    requireJson,
    bodyLimit({
      maxSize: MAX_PUSH_BYTES,
      onError: (c) => fail(c, 413, 'too_large', `Body must be at most ${MAX_PUSH_BYTES / 1024} KB`),
    }),
    async (c) => {
      const raw = await parseJson(c);
      if (raw instanceof Response) return raw;
      const count = (raw as { docs?: unknown })?.docs;
      if (Array.isArray(count) && count.length > MAX_PUSH_DOCS) {
        return fail(c, 413, 'too_many_docs', `At most ${MAX_PUSH_DOCS} docs per request`);
      }
      const body = validate(c, PushBody, raw);
      if (body instanceof Response) return body;
      const rows = toRows(body.docs);
      if (!Array.isArray(rows)) return fail(c, 400, 'invalid_doc', `docs.${rows.index}: ${rows.message}`);
      // A cap per account so one account can't fill the database for everyone.
      const used = await storageUsed(c.env.DB, c.get('userId'));
      if (used.docs + rows.length > MAX_USER_DOCS || used.bytes > MAX_USER_BYTES) {
        return fail(c, 413, 'storage_full', 'This account has reached its sync storage limit');
      }
      try {
        return c.json(await pushDocs(c.env.DB, c.get('userId'), rows));
      } catch (err) {
        // The account was deleted while this session token was still valid.
        if (String(err).includes('FOREIGN KEY')) return fail(c, 401, 'account_deleted');
        throw err;
      }
    },
  );

  app.delete('/account', requireUser, rateLimit('SYNC_LIMIT', byUser), async (c) => {
    const deleted = await deleteUser(c.env.DB, c.get('userId'));
    clearSessionCookie(c);
    return deleted ? c.json({ ok: true }) : fail(c, 404, 'not_found');
  });

  // Friends and leaderboard. The public identity is the friend code; user ids and emails never appear.
  app.get('/social/me', requireUser, rateLimit('SYNC_LIMIT', byUser), async (c) => {
    c.header('Cache-Control', 'no-store');
    return c.json({ profile: await getProfile(c.env.DB, c.get('userId')) });
  });

  app.put('/social/profile', requireUser, rateLimit('SYNC_LIMIT', byUser), requireJson, async (c) => {
    const body = await readJson(c, ProfileInput);
    if (body instanceof Response) return body;
    if (!nameAllowed(body.name)) return fail(c, 400, 'name_not_allowed');
    try {
      return c.json({ profile: await saveProfile(c.env.DB, c.get('userId'), body) });
    } catch (err) {
      // The account was deleted while this session token was still valid.
      if (String(err).includes('FOREIGN KEY')) return fail(c, 401, 'account_deleted');
      throw err;
    }
  });

  app.post('/social/stats', requireUser, rateLimit('SYNC_LIMIT', byUser), requireJson, async (c) => {
    const body = await readJson(c, StatsInput);
    if (body instanceof Response) return body;
    return (await saveStats(c.env.DB, c.get('userId'), body)) ? c.json({ ok: true }) : fail(c, 404, 'no_profile');
  });

  app.get('/social/friends', requireUser, rateLimit('SYNC_LIMIT', byUser), async (c) => {
    c.header('Cache-Control', 'no-store');
    return c.json(await listFriends(c.env.DB, c.get('userId')));
  });

  app.post('/social/request', requireUser, rateLimit('SYNC_LIMIT', byUser), requireJson, async (c) => {
    const body = await readJson(c, CodeBody);
    if (body instanceof Response) return body;
    const result = await requestFriend(c.env.DB, c.get('userId'), body.code);
    return 'error' in result ? fail(c, REQUEST_ERRORS[result.error], result.error) : c.json(result);
  });

  app.post('/social/accept', requireUser, rateLimit('SYNC_LIMIT', byUser), requireJson, async (c) => {
    const body = await readJson(c, CodeBody);
    if (body instanceof Response) return body;
    const other = await otherUser(c, body.code);
    if (other instanceof Response) return other;
    return (await acceptFriend(c.env.DB, c.get('userId'), other.id)) ? c.json({ ok: true }) : fail(c, 404, 'not_found');
  });

  app.post('/social/decline', requireUser, rateLimit('SYNC_LIMIT', byUser), requireJson, async (c) => {
    const body = await readJson(c, CodeBody);
    if (body instanceof Response) return body;
    const other = await otherUser(c, body.code, true);
    if (other instanceof Response) return other;
    await declineFriend(c.env.DB, c.get('userId'), other.id);
    return c.json({ ok: true });
  });

  app.delete('/social/friend/:code', requireUser, rateLimit('SYNC_LIMIT', byUser), async (c) => {
    const code = validate(c, Code, c.req.param('code'));
    if (code instanceof Response) return code;
    const other = await otherUser(c, code, true);
    if (other instanceof Response) return other;
    await removeFriend(c.env.DB, c.get('userId'), other.id);
    return c.json({ ok: true });
  });

  app.post('/social/block', requireUser, rateLimit('SYNC_LIMIT', byUser), requireJson, async (c) => {
    const body = await readJson(c, CodeBody);
    if (body instanceof Response) return body;
    const other = await otherUser(c, body.code, true);
    if (other instanceof Response) return other;
    await blockUser(c.env.DB, c.get('userId'), other.id);
    return c.json({ ok: true });
  });

  app.post('/social/report', requireUser, rateLimit('SYNC_LIMIT', byUser), requireJson, async (c) => {
    const body = await readJson(c, ReportBody);
    if (body instanceof Response) return body;
    const other = await otherUser(c, body.code, true);
    if (other instanceof Response) return other;
    await reportUser(c.env.DB, c.get('userId'), other, body.reason);
    return c.json({ ok: true });
  });

  app.notFound((c) => fail(c, 404, 'not_found'));
  app.onError((err, c) => {
    console.error(err);
    return fail(c, 500, 'internal');
  });

  return app;
}
