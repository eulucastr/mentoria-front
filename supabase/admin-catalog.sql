-- Admin role and the shared catalog (exams, disciplines and topics published by admins).
-- Run once in the Supabase SQL editor. Safe to run again.

-- ---------- Admins ----------
-- Only rows added here (from the SQL editor) make someone an admin; the app cannot add them.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

drop policy if exists "Users see whether they are admins" on public.admins;
create policy "Users see whether they are admins" on public.admins
  for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------- Catalog ----------
create table if not exists public.catalog_exams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 200),
  board text not null default '',
  exam_date date,
  created_at timestamptz not null default now()
);

create table if not exists public.catalog_disciplines (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 200),
  created_at timestamptz not null default now()
);

create table if not exists public.catalog_topics (
  id uuid primary key default gen_random_uuid(),
  discipline_id uuid not null references public.catalog_disciplines (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 300),
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists catalog_topics_discipline_idx on public.catalog_topics (discipline_id, position);

create table if not exists public.catalog_exam_disciplines (
  exam_id uuid not null references public.catalog_exams (id) on delete cascade,
  discipline_id uuid not null references public.catalog_disciplines (id) on delete cascade,
  primary key (exam_id, discipline_id)
);
create index if not exists catalog_exam_disciplines_discipline_idx on public.catalog_exam_disciplines (discipline_id);

-- Everyone signed in reads the catalog; only admins change it.
do $$
declare
  t text;
begin
  foreach t in array array['catalog_exams', 'catalog_disciplines', 'catalog_topics', 'catalog_exam_disciplines'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "Signed-in users read the catalog" on public.%I', t);
    execute format('drop policy if exists "Admins manage the catalog" on public.%I', t);
    execute format(
      'create policy "Signed-in users read the catalog" on public.%I for select to authenticated using (true)', t);
    execute format(
      'create policy "Admins manage the catalog" on public.%I for all to authenticated '
      'using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;
end $$;

-- ---------- Make yourself an admin ----------
-- Replace the e-mail with the account that should be admin, then run this line on its own:
-- insert into public.admins (user_id) select id from auth.users where email = 'seu-email@exemplo.com' on conflict do nothing;
