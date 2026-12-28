create table if not exists public.task_lists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint task_lists_owner_name_unique unique (owner_id, name)
);

create table if not exists public.task_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.task_lists (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  is_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists task_lists_owner_updated_idx
  on public.task_lists (owner_id, updated_at desc);
create index if not exists task_items_owner_list_idx
  on public.task_items (owner_id, list_id, created_at);

alter table public.task_lists enable row level security;
alter table public.task_items enable row level security;

create policy "Owners can read their task lists"
  on public.task_lists for select
  using (owner_id = (select auth.uid()));

create policy "Owners can create their task lists"
  on public.task_lists for insert
  with check (owner_id = (select auth.uid()));

create policy "Owners can rename their task lists"
  on public.task_lists for update
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "Owners can delete their task lists"
  on public.task_lists for delete
  using (owner_id = (select auth.uid()));

create policy "Owners can read items in their lists"
  on public.task_items for select
  using (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.task_lists
      where task_lists.id = task_items.list_id
        and task_lists.owner_id = (select auth.uid())
    )
  );

create policy "Owners can create items in their lists"
  on public.task_items for insert
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.task_lists
      where task_lists.id = task_items.list_id
        and task_lists.owner_id = (select auth.uid())
    )
  );

create policy "Owners can update items in their lists"
  on public.task_items for update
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

create policy "Owners can delete items in their lists"
  on public.task_items for delete
  using (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.task_lists
      where task_lists.id = task_items.list_id
        and task_lists.owner_id = (select auth.uid())
    )
  );

grant select, insert, update, delete on public.task_lists to authenticated;
grant select, insert, update, delete on public.task_items to authenticated;
