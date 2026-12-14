import sqlite3
from pathlib import Path

root = Path(__file__).resolve().parents[2]
db = sqlite3.connect(":memory:")
for migration in sorted((root / "sam-worker" / "migrations").glob("*.sql")):
    db.executescript(migration.read_text(encoding="utf-8"))

tables = {
    row[0] for row in db.execute(
        "SELECT name FROM sqlite_master WHERE type='table'"
    )
}
required = {"memories", "messages", "builder_tasks", "builder_task_events"}
missing = required - tables
if missing:
    raise SystemExit(f"Missing expected tables: {sorted(missing)}")

columns = {
    row[1] for row in db.execute("PRAGMA table_info(builder_tasks)")
}
required_columns = {
    "id", "title", "objective", "status", "scope_json",
    "acceptance_json", "changed_files_json", "checks_json"
}
missing_columns = required_columns - columns
if missing_columns:
    raise SystemExit(f"Missing Builder Core columns: {sorted(missing_columns)}")

print("Database migrations passed: existing tables and Builder Core task/report schema are valid.")
