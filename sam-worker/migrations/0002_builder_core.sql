CREATE TABLE IF NOT EXISTS builder_tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  objective TEXT NOT NULL,
  scope_json TEXT NOT NULL,
  acceptance_json TEXT NOT NULL,
  required_checks_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending_approval'
    CHECK (status IN ('pending_approval','approved','queued','running','completed','blocked','failed','cancelled')),
  created_by TEXT NOT NULL DEFAULT 'owner',
  assigned_agent TEXT,
  base_ref TEXT NOT NULL DEFAULT 'main',
  branch_name TEXT,
  commit_sha TEXT,
  pull_request_url TEXT,
  summary TEXT,
  risks_json TEXT NOT NULL DEFAULT '[]',
  blockers_json TEXT NOT NULL DEFAULT '[]',
  changed_files_json TEXT NOT NULL DEFAULT '[]',
  checks_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  approved_at TEXT,
  completed_at TEXT
);

CREATE INDEX IF NOT EXISTS builder_tasks_status_created
  ON builder_tasks(status, created_at DESC);

CREATE TABLE IF NOT EXISTS builder_task_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id TEXT NOT NULL,
  actor TEXT NOT NULL,
  event_type TEXT NOT NULL,
  detail_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY(task_id) REFERENCES builder_tasks(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS builder_task_events_task_id
  ON builder_task_events(task_id, id ASC);
