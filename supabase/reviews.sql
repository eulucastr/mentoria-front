-- Revisões: reviews of topics the user schedules for a given day.
-- Run once in the Supabase SQL editor. Safe to run again.
-- Run it BEFORE deploying the app version with the Revisões page, which loads this table.

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Deleting a topic deletes its reviews.
  topic_id uuid not null references public.topics (id) on delete cascade,
  -- The day the review is due, in the user's own calendar.
  due_date date not null,
  -- When the user marked it done; null while pending.
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists reviews_user_due_idx on public.reviews (user_id, due_date);
create index if not exists reviews_topic_idx on public.reviews (topic_id);

-- Each user sees and changes only their own reviews.
alter table public.reviews enable row level security;

drop policy if exists "reviews_own" on public.reviews;
create policy "reviews_own" on public.reviews
  for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
