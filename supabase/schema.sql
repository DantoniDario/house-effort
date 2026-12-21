-- =====================================================================
-- House Effort — Supabase schema. Paste into SQL Editor and click Run.
-- Safe to run on a fresh project.
-- =====================================================================
create extension if not exists pgcrypto with schema extensions;

-- ---------- Tables ----------
create table public.houses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code_hash text not null,
  created_at timestamptz not null default now()
);
create unique index houses_name_lower_idx on public.houses (lower(name));

create table public.house_members (
  house_id uuid not null references public.houses on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  display_name text not null,
  joined_at timestamptz not null default now(),
  primary key (house_id, user_id)
);

create table public.task_types (
  id uuid primary key default gen_random_uuid(),
  house_id uuid not null references public.houses on delete cascade,
  label text not null,
  effort_points numeric not null default 1 check (effort_points >= 0),
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.task_logs (
  id uuid primary key default gen_random_uuid(),
  house_id uuid not null references public.houses on delete cascade,
  task_type_id uuid references public.task_types on delete set null,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  points numeric not null,          -- copied at click time so later edits don't rewrite history
  done_at timestamptz not null default now()
);
create index task_logs_house_time_idx on public.task_logs (house_id, done_at desc);

-- ---------- Helper: houses the current user belongs to ----------
create or replace function public.my_houses()
returns setof uuid
language sql stable security definer set search_path = public as
$$ select house_id from public.house_members where user_id = auth.uid() $$;

-- ---------- House auth: create / join ----------
create or replace function public.create_house(p_name text, p_code text, p_display text)
returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare hid uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if length(trim(p_name)) < 2 then raise exception 'House name is too short'; end if;
  if length(p_code) < 6 then raise exception 'House code must be at least 6 characters'; end if;
  if length(trim(p_display)) < 1 then raise exception 'Display name is required'; end if;

  begin
    insert into public.houses(name, code_hash)
    values (trim(p_name), crypt(p_code, gen_salt('bf')))
    returning id into hid;
  exception when unique_violation then
    raise exception 'A house with this name already exists';
  end;

  insert into public.house_members(house_id, user_id, display_name)
  values (hid, auth.uid(), trim(p_display));

  insert into public.task_types(house_id, label, effort_points, sort_order) values
    (hid, 'Dishes', 2, 1), (hid, 'Cooking', 4, 2), (hid, 'Laundry', 3, 3),
    (hid, 'Groceries', 3, 4), (hid, 'Cleaning', 4, 5), (hid, 'Trash', 1, 6);

  return hid;
end $$;

create or replace function public.join_house(p_name text, p_code text, p_display text)
returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare h public.houses;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select * into h from public.houses where lower(name) = lower(trim(p_name));
  if h.id is null or h.code_hash <> crypt(p_code, h.code_hash) then
    raise exception 'Invalid house name or code';
  end if;
  insert into public.house_members(house_id, user_id, display_name)
  values (h.id, auth.uid(), trim(p_display))
  on conflict (house_id, user_id) do update set display_name = excluded.display_name;
  return h.id;
end $$;

revoke all on function public.create_house(text, text, text) from public, anon;
revoke all on function public.join_house(text, text, text) from public, anon;
grant execute on function public.create_house(text, text, text) to authenticated;
grant execute on function public.join_house(text, text, text) to authenticated;
grant execute on function public.my_houses() to authenticated;

-- ---------- Row Level Security ----------
alter table public.houses        enable row level security;
alter table public.house_members enable row level security;
alter table public.task_types    enable row level security;
alter table public.task_logs     enable row level security;

create policy "members read their house" on public.houses
  for select to authenticated using (id in (select public.my_houses()));

create policy "members read members" on public.house_members
  for select to authenticated using (house_id in (select public.my_houses()));
create policy "leave house" on public.house_members
  for delete to authenticated using (user_id = auth.uid());
create policy "rename myself" on public.house_members
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "members manage tasks" on public.task_types
  for all to authenticated
  using (house_id in (select public.my_houses()))
  with check (house_id in (select public.my_houses()));

create policy "members read logs" on public.task_logs
  for select to authenticated using (house_id in (select public.my_houses()));
create policy "log as myself" on public.task_logs
  for insert to authenticated
  with check (user_id = auth.uid() and house_id in (select public.my_houses()));
create policy "undo my own logs" on public.task_logs
  for delete to authenticated using (user_id = auth.uid());
