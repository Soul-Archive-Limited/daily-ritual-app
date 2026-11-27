import { describe, expect, it, vi } from 'vitest';
import { nameAllowed } from '../src/names';
import { MAX_FRIENDS } from '../src/social';
import { call, newUser, testEnv } from './helpers';

type Profile = { code: string; name: string; avatar: string; sharing: boolean };
type Person = { code: string; name: string; avatar: string };
type Friends = {
  friends: (Person & { stats: Record<string, unknown> | null; statsAt: number | null })[];
  incoming: (Person & { at: number })[];
  outgoing: (Person & { at: number })[];
};

const CODE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
const stats = { day: '2026-10-25', pct: 80, streak: 12, level: 4, weekXp: 1250, rituals: 2, ritualsTotal: 3 };

const putProfile = (token: string, json: unknown) => call('/social/profile', { method: 'PUT', bearer: token, json });
const post = (token: string, path: string, json: unknown) => call(`/social/${path}`, { method: 'POST', bearer: token, json });
const error = async (res: Response) => ((await res.json()) as { error: string }).error;

async function friendsOf(token: string) {
  const res = await call('/social/friends', { bearer: token });
  if (res.status !== 200) throw new Error(`friends failed: ${res.status} ${await res.text()}`);
  return (await res.json()) as Friends;
}

/** A signed-in user with a friends profile. */
async function member(name = 'Alex', sharing = true) {
  const user = await newUser();
  const res = await putProfile(user.token, { name, avatar: 'moon-2', sharing });
  if (res.status !== 200) throw new Error(`profile failed: ${res.status} ${await res.text()}`);
  return { ...user, ...((await res.json()) as { profile: Profile }).profile };
}

/** Two members who are friends. */
async function friends() {
  const a = await member('Alex');
  const b = await member('Sam');
  expect(await (await post(a.token, 'request', { code: b.code })).json()).toEqual({ status: 'sent' });
  expect((await post(b.token, 'accept', { code: a.code })).status).toBe(200);
  return { a, b };
}

describe('profile', () => {
  it('starts empty, then creates a profile with a readable 6-character code', async () => {
    const { token } = await newUser();
    expect(await (await call('/social/me', { bearer: token })).json()).toEqual({ profile: null });

    const res = await putProfile(token, { name: '  Devil   K ', avatar: 'sun-1', sharing: true });
    expect(res.status).toBe(200);
    const { profile } = (await res.json()) as { profile: Profile };
    expect(profile).toEqual({ code: expect.stringMatching(CODE), name: 'Devil K', avatar: 'sun-1', sharing: true });
    expect(await (await call('/social/me', { bearer: token })).json()).toEqual({ profile });
  });

  it('updates name, avatar and sharing but keeps the code', async () => {
    const a = await member();
    const res = await putProfile(a.token, { name: 'Alex 🌙', avatar: 'leaf', sharing: false });
    expect(await res.json()).toEqual({ profile: { code: a.code, name: 'Alex 🌙', avatar: 'leaf', sharing: false } });
  });

  it('tries another code when the first is taken', async () => {
    // A user that already owns AAAAAA (all-zero random bytes map to A).
    const owner = crypto.randomUUID();
    await testEnv.DB.batch([
      testEnv.DB.prepare('INSERT INTO users (id, created_at) VALUES (?, 0)').bind(owner),
      testEnv.DB.prepare(
        "INSERT OR IGNORE INTO social_profiles (user_id, code, name, avatar, created_at) VALUES (?, 'AAAAAA', 'X', 'x', 0)",
      ).bind(owner),
    ]);
    const { token } = await newUser();
    const spy = vi.spyOn(crypto, 'getRandomValues').mockImplementationOnce((array) => array);
    try {
      const res = await putProfile(token, { name: 'Late', avatar: 'x', sharing: true });
      expect(res.status).toBe(200);
      const { profile } = (await res.json()) as { profile: Profile };
      expect(profile.code).toMatch(CODE);
      expect(profile.code).not.toBe('AAAAAA');
      expect(spy.mock.calls[0]?.[0]).toHaveLength(6);
    } finally {
      spy.mockRestore();
    }
  });

  it.each([
    ['an empty name', { name: '   ', avatar: 'x', sharing: true }],
    ['a 25-character name', { name: 'x'.repeat(25), avatar: 'x', sharing: true }],
    ['an avatar with capitals', { name: 'A', avatar: 'Moon', sharing: true }],
    ['an over-long avatar', { name: 'A', avatar: 'x'.repeat(33), sharing: true }],
    ['sharing as a string', { name: 'A', avatar: 'x', sharing: 'yes' }],
    ['no sharing', { name: 'A', avatar: 'x' }],
  ])('refuses %s', async (_label, body) => {
    const { token } = await newUser();
    const res = await putProfile(token, body);
    expect(res.status).toBe(400);
    expect(await error(res)).toBe('invalid_request');
  });

  it('needs a session', async () => {
    expect((await call('/social/me')).status).toBe(401);
    expect((await call('/social/friends')).status).toBe(401);
    expect((await call('/social/profile', { method: 'PUT', json: { name: 'A', avatar: 'x', sharing: true } })).status).toBe(401);
  });
});

