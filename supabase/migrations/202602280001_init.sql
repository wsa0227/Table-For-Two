create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.spaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_user_id uuid not null references public.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.space_members (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'member')),
  status text not null check (status in ('active', 'invited')),
  joined_at timestamptz,
  created_at timestamptz not null default now(),
  unique (space_id, user_id)
);

create table if not exists public.space_invitations (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces(id) on delete cascade,
  invited_by uuid not null references public.users(id) on delete restrict,
  code text not null unique,
  role text not null check (role in ('admin', 'member')),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces(id) on delete cascade,
  title text not null,
  description text,
  duration_minutes int,
  difficulty text check (difficulty in ('easy', 'medium', 'hard')),
  tags text[] not null default '{}',
  cover_image_url text,
  cover_image_source text check (cover_image_source in ('upload', 'ai')),
  created_by uuid not null references public.users(id) on delete restrict,
  updated_by uuid references public.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.recipe_steps (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  step_no int not null check (step_no > 0),
  title text,
  instruction text not null,
  image_url text,
  unique (recipe_id, step_no)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces(id) on delete cascade,
  recipe_id uuid not null references public.recipes(id) on delete restrict,
  requested_by uuid not null references public.users(id) on delete restrict,
  accepted_by uuid references public.users(id) on delete restrict,
  note text,
  expected_date date,
  status text not null check (status in ('requested', 'accepted', 'cooked', 'redeemed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_rewards (
  order_id uuid primary key references public.orders(id) on delete cascade,
  kiss_count int not null default 0 check (kiss_count >= 0),
  hug_count int not null default 0 check (hug_count >= 0)
);

create table if not exists public.reward_ledger (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  from_user_id uuid references public.users(id) on delete set null,
  to_user_id uuid references public.users(id) on delete set null,
  kiss_count int not null default 0 check (kiss_count >= 0),
  hug_count int not null default 0 check (hug_count >= 0),
  redeemed_at timestamptz not null default now(),
  note text
);

create table if not exists public.ai_image_usage_daily (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  usage_date date not null,
  count int not null default 0 check (count >= 0),
  created_at timestamptz not null default now(),
  unique (space_id, user_id, usage_date)
);

create index if not exists idx_recipes_space_updated on public.recipes(space_id, updated_at desc);
create index if not exists idx_orders_space_status_created on public.orders(space_id, status, created_at desc);
create index if not exists idx_ledger_space_redeemed on public.reward_ledger(space_id, redeemed_at desc);
create index if not exists idx_space_members_user_status on public.space_members(user_id, status);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_spaces_updated_at on public.spaces;
create trigger trg_spaces_updated_at
before update on public.spaces
for each row
execute function public.set_updated_at();

drop trigger if exists trg_recipes_updated_at on public.recipes;
create trigger trg_recipes_updated_at
before update on public.recipes
for each row
execute function public.set_updated_at();

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
before update on public.orders
for each row
execute function public.set_updated_at();

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email)
  values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_auth_user();

create or replace function public.is_space_member(target_space uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists(
    select 1
    from public.space_members sm
    where sm.space_id = target_space
      and sm.user_id = auth.uid()
      and sm.status = 'active'
  );
$$;

create or replace function public.space_role(target_space uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select sm.role
  from public.space_members sm
  where sm.space_id = target_space
    and sm.user_id = auth.uid()
    and sm.status = 'active'
  limit 1;
$$;

alter table public.users enable row level security;
alter table public.spaces enable row level security;
alter table public.space_members enable row level security;
alter table public.space_invitations enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_steps enable row level security;
alter table public.orders enable row level security;
alter table public.order_rewards enable row level security;
alter table public.reward_ledger enable row level security;
alter table public.ai_image_usage_daily enable row level security;

drop policy if exists "users_select_own" on public.users;
create policy "users_select_own"
on public.users
for select
using (id = auth.uid());

drop policy if exists "users_insert_own" on public.users;
create policy "users_insert_own"
on public.users
for insert
with check (id = auth.uid());

drop policy if exists "users_update_own" on public.users;
create policy "users_update_own"
on public.users
for update
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists "spaces_select_member" on public.spaces;
create policy "spaces_select_member"
on public.spaces
for select
using (public.is_space_member(id));

drop policy if exists "spaces_insert_owner" on public.spaces;
create policy "spaces_insert_owner"
on public.spaces
for insert
with check (owner_user_id = auth.uid());

drop policy if exists "spaces_update_owner" on public.spaces;
create policy "spaces_update_owner"
on public.spaces
for update
using (owner_user_id = auth.uid())
with check (owner_user_id = auth.uid());

drop policy if exists "spaces_delete_owner" on public.spaces;
create policy "spaces_delete_owner"
on public.spaces
for delete
using (owner_user_id = auth.uid());

drop policy if exists "space_members_select_member" on public.space_members;
create policy "space_members_select_member"
on public.space_members
for select
using (public.is_space_member(space_id));

drop policy if exists "space_members_insert_manage_or_owner_bootstrap" on public.space_members;
create policy "space_members_insert_manage_or_owner_bootstrap"
on public.space_members
for insert
with check (
  (
    role = 'owner'
    and user_id = auth.uid()
    and exists(
      select 1 from public.spaces s
      where s.id = space_id and s.owner_user_id = auth.uid()
    )
  )
  or (
    public.space_role(space_id) in ('owner', 'admin')
    and role in ('admin', 'member')
  )
);

drop policy if exists "space_members_update_manage" on public.space_members;
create policy "space_members_update_manage"
on public.space_members
for update
using (public.space_role(space_id) in ('owner', 'admin'))
with check (public.space_role(space_id) in ('owner', 'admin'));

drop policy if exists "space_members_delete_owner_or_admin" on public.space_members;
create policy "space_members_delete_owner_or_admin"
on public.space_members
for delete
using (public.space_role(space_id) in ('owner', 'admin'));

drop policy if exists "space_invitations_select_member" on public.space_invitations;
create policy "space_invitations_select_member"
on public.space_invitations
for select
using (public.is_space_member(space_id));

drop policy if exists "space_invitations_insert_manage" on public.space_invitations;
create policy "space_invitations_insert_manage"
on public.space_invitations
for insert
with check (public.space_role(space_id) in ('owner', 'admin'));

drop policy if exists "space_invitations_update_manage" on public.space_invitations;
create policy "space_invitations_update_manage"
on public.space_invitations
for update
using (public.space_role(space_id) in ('owner', 'admin'))
with check (public.space_role(space_id) in ('owner', 'admin'));

drop policy if exists "recipes_member_rw" on public.recipes;
create policy "recipes_member_rw"
on public.recipes
for all
using (public.is_space_member(space_id))
with check (public.is_space_member(space_id));

drop policy if exists "recipe_steps_member_rw" on public.recipe_steps;
create policy "recipe_steps_member_rw"
on public.recipe_steps
for all
using (
  exists(
    select 1
    from public.recipes r
    where r.id = recipe_id and public.is_space_member(r.space_id)
  )
)
with check (
  exists(
    select 1
    from public.recipes r
    where r.id = recipe_id and public.is_space_member(r.space_id)
  )
);

drop policy if exists "orders_member_rw" on public.orders;
create policy "orders_member_rw"
on public.orders
for all
using (public.is_space_member(space_id))
with check (public.is_space_member(space_id));

drop policy if exists "order_rewards_member_rw" on public.order_rewards;
create policy "order_rewards_member_rw"
on public.order_rewards
for all
using (
  exists(
    select 1
    from public.orders o
    where o.id = order_id and public.is_space_member(o.space_id)
  )
)
with check (
  exists(
    select 1
    from public.orders o
    where o.id = order_id and public.is_space_member(o.space_id)
  )
);

drop policy if exists "reward_ledger_member_rw" on public.reward_ledger;
create policy "reward_ledger_member_rw"
on public.reward_ledger
for all
using (public.is_space_member(space_id))
with check (public.is_space_member(space_id));

drop policy if exists "ai_usage_member_rw" on public.ai_image_usage_daily;
create policy "ai_usage_member_rw"
on public.ai_image_usage_daily
for all
using (public.is_space_member(space_id))
with check (public.is_space_member(space_id));

