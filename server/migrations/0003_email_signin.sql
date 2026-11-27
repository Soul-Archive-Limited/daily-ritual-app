-- Sign in with an email code. email_sub is the lower-cased address for accounts made this way.
ALTER TABLE users ADD COLUMN email_sub TEXT;
CREATE UNIQUE INDEX users_email_sub ON users (email_sub);

-- One pending code per address: only a keyed hash is stored, never the code itself.
CREATE TABLE email_codes (
  email TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0,
  sent_at INTEGER NOT NULL
);
