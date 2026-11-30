CREATE TABLE IF NOT EXISTS web_notification_receipts (
 delivery_key TEXT PRIMARY KEY, topic TEXT NOT NULL, resource_id TEXT NOT NULL,
 provider_request_id TEXT NOT NULL, provider_timestamp TEXT NOT NULL,
 received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 last_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 attempts INTEGER NOT NULL DEFAULT 1,
 outcome TEXT NOT NULL DEFAULT 'received_not_applied'
);
