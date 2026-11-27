import { z } from 'zod';

/** Friend codes avoid I, O, 0 and 1 so they can be read out loud. 32 letters, so one byte & 31 is uniform. */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;
const CODE_ATTEMPTS = 5;
/** Accepted friends plus pending requests either way. */
export const MAX_FRIENDS = 100;
/** Requests one person can have waiting, so nobody can be flooded. */
export const MAX_INCOMING = 50;

export const ProfileInput = z.object({
  // Runs of spaces become one before the length check.
  name: z
    .string()
    .transform((s) => s.normalize('NFC').replace(/\s+/g, ' ').trim())
    .pipe(z.string().min(1).max(24)),
  avatar: z.string().regex(/^[a-z0-9-]{1,32}$/),
  sharing: z.boolean(),
});

const count = (max: number) => z.number().int().min(0).max(max);

export const StatsInput = z
  .object({
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    pct: count(100),
    streak: count(10_000),
    level: z.number().int().min(1).max(1000),
    weekXp: count(1_000_000),
    rituals: count(3),
    ritualsTotal: count(3),
  })
  .refine((s) => s.rituals <= s.ritualsTotal, { message: 'rituals must not exceed ritualsTotal', path: ['rituals'] });

/** Codes are typed by hand: case, spaces and dashes don't matter. */
export const Code = z
  .string()
  .max(32)
  .transform((s) => s.replace(/[\s-]/g, '').toUpperCase());

export type Profile = { code: string; name: string; avatar: string; sharing: boolean };
export type Stats = z.output<typeof StatsInput>;

type ProfileRow = { code: string; name: string; avatar: string; sharing: number };

const toProfile = (row: ProfileRow): Profile => ({ code: row.code, name: row.name, avatar: row.avatar, sharing: row.sharing === 1 });

/** The stored pair is ordered so (x, y) and (y, x) are the same row. */
const pair = (x: string, y: string) => (x < y ? [x, y] : [y, x]);

export function newCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (b) => CODE_ALPHABET[b & 31]).join('');
}

export async function getProfile(db: D1Database, userId: string): Promise<Profile | null> {
  const row = await db
    .prepare('SELECT code, name, avatar, sharing FROM social_profiles WHERE user_id = ?')
    .bind(userId)
    .first<ProfileRow>();
  return row ? toProfile(row) : null;
}

/**
 * Creates the profile with a fresh code, or updates name, avatar and sharing (the code never changes).
 * A new code that is already taken fails the UNIQUE constraint, so it simply tries another.
 */
export async function saveProfile(db: D1Database, userId: string, input: z.output<typeof ProfileInput>): Promise<Profile> {
  for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt++) {
    try {
      const row = await db
        .prepare(
          `INSERT INTO social_profiles (user_id, code, name, avatar, sharing, created_at) VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT (user_id) DO UPDATE SET name = excluded.name, avatar = excluded.avatar, sharing = excluded.sharing
           RETURNING code, name, avatar, sharing`,
        )
        .bind(userId, newCode(), input.name, input.avatar, input.sharing ? 1 : 0, Date.now())
        .first<ProfileRow>();
      if (!row) throw new Error('profile upsert returned nothing');
      return toProfile(row);
    } catch (err) {
      if (!String(err).includes('social_profiles.code')) throw err;
    }
  }
  throw new Error('no free friend code');
}

/** False when the user has no profile yet. */
export async function saveStats(db: D1Database, userId: string, stats: Stats): Promise<boolean> {
  const res = await db
    .prepare('UPDATE social_profiles SET stats = ?, stats_at = ? WHERE user_id = ?')
    .bind(JSON.stringify(stats), Date.now(), userId)
    .run();
  return (res.meta.changes ?? 0) > 0;
}

/** The user behind a friend code, or null for an unknown or malformed code. */
export async function userForCode(db: D1Database, code: string): Promise<{ id: string; name: string } | null> {
  if (code.length !== CODE_LENGTH) return null;
  return db.prepare('SELECT user_id AS id, name FROM social_profiles WHERE code = ?').bind(code).first();
}

type FriendRow = {
  status: 'pending' | 'accepted';
  requested_by: string;
  created_at: number;
  code: string;
  name: string;
  avatar: string;
  sharing: number;
  stats: string | null;
  stats_at: number | null;
};

/**
 * Everyone the user is connected to, split into friends and requests each way.
 * Anyone blocked by either side is left out (blocking also deletes the friendship; this is the backstop).
 * Stats appear only for friends who share them.
 */
export async function listFriends(db: D1Database, userId: string) {
  const { results } = await db
    .prepare(
      `SELECT f.status, f.requested_by, f.created_at, p.code, p.name, p.avatar, p.sharing, p.stats, p.stats_at
       FROM friendships f
       JOIN social_profiles p ON p.user_id = CASE WHEN f.a = ?1 THEN f.b ELSE f.a END
       WHERE (f.a = ?1 OR f.b = ?1)
         AND NOT EXISTS (
           SELECT 1 FROM blocks k
           WHERE (k.blocker = ?1 AND k.blocked = p.user_id) OR (k.blocker = p.user_id AND k.blocked = ?1)
         )
       ORDER BY f.created_at DESC`,
    )
    .bind(userId)
    .all<FriendRow>();

  const friends = [];
  const incoming = [];
  const outgoing = [];
  for (const r of results) {
    const who = { code: r.code, name: r.name, avatar: r.avatar };
    if (r.status === 'accepted') {
      const shared = r.sharing === 1 && r.stats !== null;
      friends.push({ ...who, stats: shared ? (JSON.parse(r.stats!) as Stats) : null, statsAt: shared ? r.stats_at : null });
    } else if (r.requested_by === userId) {
      // Until they accept, a request shows only the code you typed, not their name or avatar.
      outgoing.push({ code: r.code, name: '', avatar: '', at: r.created_at });
    } else {
      incoming.push({ ...who, at: r.created_at });
    }
  }
  return { friends, incoming, outgoing };
}

