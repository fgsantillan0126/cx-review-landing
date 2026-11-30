CREATE TABLE IF NOT EXISTS ranking_report_editions (
 edition TEXT PRIMARY KEY, ranking_key TEXT NOT NULL, reference TEXT NOT NULL, revision INTEGER NOT NULL,
 store_name TEXT NOT NULL, store_url TEXT NOT NULL, audit_date TEXT NOT NULL, score REAL NOT NULL,
 content_json TEXT NOT NULL, executive_html TEXT NOT NULL, prepared_by TEXT NOT NULL, first_public INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ranking_report_editions_key ON ranking_report_editions(ranking_key,created_at DESC);
