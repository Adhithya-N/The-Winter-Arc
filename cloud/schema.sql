-- New cloud tables only. Never run destructive migrations on the local arc.sqlite file.
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS arc_profiles (
    id TEXT PRIMARY KEY NOT NULL,
    revision INTEGER NOT NULL DEFAULT 0 CHECK(revision >= 0),
    write_token TEXT,
    day TEXT,
    settle_at INTEGER,
    part_count INTEGER NOT NULL DEFAULT 0 CHECK(part_count >= 0)
);
CREATE TABLE IF NOT EXISTS arc_state_parts (
    profile_id TEXT NOT NULL REFERENCES arc_profiles(id) ON DELETE CASCADE,
    part INTEGER NOT NULL CHECK(part >= 0),
    payload TEXT NOT NULL,
    PRIMARY KEY(profile_id, part)
);

-- Slots enforce a hard maximum of five accounts, including inactive accounts.
CREATE TABLE IF NOT EXISTS arc_accounts (
    id TEXT PRIMARY KEY NOT NULL,
    slot INTEGER NOT NULL UNIQUE CHECK(typeof(slot)='integer' AND slot BETWEEN 1 AND 5),
    key_hash TEXT NOT NULL UNIQUE CHECK(length(key_hash)=64),
    active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1))
);
CREATE TABLE IF NOT EXISTS arc_sessions (
    token_hash TEXT PRIMARY KEY NOT NULL CHECK(length(token_hash)=64),
    account_id TEXT NOT NULL REFERENCES arc_accounts(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS arc_sessions_account ON arc_sessions(account_id, created_at);
CREATE TABLE IF NOT EXISTS arc_login_limits (
    bucket TEXT PRIMARY KEY NOT NULL,
    window INTEGER NOT NULL,
    attempts INTEGER NOT NULL CHECK(attempts>=1)
);
CREATE INDEX IF NOT EXISTS arc_login_window ON arc_login_limits(window);

-- UTC daily reservations for the free hosted model. Never refund an attempt:
-- timeout/error responses may still have consumed provider capacity.
CREATE TABLE IF NOT EXISTS arc_ai_quota (
    day TEXT NOT NULL,
    profile_id TEXT NOT NULL,
    attempts INTEGER NOT NULL CHECK(attempts BETWEEN 1 AND 4),
    PRIMARY KEY(day,profile_id)
);
CREATE TABLE IF NOT EXISTS arc_ai_halt (
    day TEXT PRIMARY KEY NOT NULL
);