async function isBlocked(db: D1Database, x: string, y: string): Promise<boolean> {
  const row = await db
    .prepare('SELECT 1 AS hit FROM blocks WHERE (blocker = ?1 AND blocked = ?2) OR (blocker = ?2 AND blocked = ?1) LIMIT 1')
    .bind(x, y)
    .first();
  return row !== null;
}

export type RequestResult =
  | { status: 'sent' | 'accepted' | 'already_friends' }
  | { error: 'no_profile' | 'not_found' | 'self' | 'too_many_friends' };

/**
 * Sends a friend request, or accepts it when the other person already asked.
 * A block either way answers not_found, so nobody learns they were blocked.
 * The friend cap is checked in the INSERT itself so two requests at once can't both slip under it.
 */
export async function requestFriend(db: D1Database, userId: string, code: string): Promise<RequestResult> {
  if (!(await getProfile(db, userId))) return { error: 'no_profile' };
  const other = await userForCode(db, code);
  if (!other) return { error: 'not_found' };
  if (other.id === userId) return { error: 'self' };
  if (await isBlocked(db, userId, other.id)) return { error: 'not_found' };

  const [a, b] = pair(userId, other.id);
  const existing = db.prepare('SELECT status, requested_by FROM friendships WHERE a = ? AND b = ?').bind(a, b);

  // Twice at most: if the INSERT loses a race to the other person's request, the second pass accepts it.
  for (let attempt = 0; attempt < 2; attempt++) {
    const row = await existing.first<{ status: string; requested_by: string }>();
    if (row?.status === 'accepted') return { status: 'already_friends' };
    if (row?.requested_by === userId) return { status: 'sent' };
    if (row) {
      await db
        .prepare("UPDATE friendships SET status = 'accepted' WHERE a = ? AND b = ? AND status = 'pending'")
        .bind(a, b)
        .run();
      return { status: 'accepted' };
    }

    const res = await db
      .prepare(
        `INSERT INTO friendships (a, b, status, requested_by, created_at)
         SELECT ?1, ?2, 'pending', ?3, ?4
         WHERE (SELECT COUNT(*) FROM friendships WHERE a = ?3 OR b = ?3) < ?5
           AND (SELECT COUNT(*) FROM friendships
                WHERE (a = ?6 OR b = ?6) AND status = 'pending' AND requested_by != ?6) < ?7
         ON CONFLICT (a, b) DO NOTHING`,
      )
      .bind(a, b, userId, Date.now(), MAX_FRIENDS, other.id, MAX_INCOMING)
      .run();
    if ((res.meta.changes ?? 0) > 0) return { status: 'sent' };
    // Nothing inserted and still no row: the cap stopped it.
    if (!(await existing.first())) return { error: 'too_many_friends' };
  }
  return { status: 'sent' };
}

/** Accepts a pending request the other person sent. False when there is none. */
export async function acceptFriend(db: D1Database, userId: string, otherId: string): Promise<boolean> {
  const [a, b] = pair(userId, otherId);
  const res = await db
    .prepare("UPDATE friendships SET status = 'accepted' WHERE a = ? AND b = ? AND status = 'pending' AND requested_by = ?")
    .bind(a, b, otherId)
    .run();
  return (res.meta.changes ?? 0) > 0;
}

/** Drops a pending request the other person sent. Nothing to decline is fine. */
export async function declineFriend(db: D1Database, userId: string, otherId: string): Promise<void> {
  const [a, b] = pair(userId, otherId);
  await db
    .prepare("DELETE FROM friendships WHERE a = ? AND b = ? AND status = 'pending' AND requested_by = ?")
    .bind(a, b, otherId)
    .run();
}

/** Unfriends, or withdraws/declines a request, whichever exists. */
export async function removeFriend(db: D1Database, userId: string, otherId: string): Promise<void> {
  const [a, b] = pair(userId, otherId);
  await db.prepare('DELETE FROM friendships WHERE a = ? AND b = ?').bind(a, b).run();
}

/** Ends any friendship and blocks, in one transaction. Blocking twice is fine. */
export async function blockUser(db: D1Database, userId: string, otherId: string): Promise<void> {
  const [a, b] = pair(userId, otherId);
  await db.batch([
    db.prepare('DELETE FROM friendships WHERE a = ? AND b = ?').bind(a, b),
    db
      .prepare('INSERT INTO blocks (blocker, blocked, created_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING')
      .bind(userId, otherId, Date.now()),
  ]);
}

/** Stores a report for moderation, with the name as it reads right now. */
export async function reportUser(db: D1Database, userId: string, other: { id: string; name: string }, reason: string) {
  await db
    .prepare('INSERT INTO reports (id, reporter, reported, reported_name, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), userId, other.id, other.name, reason, Date.now())
    .run();
}