describe('name filter', () => {
  it.each(['Devil', 'Devil K', 'Cassandra', 'Scunthorpe', 'Hancock', 'Yoshito', 'Dr. Me', 'Zoë', 'Анна', '李小龍', 'Alex 🌙', 'R2-D2'])(
    'allows %s',
    (name) => expect(nameAllowed(name)).toBe(true),
  );

  it.each([
    'fuck',
    'FUCK',
    'f.u.c.k',
    'f u c k',
    'fuuuuck you',
    'fück',
    'xXfuckXx',
    'sh1t',
    'big ass',
    '$lut',
    'n1gger',
    'visit x.com',
    'www.site',
    'https://a',
    'me at site dot com',
    'a@b.co',
    '@devil',
    'he\u202Ell0',
    'tab\u0000',
  ])('refuses %j', (name) => expect(nameAllowed(name)).toBe(false));

  it('answers name_not_allowed and stores nothing', async () => {
    const { token } = await newUser();
    const res = await putProfile(token, { name: 'follow @devil', avatar: 'x', sharing: true });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'name_not_allowed' });
    expect(await (await call('/social/me', { bearer: token })).json()).toEqual({ profile: null });
  });
});

describe('stats', () => {
  it('needs a profile first', async () => {
    const { token } = await newUser();
    const res = await post(token, 'stats', stats);
    expect(res.status).toBe(404);
    expect(await error(res)).toBe('no_profile');
  });

  it('stores the numbers for friends to see', async () => {
    const { a, b } = await friends();
    const before = Date.now();
    expect(await (await post(a.token, 'stats', { ...stats, extra: 'dropped' })).json()).toEqual({ ok: true });
    const [friend] = (await friendsOf(b.token)).friends;
    expect(friend.stats).toEqual(stats);
    expect(friend.statsAt).toBeGreaterThanOrEqual(before);
  });

  it.each([
    ['pct over 100', { ...stats, pct: 101 }],
    ['a fractional pct', { ...stats, pct: 80.5 }],
    ['level 0', { ...stats, level: 0 }],
    ['more rituals than the total', { ...stats, rituals: 3, ritualsTotal: 2 }],
    ['a bad day', { ...stats, day: '25/10/2026' }],
    ['a missing field', { day: '2026-10-25', pct: 80 }],
  ])('refuses %s', async (_label, body) => {
    const a = await member();
    expect((await post(a.token, 'stats', body)).status).toBe(400);
  });

  it('hides stats from friends when sharing is off', async () => {
    const { a, b } = await friends();
    await post(a.token, 'stats', stats);
    await putProfile(a.token, { name: 'Alex', avatar: 'moon-2', sharing: false });
    const [friend] = (await friendsOf(b.token)).friends;
    expect(friend).toEqual({ code: a.code, name: 'Alex', avatar: 'moon-2', stats: null, statsAt: null });

    await putProfile(a.token, { name: 'Alex', avatar: 'moon-2', sharing: true });
    expect((await friendsOf(b.token)).friends[0].stats).toEqual(stats);
  });

  it('a friend who never sent stats shows null', async () => {
    const { b } = await friends();
    expect((await friendsOf(b.token)).friends[0]).toMatchObject({ stats: null, statsAt: null });
  });
});

