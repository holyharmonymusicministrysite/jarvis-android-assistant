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
- Browser owner requests use a verified Supabase Auth session and a `jarvis_profiles` role of `admin` or `super_admin`.
- The browser uses only the Supabase publishable key; never expose the service-role or secret key.
- `JARVIS_AGENT_KEY` is used only by the restricted GitHub Actions runner and must remain a server-side secret.
- Use a unique, long random value for each key. Never paste keys into ChatGPT or commit them.

## Setup (after review and merge)

1. Use the already-authorized `nexora-image-storage` Supabase project. It is separate from the Holy Harmony ministry project. Keep all JARVIS tables namespaced with the `jarvis_` prefix; do not alter existing Nexora tables, buckets, functions, or data.
2. Apply both JARVIS migrations: `202612140001_builder_core.sql` (Builder task tables and claim function) and `202612140002_jarvis_auth_profiles.sql` (account profiles, roles, and profile trigger). Both have now been applied to the selected project.
3. Deploy `supabase/functions/jarvis-api/index.ts` as an Edge Function named `jarvis-api`. The `jarvis-api` function is now deployed; owner endpoints validate Supabase JWTs and require `admin` or `super_admin`.
4. Add the Edge Function secret `JARVIS_AGENT_KEY` for the restricted builder runner. Optionally set `JARVIS_ALLOWED_ORIGIN` to the exact JARVIS web app origin; without it, the function reflects the request origin and still requires a verified JWT plus an admin role for owner routes.
5. Create the first JARVIS account in the web app, verify its email, then promote that account to `super_admin` in the SQL Editor (replace the email with the verified owner email):

   ```sql
   update public.jarvis_profiles p
   set role = 'super_admin', updated_at = now()
   from auth.users u
   where p.id = u.id and lower(u.email) = lower('owner@example.com');
   ```
6. Set `JARVIS_API_URL` in GitHub Actions to `https://YOUR_PROJECT_REF.supabase.co/functions/v1/jarvis-api` and `JARVIS_AGENT_KEY` to the same agent key configured in the Edge Function.
7. The web app already uses this project's function URL. Sign in with the promoted account, then test `/health`, create a task, approve it, and confirm it appears in Postgres before enabling the scheduled runner.

### Optional AI generation

Builder task storage and coordination work without an AI provider. To enable model-generated code, configure an OpenAI-compatible chat-completions endpoint separately using Edge Function secrets `JARVIS_AI_URL`, `JARVIS_AI_KEY` (if required), and optionally `JARVIS_AI_MODEL`. This is not included in the Supabase database service and may have its own free quotas or costs. Do not configure a paid provider without owner approval.

### Current limits and scope

This migration ports Builder Core task storage, approvals, events, queue claiming, reports, and the optional AI request boundary. WhatsApp, the legacy conversation/memory tables, and other Cloudflare Worker routes are not migrated by this Builder Core change. No Supabase project is provisioned or deployed by this repository change.
