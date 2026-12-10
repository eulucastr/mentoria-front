-- Bancas (exam boards) in the catalog: name, logo and their exams.
-- Run once in the Supabase SQL editor, after admin-catalog.sql. Safe to run again.

create table if not exists public.catalog_boards (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  -- Public URL of the logo in the board-logos bucket; empty when there is none.
  logo_url text not null default '',
  created_at timestamptz not null default now()
);
-- One banca per name, ignoring case and outer spaces.
create unique index if not exists catalog_boards_name_key on public.catalog_boards (lower(btrim(name)));

alter table public.catalog_exams
  add column if not exists board_id uuid references public.catalog_boards (id) on delete set null;
create index if not exists catalog_exams_board_idx on public.catalog_exams (board_id);

-- Turn the bancas typed into catalog exams into banca records, link each exam, then drop the old text column.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'catalog_exams' and column_name = 'board'
  ) then
    insert into public.catalog_boards (name)
    select distinct on (lower(btrim(board))) btrim(board)
    from public.catalog_exams
    where btrim(board) <> ''
    order by lower(btrim(board)), btrim(board)
    on conflict ((lower(btrim(name)))) do nothing;

    update public.catalog_exams e
    set board_id = b.id
    from public.catalog_boards b
    where e.board_id is null and lower(btrim(e.board)) = lower(btrim(b.name));

    alter table public.catalog_exams drop column board;
  end if;
end $$;

-- Everyone signed in reads the bancas; only admins change them.
alter table public.catalog_boards enable row level security;
drop policy if exists "Signed-in users read the catalog" on public.catalog_boards;
drop policy if exists "Admins manage the catalog" on public.catalog_boards;
create policy "Signed-in users read the catalog" on public.catalog_boards
  for select to authenticated using (true);
create policy "Admins manage the catalog" on public.catalog_boards
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- Logos ----------
-- Public bucket: anyone can view a logo by its URL. Only admins upload, replace or delete.
-- No SVG: an SVG file can carry scripts that run when its link is opened directly.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('board-logos', 'board-logos', true, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admins read board logos" on storage.objects;
drop policy if exists "Admins upload board logos" on storage.objects;
drop policy if exists "Admins update board logos" on storage.objects;
drop policy if exists "Admins delete board logos" on storage.objects;

-- Public URLs need no policy; this lets admins replace and delete files through the API.
create policy "Admins read board logos" on storage.objects
  for select to authenticated
  using (bucket_id = 'board-logos' and (select public.is_admin()));

create policy "Admins upload board logos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'board-logos' and (select public.is_admin()));

create policy "Admins update board logos" on storage.objects
  for update to authenticated
  using (bucket_id = 'board-logos' and (select public.is_admin()))
  with check (bucket_id = 'board-logos' and (select public.is_admin()));

create policy "Admins delete board logos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'board-logos' and (select public.is_admin()));