describe('friend requests', () => {
  it('request, then accept', async () => {
    const a = await member('Alex');
    const b = await member('Sam');
    const before = Date.now();
    expect(await (await post(a.token, 'request', { code: b.code })).json()).toEqual({ status: 'sent' });
    // Asking again changes nothing.
    expect(await (await post(a.token, 'request', { code: b.code })).json()).toEqual({ status: 'sent' });

    const mine = await friendsOf(a.token);
    expect(mine).toEqual({ friends: [], incoming: [], outgoing: [{ code: b.code, name: '', avatar: '', at: expect.any(Number) }] });
    expect(mine.outgoing[0].at).toBeGreaterThanOrEqual(before);
    expect(await friendsOf(b.token)).toEqual({ friends: [], incoming: [{ code: a.code, name: 'Alex', avatar: 'moon-2', at: mine.outgoing[0].at }], outgoing: [] });

    // Only the person asked can accept.
    expect((await post(a.token, 'accept', { code: b.code })).status).toBe(404);
    expect(await (await post(b.token, 'accept', { code: a.code })).json()).toEqual({ ok: true });

    expect((await friendsOf(a.token)).friends).toEqual([{ code: b.code, name: 'Sam', avatar: 'moon-2', stats: null, statsAt: null }]);
    expect((await friendsOf(b.token)).friends.map((f) => f.code)).toEqual([a.code]);
    expect(await (await post(a.token, 'request', { code: b.code })).json()).toEqual({ status: 'already_friends' });
    expect((await post(b.token, 'accept', { code: a.code })).status).toBe(404);
  });

  it('accepts straight away when the other person already asked', async () => {
    const a = await member();
    const b = await member();
    await post(a.token, 'request', { code: b.code });
    expect(await (await post(b.token, 'request', { code: a.code })).json()).toEqual({ status: 'accepted' });
    expect((await friendsOf(a.token)).friends.map((f) => f.code)).toEqual([b.code]);
    expect((await friendsOf(b.token)).friends.map((f) => f.code)).toEqual([a.code]);
  });

  it('takes codes in any case, with spaces or a dash', async () => {
    const a = await member();
    const b = await member();
    const typed = `${b.code.slice(0, 3).toLowerCase()}-${b.code.slice(3)} `;
    expect(await (await post(a.token, 'request', { code: typed })).json()).toEqual({ status: 'sent' });
  });

  it('refuses unknown codes, your own code, and callers without a profile', async () => {
    const a = await member();
    const unknown = await post(a.token, 'request', { code: 'ZZZZZZ' });
    expect(unknown.status).toBe(404);
    expect(await error(unknown)).toBe('not_found');
    expect(await error(await post(a.token, 'request', { code: 'nope' }))).toBe('not_found');

    const self = await post(a.token, 'request', { code: a.code });
    expect(self.status).toBe(400);
    expect(await error(self)).toBe('self');

    const { token } = await newUser();
    const none = await post(token, 'request', { code: a.code });
    expect(none.status).toBe(404);
    expect(await error(none)).toBe('no_profile');

    expect((await post(a.token, 'request', {})).status).toBe(400);
  });

  it('decline drops the request on both sides', async () => {
    const a = await member();
    const b = await member();
    await post(a.token, 'request', { code: b.code });
    // Declining your own outgoing request does nothing (use DELETE /social/friend to withdraw it).
    await post(a.token, 'decline', { code: b.code });
    expect((await friendsOf(b.token)).incoming).toHaveLength(1);

    expect(await (await post(b.token, 'decline', { code: a.code })).json()).toEqual({ ok: true });
    expect(await friendsOf(a.token)).toEqual({ friends: [], incoming: [], outgoing: [] });
    expect(await friendsOf(b.token)).toEqual({ friends: [], incoming: [], outgoing: [] });
    // They can ask again later.
    expect(await (await post(a.token, 'request', { code: b.code })).json()).toEqual({ status: 'sent' });
  });

  it('remove ends a friendship or withdraws a request', async () => {
    const { a, b } = await friends();
    const res = await call(`/social/friend/${b.code}`, { method: 'DELETE', bearer: a.token });
    expect(await res.json()).toEqual({ ok: true });
    expect((await friendsOf(a.token)).friends).toEqual([]);
    expect((await friendsOf(b.token)).friends).toEqual([]);

    await post(a.token, 'request', { code: b.code });
    await call(`/social/friend/${b.code.toLowerCase()}`, { method: 'DELETE', bearer: a.token });
    expect((await friendsOf(b.token)).incoming).toEqual([]);

    // Unknown codes answer the same as real ones, so codes can't be probed.
    expect((await call('/social/friend/ZZZZZZ', { method: 'DELETE', bearer: a.token })).status).toBe(200);
  });

  it(`stops at ${MAX_FRIENDS} friends and requests`, async () => {
    const a = await member();
    const b = await member();
    const db = testEnv.DB;
    const others = Array.from({ length: MAX_FRIENDS }, () => crypto.randomUUID());
    await db.batch([
      ...others.map((id) => db.prepare('INSERT INTO users (id, created_at) VALUES (?, 0)').bind(id)),
      ...others.map((id, i) =>
        db
          .prepare('INSERT INTO friendships (a, b, status, requested_by, created_at) VALUES (?, ?, ?, ?, 0)')
          .bind(...(a.id < id ? [a.id, id] : [id, a.id]), i % 2 ? 'accepted' : 'pending', id),
      ),
    ]);
    const res = await post(a.token, 'request', { code: b.code });
    expect(res.status).toBe(409);
    expect(await error(res)).toBe('too_many_friends');

    // One fewer and it goes through.
    await db.prepare('DELETE FROM friendships WHERE a = ?1 OR b = ?1').bind(others[0]).run();
    expect(await (await post(a.token, 'request', { code: b.code })).json()).toEqual({ status: 'sent' });
  });

  it('never shows user ids or emails', async () => {
    const { a, b } = await friends();
    await post(a.token, 'stats', stats);
    const text = await (await call('/social/friends', { bearer: b.token })).text();
    expect(text).not.toContain(a.id);
    expect(text).not.toContain(b.id);
    expect(text).not.toContain('@');
  });
});

