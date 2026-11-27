-- Friends and leaderboard. Only what a friend may see lives here: a name, an avatar id and a few
-- numbers. The routine itself never leaves the docs table. The public identity is the friend code.
CREATE TABLE social_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  avatar TEXT NOT NULL,
  sharing INTEGER NOT NULL DEFAULT 1,
  stats TEXT,
  stats_at INTEGER,
  created_at INTEGER NOT NULL
);

-- One row per pair, stored ordered (a < b) so a pair can only exist once whoever asked first.
-- requested_by is whichever of the two sent the request.
CREATE TABLE friendships (
  a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted')),
  requested_by TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (a, b),
  CHECK (a < b),
  CHECK (requested_by IN (a, b))
) WITHOUT ROWID;

-- The primary key covers lookups by a; this covers lookups by b.
CREATE INDEX idx_friendships_b ON friendships (b);

CREATE TABLE blocks (
  blocker TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (blocker, blocked)
) WITHOUT ROWID;

CREATE INDEX idx_blocks_blocked ON blocks (blocked);

-- Reports outlive the accounts involved so a moderator can still act on them: deleting an account
-- sets its side to NULL (the link to the person goes, the report stays). reported_name keeps the
-- name as it was when reported, since that name is usually what is being reported.
CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  reporter TEXT REFERENCES users(id) ON DELETE SET NULL,
  reported TEXT REFERENCES users(id) ON DELETE SET NULL,
  reported_name TEXT,
  reason TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
