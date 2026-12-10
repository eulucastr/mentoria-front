-- Topics a catalog exam leaves out. Every topic of an exam's disciplines is included unless listed here,
-- so topics added to a discipline later are included automatically.
-- Run once in the Supabase SQL editor, after admin-catalog.sql. Safe to run again.

create table if not exists public.catalog_exam_excluded_topics (
  exam_id uuid not null references public.catalog_exams (id) on delete cascade,
  topic_id uuid not null references public.catalog_topics (id) on delete cascade,
  primary key (exam_id, topic_id)
);
create index if not exists catalog_exam_excluded_topics_topic_idx on public.catalog_exam_excluded_topics (topic_id);

-- Everyone signed in reads it; only admins change it.
alter table public.catalog_exam_excluded_topics enable row level security;
drop policy if exists "Signed-in users read the catalog" on public.catalog_exam_excluded_topics;
drop policy if exists "Admins manage the catalog" on public.catalog_exam_excluded_topics;
create policy "Signed-in users read the catalog" on public.catalog_exam_excluded_topics
  for select to authenticated using (true);
create policy "Admins manage the catalog" on public.catalog_exam_excluded_topics
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
