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

grant update, delete on public.user_context_options to authenticated;

notify pgrst, 'reload schema';
