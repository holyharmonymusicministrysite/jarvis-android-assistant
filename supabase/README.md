# JARVIS Supabase backend

This folder contains the primary database and API for JARVIS Builder Core.

## What runs where

- Supabase Postgres stores Builder tasks and append-only task events.
- Supabase Edge Function `jarvis-api` exposes the existing JARVIS Builder HTTP routes.
- GitHub Actions remains the restricted runner; it still opens draft PRs and never merges or deploys.
- AI inference is a separate optional provider. Database, task creation, approval, history and queue operations do not call an AI model and do not consume model tokens.

The old Cloudflare Worker and D1 migration are retained during this migration for rollback and for legacy features not yet ported. They are not the new Builder Core database.

## Security

- Tables have RLS enabled and no direct grants for `anon` or `authenticated`.
- The Edge Function uses its server-side Supabase secret key; never put that key in the browser or Git.
- `JARVIS_OWNER_KEY` and `JARVIS_AGENT_KEY` are separate function secrets.
- The browser receives only the private JARVIS owner key, not a Supabase secret key.
- The agent key belongs only in GitHub Actions secrets.
- Use a unique, long random value for each key. Never paste keys into ChatGPT or commit them.

## Setup (after review and merge)

1. Use the already-authorized `nexora-image-storage` Supabase project. It is separate from the Holy Harmony ministry project. Keep all JARVIS tables namespaced with the `jarvis_` prefix; do not alter existing Nexora tables, buckets, functions, or data.
2. After confirming database connectivity and reviewing existing objects, apply `supabase/migrations/202612140001_builder_core.sql` to the authorized Nexora project. The migration creates only `jarvis_builder_tasks` and `jarvis_builder_task_events` plus the JARVIS claim function.
3. Deploy `supabase/functions/jarvis-api/index.ts` as an Edge Function named `jarvis-api`.
4. Add Edge Function secrets:
   - `JARVIS_OWNER_KEY`
   - `JARVIS_AGENT_KEY`
   - `JARVIS_ALLOWED_ORIGIN` = the exact JARVIS web app origin
5. Add GitHub Actions repository secrets:
   - `JARVIS_API_URL` = `https://YOUR_PROJECT_REF.supabase.co/functions/v1/jarvis-api`
   - `JARVIS_AGENT_KEY` = the same agent key configured in the Edge Function
6. In JARVIS Connections, use the same function URL as the API URL and the owner key as the private key.
7. Test `/health`, create a task, approve it, and confirm it appears in Postgres before enabling the scheduled runner.

### Optional AI generation

Builder task storage and coordination work without an AI provider. To enable model-generated code, configure an OpenAI-compatible chat-completions endpoint separately using Edge Function secrets `JARVIS_AI_URL`, `JARVIS_AI_KEY` (if required), and optionally `JARVIS_AI_MODEL`. This is not included in the Supabase database service and may have its own free quotas or costs. Do not configure a paid provider without owner approval.

### Current limits and scope

This migration ports Builder Core task storage, approvals, events, queue claiming, reports, and the optional AI request boundary. WhatsApp, the legacy conversation/memory tables, and other Cloudflare Worker routes are not migrated by this Builder Core change. No Supabase project is provisioned or deployed by this repository change.
