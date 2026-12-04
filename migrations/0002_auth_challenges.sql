CREATE TABLE IF NOT EXISTS auth_challenges (
  challenge_id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL COLLATE NOCASE,
  session_email TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('signup', 'login')),
  role TEXT NOT NULL CHECK (role IN ('user', 'admin', 'super_admin')),
  package TEXT NOT NULL CHECK (package IN ('free', 'package1')),
  code_hash TEXT NOT NULL,
  password_salt TEXT,
  password_hash TEXT,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  consumed_at INTEGER,
  CHECK (
    (purpose = 'signup' AND role = 'user' AND package = 'free'
      AND password_salt IS NOT NULL AND password_hash IS NOT NULL)
    OR
    (purpose = 'login' AND password_salt IS NULL AND password_hash IS NULL)
  )
) STRICT;

CREATE INDEX IF NOT EXISTS auth_challenges_email_purpose_created_at_idx
  ON auth_challenges (email, purpose, created_at DESC);

CREATE TABLE IF NOT EXISTS auth_email_limits (
  email TEXT NOT NULL COLLATE NOCASE,
  purpose TEXT NOT NULL CHECK (purpose IN ('signup', 'login')),
  window_started_at INTEGER NOT NULL,
  last_sent_at INTEGER NOT NULL,
  send_count INTEGER NOT NULL CHECK (send_count BETWEEN 1 AND 5),
  PRIMARY KEY (email, purpose)
) STRICT;

CREATE INDEX IF NOT EXISTS auth_email_limits_window_started_at_idx
  ON auth_email_limits (window_started_at);
