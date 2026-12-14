# Builder Core Architecture

## Placement

Builder Core lives inside this repository at `builder-core/`. It works with the existing `sam-worker/`, `sam-web/`, and Android `app/` code. The existing repository remains the single source of truth.

## Execution flow

1. Owner or lead developer creates a task with a clear scope and acceptance criteria.
2. Task is stored durably and starts in `pending_approval`.
3. Owner approves the task.
4. A restricted runner claims the task and creates a task-specific branch from the current approved base.
5. The agent inspects relevant files and prepares a plan before editing.
6. The agent edits only allowed paths and runs permitted checks.
7. Runner records changed files, diff summary, test evidence, risks, and blockers.
8. A pull request is opened for human review.
9. Only the owner (or a separately authorized reviewer) may approve merge/deployment.

## Trust boundaries

- Supabase Edge Function: authenticated task API.
- Supabase Postgres: task state and append-only event history, with RLS enabled and direct client access revoked.
- AI provider: optional, independently configured; task storage and approvals do not require model inference.
- GitHub Actions: ephemeral execution environment; no unrestricted production access.
- AI provider: generates plans and code but is not itself trusted to approve actions.
- GitHub repository: source of truth for branches, commits, checks, and pull requests.
- Owner: final authority for sensitive actions.

## Current backend

The primary Builder Core backend is Supabase Postgres plus the `jarvis-api` Edge Function. The previous Cloudflare Worker and D1 implementation remain in the repository for rollback and for legacy features that have not yet migrated.

## Planned components

- Task API: create, list, inspect, approve, cancel, and report tasks.
- Agent protocol: structured task request and structured completion report.
- Runner (implemented): validates task state, checks out the approved base, limits paths, requests model-generated edits, runs allowlisted checks, opens a draft PR, and submits evidence.
- Reviewer: validates scope, diffs, tests, and security risks.
- Dashboard: displays task owner, assigned agent, state, changed files, reports, and blockers.

## Safety controls

- No arbitrary shell or filesystem access from the public Worker API.
- No direct writes to `main`.
- No secret values in task prompts, logs, reports, or artifacts.
- Least-privilege GitHub credentials; short-lived credentials where possible.
- Allowlisted commands and paths.
- Time, output, concurrency, and cost limits.
- Every state transition creates an event record.
- Failed or uncertain work is reported as failed/blocked, never as completed.
