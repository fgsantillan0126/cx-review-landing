CREATE TABLE IF NOT EXISTS web_payment_notifications (
 delivery_key TEXT PRIMARY KEY, payment_id TEXT NOT NULL,
 provider_request_id TEXT NOT NULL, provider_timestamp TEXT NOT NULL,
 received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 last_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 attempts INTEGER NOT NULL DEFAULT 1,
 outcome TEXT NOT NULL DEFAULT 'received', response_status INTEGER,
 processed_at TEXT
);
CREATE INDEX IF NOT EXISTS web_payment_notifications_payment ON web_payment_notifications(payment_id,received_at);
