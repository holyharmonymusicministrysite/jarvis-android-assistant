-- JARVIS Builder Core on Supabase Postgres.
-- Private tables: all access goes through the authenticated Edge Function.
create table if not exists public.jarvis_builder_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  objective text not null check (char_length(objective) between 1 and 8000),
  scope jsonb not null,
  acceptance_criteria jsonb not null default '[]'::jsonb,
  required_checks jsonb not null default '[]'::jsonb,
  status text not null default 'pending_approval'
    check (status in ('pending_approval','approved','queued','running','completed','blocked','failed','cancelled')),
  created_by text not null default 'owner',
  assigned_agent text,
  base_ref text not null default 'main',
  branch_name text,
  commit_sha text,
  pull_request_url text,
  summary text,
  risks jsonb not null default '[]'::jsonb,
  blockers jsonb not null default '[]'::jsonb,
  changed_files jsonb not null default '[]'::jsonb,
  checks jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  approved_at timestamptz,
  completed_at timestamptz
);
create index if not exists jarvis_builder_tasks_status_created
  on public.jarvis_builder_tasks(status, created_at asc);

create table if not exists public.jarvis_builder_task_events (
  id bigint generated always as identity primary key,
  task_id uuid not null references public.jarvis_builder_tasks(id) on delete cascade,
  actor text not null,
  event_type text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists jarvis_builder_task_events_task_id
  on public.jarvis_builder_task_events(task_id, id asc);

alter table public.jarvis_builder_tasks enable row level security;
alter table public.jarvis_builder_task_events enable row level security;
revoke all on public.jarvis_builder_tasks, public.jarvis_builder_task_events from anon, authenticated;
grant all on public.jarvis_builder_tasks, public.jarvis_builder_task_events to service_role;

-- Claim exactly one task atomically so two runners cannot claim the same task.
create or replace function public.jarvis_claim_builder_task(p_agent text)
returns setof public.jarvis_builder_tasks
language sql
security invoker
set search_path = ''
as $$
  update public.jarvis_builder_tasks
  set status = 'running',
      assigned_agent = left(coalesce(nullif(p_agent, ''), 'jarvis-builder'), 80),
      updated_at = now()
  where id = (
    select id from public.jarvis_builder_tasks
    where status in ('approved', 'queued')
    order by created_at asc
    for update skip locked
    limit 1
  )
  returning *;
$$;
revoke all on function public.jarvis_claim_builder_task(text) from public, anon, authenticated;
grant execute on function public.jarvis_claim_builder_task(text) to service_role;
