CREATE TABLE IF NOT EXISTS web_report_purchases (
 id TEXT PRIMARY KEY, access_hash TEXT NOT NULL UNIQUE, payload_hash TEXT NOT NULL,
 ranking_key TEXT NOT NULL, edition TEXT NOT NULL, report_name TEXT NOT NULL, request_json TEXT NOT NULL,
 initial_minor INTEGER NOT NULL CHECK(initial_minor>0), status TEXT NOT NULL DEFAULT 'awaiting_payment',
 preference_id TEXT, init_point TEXT, payment_id TEXT UNIQUE, paid_at TEXT, gross_minor INTEGER, net_minor INTEGER,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS web_report_payment_events (
 payment_id TEXT PRIMARY KEY, request_id TEXT NOT NULL, status TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS web_report_access_codes (
 code_hash TEXT PRIMARY KEY, ranking_key TEXT NOT NULL, buyer_email TEXT NOT NULL,
 discount_percent INTEGER NOT NULL CHECK(discount_percent BETWEEN 1 AND 99),
 amount_minor INTEGER NOT NULL CHECK(amount_minor BETWEEN 1 AND 7999999), expires_at TEXT NOT NULL,
 created_by TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 reserved_by TEXT UNIQUE, redeemed_by TEXT UNIQUE, revoked_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS report_access_code_recipient ON web_report_access_codes(ranking_key,buyer_email);