describe('block and report', () => {
  it('block hides both people from each other and stops new requests', async () => {
    const { a, b } = await friends();
    expect(await (await post(b.token, 'block', { code: a.code })).json()).toEqual({ ok: true });
    // Blocking twice is fine.
    expect((await post(b.token, 'block', { code: a.code })).status).toBe(200);

    expect(await friendsOf(a.token)).toEqual({ friends: [], incoming: [], outgoing: [] });
    expect(await friendsOf(b.token)).toEqual({ friends: [], incoming: [], outgoing: [] });

    // The blocked person can't tell they were blocked: the code just looks unknown.
    const again = await post(a.token, 'request', { code: b.code });
    expect(again.status).toBe(404);
    expect(await error(again)).toBe('not_found');
    expect(await error(await post(b.token, 'request', { code: a.code }))).toBe('not_found');
  });

  it('block also drops a pending request', async () => {
    const a = await member();
    const b = await member();
    await post(a.token, 'request', { code: b.code });
    await post(b.token, 'block', { code: a.code });
    expect((await friendsOf(b.token)).incoming).toEqual([]);
    expect((await friendsOf(a.token)).outgoing).toEqual([]);
  });

  it('stores a report with the name as it was', async () => {
    const a = await member('Alex');
    const b = await member('Rude');
    expect(await (await post(a.token, 'report', { code: b.code, reason: ' Offensive name ' })).json()).toEqual({ ok: true });
    const row = await testEnv.DB.prepare('SELECT reporter, reported, reported_name, reason FROM reports WHERE reporter = ?').bind(a.id).first();
    expect(row).toEqual({ reporter: a.id, reported: b.id, reported_name: 'Rude', reason: 'Offensive name' });
  });

  it('refuses a bad report', async () => {
    const a = await member();
    const b = await member();
    expect((await post(a.token, 'report', { code: b.code, reason: '' })).status).toBe(400);
    expect((await post(a.token, 'report', { code: b.code, reason: 'x'.repeat(501) })).status).toBe(400);
    expect((await post(a.token, 'report', { code: 'ZZZZZZ', reason: 'x' })).status).toBe(200);
    expect(await error(await post(a.token, 'report', { code: a.code, reason: 'x' }))).toBe('self');
    expect(await error(await post(a.token, 'block', { code: a.code }))).toBe('self');
  });
});

describe('account deletion', () => {
  it('removes the profile, friendships and blocks, and keeps reports without the person', async () => {
    const { a, b } = await friends();
    const c = await member();
    const d = await member();
    await post(a.token, 'stats', stats);
    await post(a.token, 'block', { code: c.code });
    await post(d.token, 'block', { code: a.code });
    await post(a.token, 'request', { code: d.code });
    await post(c.token, 'report', { code: a.code, reason: 'spam' });
    await post(a.token, 'report', { code: d.code, reason: 'rude' });

    expect((await call('/account', { method: 'DELETE', bearer: a.token })).status).toBe(200);

    const db = testEnv.DB;
    const left = async (sql: string) => (await db.prepare(sql).bind(a.id).first<{ n: number }>())?.n;
    expect(await left('SELECT COUNT(*) AS n FROM social_profiles WHERE user_id = ?1')).toBe(0);
    expect(await left('SELECT COUNT(*) AS n FROM friendships WHERE a = ?1 OR b = ?1')).toBe(0);
    expect(await left('SELECT COUNT(*) AS n FROM blocks WHERE blocker = ?1 OR blocked = ?1')).toBe(0);
    expect(await left('SELECT COUNT(*) AS n FROM reports WHERE reporter = ?1 OR reported = ?1')).toBe(0);

    const kept = await db
      .prepare('SELECT reporter, reported, reason FROM reports WHERE reporter = ? OR reported = ? ORDER BY reason')
      .bind(c.id, d.id)
      .all();
    expect(kept.results).toEqual([
      { reporter: null, reported: d.id, reason: 'rude' },
      { reporter: c.id, reported: null, reason: 'spam' },
    ]);

    expect((await friendsOf(b.token)).friends).toEqual([]);
    expect(await error(await post(b.token, 'request', { code: a.code }))).toBe('not_found');
    // The old token still parses, but the account is gone.
    expect(await (await call('/social/me', { bearer: a.token })).json()).toEqual({ profile: null });
    const res = await putProfile(a.token, { name: 'Back', avatar: 'x', sharing: true });
    expect(res.status).toBe(401);
    expect(await error(res)).toBe('account_deleted');
  });
});
