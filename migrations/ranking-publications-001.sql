CREATE TABLE IF NOT EXISTS ranking_publications (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, url TEXT NOT NULL, host TEXT NOT NULL,
 approved_at TEXT NOT NULL, score REAL NOT NULL, state TEXT NOT NULL DEFAULT 'published',
 actor TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS ranking_publications_host ON ranking_publications(host,approved_at,id);
CREATE TABLE IF NOT EXISTS ranking_publication_events (
 seq INTEGER PRIMARY KEY, entry_id TEXT NOT NULL, state TEXT NOT NULL, actor TEXT NOT NULL,
 occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);