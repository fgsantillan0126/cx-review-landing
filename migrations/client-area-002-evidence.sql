CREATE TABLE IF NOT EXISTS client_evidence (
 order_id TEXT NOT NULL REFERENCES client_reports(order_id),
 evidence_id TEXT NOT NULL, control_id TEXT NOT NULL,
 original_name TEXT NOT NULL, mime_type TEXT NOT NULL, size_bytes INTEGER NOT NULL,
 source_grant TEXT NOT NULL, prepared_by TEXT NOT NULL,
 prepared_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(order_id,evidence_id)
);
