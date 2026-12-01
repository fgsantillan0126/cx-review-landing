CREATE TABLE IF NOT EXISTS client_report_keys (
 order_id TEXT PRIMARY KEY REFERENCES client_reports(order_id),
 nonce TEXT NOT NULL UNIQUE DEFAULT (lower(hex(randomblob(16)))),
 audit_reference TEXT,
 grant_hash TEXT REFERENCES client_access(token_hash),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
