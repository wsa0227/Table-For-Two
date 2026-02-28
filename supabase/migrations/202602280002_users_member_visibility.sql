drop policy if exists "users_select_own" on public.users;

create policy "users_select_own_or_same_space"
on public.users
for select
using (
  id = auth.uid()
  or exists (
    select 1
    from public.space_members viewer
    join public.space_members target on viewer.space_id = target.space_id
    where viewer.user_id = auth.uid()
      and viewer.status = 'active'
      and target.user_id = users.id
      and target.status in ('active', 'invited')
  )
);

