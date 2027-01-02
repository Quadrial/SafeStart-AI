-- SafeStart AI — Take Five Assessments & AI Prompt/Reply Audit Logs
-- Run this script once in the Supabase SQL Editor.

-- Ensure shared updated_at trigger helper exists (idempotent)
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Account-owned Take Five Assessments table
create table if not exists public.take_five_assessments (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reference_code text not null check (char_length(btrim(reference_code)) between 1 and 60),
  department text not null check (char_length(btrim(department)) between 1 and 120),
  location text not null check (char_length(btrim(location)) between 1 and 120),
  task text not null check (char_length(btrim(task)) between 1 and 300),
  equipment text not null check (char_length(btrim(equipment)) between 1 and 200),
  shift text not null check (shift in ('Day Shift', 'Night Shift')),
  crew_lead text not null check (char_length(btrim(crew_lead)) between 1 and 120),
  notes text not null default '',
  selected_categories jsonb not null default '[]'::jsonb,
  prompt_responses jsonb not null default '{}'::jsonb,
  photo_data_url text,
  photo_file_name text,
  hazards jsonb not null default '[]'::jsonb,
  controls jsonb not null default '{}'::jsonb,
  controls_source text not null default 'library' check (controls_source in ('gemini', 'library')),
  toolbox_talk jsonb not null default '{}'::jsonb,
  ai_summary text,
  status text not null check (status in ('Draft', 'Pending Approval', 'Stop-Work', 'Approved')),
  highest_confirmed_level text check (highest_confirmed_level in ('Low', 'Medium', 'High', 'Critical')),
  highest_confirmed_score integer not null default 0 check (highest_confirmed_score between 0 and 25),
  stop_work_triggered boolean not null default false,
  stop_work_acknowledged boolean not null default false,
  supervisor_name text,
  approved_at timestamptz,
  started_at timestamptz not null default now(),
  completed_at timestamptz not null default now(),
  completion_duration_seconds integer not null default 0,
  ai_scan_used boolean not null default false,
  ai_scan_fallback boolean not null default false,
  imported_from_csv boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists take_five_assessments_owner_ref_unique
  on public.take_five_assessments (owner_id, lower(btrim(reference_code)));
create index if not exists take_five_assessments_owner_completed_idx
  on public.take_five_assessments (owner_id, completed_at desc);

alter table public.take_five_assessments enable row level security;

drop policy if exists "Owners can read their assessments" on public.take_five_assessments;
create policy "Owners can read their assessments"
  on public.take_five_assessments for select
  to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "Owners can create their assessments" on public.take_five_assessments;
create policy "Owners can create their assessments"
  on public.take_five_assessments for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "Owners can update their assessments" on public.take_five_assessments;
create policy "Owners can update their assessments"
  on public.take_five_assessments for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "Owners can delete their assessments" on public.take_five_assessments;
create policy "Owners can delete their assessments"
  on public.take_five_assessments for delete
  to authenticated
  using (owner_id = (select auth.uid()));

drop trigger if exists take_five_assessments_set_updated_at on public.take_five_assessments;
create trigger take_five_assessments_set_updated_at
  before update on public.take_five_assessments
  for each row execute function public.set_updated_at();

revoke all on table public.take_five_assessments from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.take_five_assessments to authenticated;

-- 2. AI Prompt & Generated Reply Audit Logs table
create table if not exists public.ai_prompt_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  assessment_id text not null references public.take_five_assessments (id) on delete cascade,
  interaction_type text not null check (interaction_type in ('photo_scan', 'controls_and_toolbox')),
  model text not null check (char_length(btrim(model)) between 1 and 120),
  prompt_text text not null,
  response_text text not null,
  used_fallback boolean not null default false,
  photo_attached boolean not null default false,
  error_message text,
  created_at timestamptz not null default now()
);

create index if not exists ai_prompt_logs_owner_assessment_idx
  on public.ai_prompt_logs (owner_id, assessment_id, created_at desc);

alter table public.ai_prompt_logs enable row level security;

drop policy if exists "Owners can read their ai prompt logs" on public.ai_prompt_logs;
create policy "Owners can read their ai prompt logs"
  on public.ai_prompt_logs for select
  to authenticated
  using (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.take_five_assessments
      where take_five_assessments.id = ai_prompt_logs.assessment_id
        and take_five_assessments.owner_id = (select auth.uid())
    )
  );

drop policy if exists "Owners can create their ai prompt logs" on public.ai_prompt_logs;
create policy "Owners can create their ai prompt logs"
  on public.ai_prompt_logs for insert
  to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.take_five_assessments
      where take_five_assessments.id = ai_prompt_logs.assessment_id
        and take_five_assessments.owner_id = (select auth.uid())
    )
  );

drop policy if exists "Owners can delete their ai prompt logs" on public.ai_prompt_logs;
create policy "Owners can delete their ai prompt logs"
  on public.ai_prompt_logs for delete
  to authenticated
  using (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.take_five_assessments
      where take_five_assessments.id = ai_prompt_logs.assessment_id
        and take_five_assessments.owner_id = (select auth.uid())
    )
  );

revoke all on table public.ai_prompt_logs from anon;
grant select, insert, delete on table public.ai_prompt_logs to authenticated;

notify pgrst, 'reload schema';
