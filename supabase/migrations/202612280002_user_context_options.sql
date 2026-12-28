create table if not exists public.user_context_options (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  option_type text not null check (option_type in ('department', 'location', 'hazard_prompt')),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  description text not null default '' check (char_length(description) <= 240),
  created_at timestamptz not null default now()
);

create unique index if not exists user_context_options_owner_type_name_unique
  on public.user_context_options (user_id, option_type, lower(name));
create index if not exists user_context_options_owner_type_idx
  on public.user_context_options (user_id, option_type);

alter table public.user_context_options enable row level security;

drop policy if exists "Users can read their own context options"
  on public.user_context_options;
create policy "Users can read their own context options"
  on public.user_context_options for select
  using (user_id = (select auth.uid()));

drop policy if exists "Users can add their own context options"
  on public.user_context_options;
create policy "Users can add their own context options"
  on public.user_context_options for insert
  with check (user_id = (select auth.uid()));

drop policy if exists "Users can update their own context options"
  on public.user_context_options;
create policy "Users can update their own context options"
  on public.user_context_options for update
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Users can delete their own context options"
  on public.user_context_options;
create policy "Users can delete their own context options"
  on public.user_context_options for delete
  using (user_id = (select auth.uid()));

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.user_context_options to authenticated;

notify pgrst, 'reload schema';
