CREATE TABLE IF NOT EXISTS ranking_registrations (
 id TEXT PRIMARY KEY, full_name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '',
 consent_version TEXT NOT NULL, registered_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 access_hash TEXT NOT NULL UNIQUE, expires_at TEXT NOT NULL, withdrawn_at TEXT
);
CREATE INDEX IF NOT EXISTS ranking_registrations_email ON ranking_registrations(email);