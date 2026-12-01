CREATE TABLE IF NOT EXISTS purchased_document_history (
 id TEXT PRIMARY KEY, purchase_id TEXT NOT NULL REFERENCES web_report_purchases(id),
 edition TEXT NOT NULL, opened_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
