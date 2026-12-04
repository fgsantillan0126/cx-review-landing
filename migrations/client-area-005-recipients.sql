CREATE TABLE IF NOT EXISTS client_report_recipients (
 order_id TEXT PRIMARY KEY REFERENCES client_reports(order_id),
 email TEXT NOT NULL,
 recorded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 recorded_by TEXT NOT NULL
);
