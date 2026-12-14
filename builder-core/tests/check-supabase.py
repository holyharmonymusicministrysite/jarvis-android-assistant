from pathlib import Path

root = Path(__file__).resolve().parents[2]
migration = (root / "supabase/migrations/202612140001_builder_core.sql").read_text()
function = (root / "supabase/functions/jarvis-api/index.ts").read_text()
runner = (root / "builder-core/runner.mjs").read_text()

required_sql = [
    "create table if not exists public.jarvis_builder_tasks",
    "create table if not exists public.jarvis_builder_task_events",
    "enable row level security",
    "revoke all on public.jarvis_builder_tasks, public.jarvis_builder_task_events from anon, authenticated",
    "jarvis_claim_builder_task",
    "for update skip locked",
    "grant execute on function public.jarvis_claim_builder_task(text) to service_role",
]
for item in required_sql:
    assert item.lower() in migration.lower(), f"Missing SQL security/schema requirement: {item}"

for route in [
    "/health",
    "/api/builder/tasks",
    "/api/builder/agent/claim",
    "/api/builder/agent/generate",
    "/api/builder/agent/report",
]:
    assert route in function, f"Missing Edge Function route: {route}"

assert "JARVIS_OWNER_KEY" in function
assert "JARVIS_AGENT_KEY" in function
assert "JARVIS_AI_URL" in function
assert "task.scope||{}" in runner
assert "task.acceptance_criteria||[]" in runner
print("Supabase Builder Core schema, private access, atomic claim and API contract checks passed.")
