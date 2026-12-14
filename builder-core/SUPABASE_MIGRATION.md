# Supabase Builder Core migration

The Builder Core API now targets a Supabase Edge Function instead of requiring Cloudflare D1 for its task-management operations.

## Preserved behavior

- Owner creates tasks and must explicitly approve them.
- The GitHub Actions runner claims one approved task atomically.
- The runner is limited to approved repository paths and allowlisted checks.
- It creates a task branch and draft PR; it cannot merge or deploy.
- Task reports and event history are stored in Postgres.

## Deliberate separation

Supabase handles the database and API. It does not provide unlimited model inference. The Edge Function accepts an optional OpenAI-compatible AI endpoint through server-side secrets. Without that endpoint, task creation, approval, queueing and reports remain available; only AI generation/chat return a clear configuration error.

## Rollback

The existing Cloudflare Worker, D1 schema and previous workflow history are retained. Switching the dashboard API URL back to the deployed Cloudflare Worker restores the previous Builder API while the Supabase version is evaluated.
