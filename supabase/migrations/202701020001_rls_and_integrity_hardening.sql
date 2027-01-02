-- SafeStart AI — Additive RLS, Privilege & Data Integrity Hardening
-- Run this script once in the Supabase SQL Editor after migrations 0001–0003.

-- 1. Explicitly deny anon access to private tables (defense in depth)
revoke all on table public.task_lists from anon;
revoke all on table public.task_items from anon;
revoke all on table public.user_context_options from anon;

-- 2. Scope every RLS policy explicitly to the authenticated role
-- task_lists
drop policy if exists "Owners can read their task lists" on public.task_lists;
create policy "Owners can read their task lists"
  on public.task_lists for select
  to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "Owners can create their task lists" on public.task_lists;
create policy "Owners can create their task lists"
  on public.task_lists for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "Owners can rename their task lists" on public.task_lists;
create policy "Owners can rename their task lists"
  on public.task_lists for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "Owners can delete their task lists" on public.task_lists;
create policy "Owners can delete their task lists"
  on public.task_lists for delete
  to authenticated
  using (owner_id = (select auth.uid()));

-- task_items
drop policy if exists "Owners can read items in their lists" on public.task_items;
create policy "Owners can read items in their lists"
  on public.task_items for select
  to authenticated
  using (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.task_lists
      where task_lists.id = task_items.list_id
        and task_lists.owner_id = (select auth.uid())
    )
  );

drop policy if exists "Owners can create items in their lists" on public.task_items;
create policy "Owners can create items in their lists"
  on public.task_items for insert
  to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.task_lists
      where task_lists.id = task_items.list_id
        and task_lists.owner_id = (select auth.uid())
    )
  );

drop policy if exists "Owners can update items in their lists" on public.task_items;
create policy "Owners can update items in their lists"
  on public.task_items for update
  to authenticated
  using (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.task_lists
      where task_lists.id = task_items.list_id
        and task_lists.owner_id = (select auth.uid())
    )
  )
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.task_lists
      where task_lists.id = task_items.list_id
        and task_lists.owner_id = (select auth.uid())
    )
  );

drop policy if exists "Owners can delete items in their lists" on public.task_items;
create policy "Owners can delete items in their lists"
  on public.task_items for delete
  to authenticated
  using (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.task_lists
      where task_lists.id = task_items.list_id
        and task_lists.owner_id = (select auth.uid())
    )
  );

-- user_context_options
drop policy if exists "Users can read their own context options" on public.user_context_options;
create policy "Users can read their own context options"
  on public.user_context_options for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users can add their own context options" on public.user_context_options;
create policy "Users can add their own context options"
  on public.user_context_options for insert
  to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Users can update their own context options" on public.user_context_options;
create policy "Users can update their own context options"
  on public.user_context_options for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Users can delete their own context options" on public.user_context_options;
create policy "Users can delete their own context options"
  on public.user_context_options for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- 3. Case-insensitive uniqueness on task_lists (matches user_context_options)
-- Note: If an account already has e.g. both "Shift" and "shift", rename one first before creating this index.
create unique index if not exists task_lists_owner_lower_name_unique
  on public.task_lists (owner_id, lower(btrim(name)));

-- 4. Automatic updated_at triggers (SECURITY INVOKER, empty search_path)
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

drop trigger if exists task_lists_set_updated_at on public.task_lists;
create trigger task_lists_set_updated_at
  before update on public.task_lists
  for each row execute function public.set_updated_at();

drop trigger if exists task_items_set_updated_at on public.task_items;
create trigger task_items_set_updated_at
  before update on public.task_items
  for each row execute function public.set_updated_at();

-- Keep parent task_lists.updated_at fresh whenever a child task item is changed
create or replace function public.touch_parent_task_list()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  target_list_id uuid;
begin
  target_list_id := coalesce(new.list_id, old.list_id);
  update public.task_lists
    set updated_at = now()
    where id = target_list_id;
  return coalesce(new, old);
end;
$$;

drop trigger if exists task_items_touch_parent_list on public.task_items;
create trigger task_items_touch_parent_list
  after insert or update or delete on public.task_items
  for each row execute function public.touch_parent_task_list();

notify pgrst, 'reload schema';
