-- Ranking per catalog exam, for the users currently studying it.
-- Run once in the Supabase SQL editor, after admin-catalog.sql and the ranking script. Safe to run again.
-- Run it BEFORE deploying the app version that reads exams.catalog_exam_id.

-- 1. Which catalog exam a user's exam corresponds to (set when copied from "Usar um modelo", or by the user).
alter table public.exams
  add column if not exists catalog_exam_id uuid references public.catalog_exams (id) on delete set null;
create index if not exists exams_catalog_exam_idx on public.exams (catalog_exam_id);

-- 2. Link earlier copies: same name as exactly one catalog exam, ignoring case and outer spaces.
update public.exams e
set catalog_exam_id = c.id
from public.catalog_exams c
where e.catalog_exam_id is null
  and lower(btrim(e.name)) = lower(btrim(c.name))
  and (select count(*) from public.catalog_exams c2 where lower(btrim(c2.name)) = lower(btrim(c.name))) = 1;

-- 3. The users in an exam's ranking: those whose current exam is linked to it, with their own exam's id.
-- Answers only users who are in it themselves, so the ranking is exclusive to them.
create or replace function public.exam_ranking_members(p_catalog_exam_id uuid)
returns table (user_id uuid, exam_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  with members as (
    select u.user_id, e.id as exam_id
    from public.users u
    join public.exams e on e.id = u.current_exam_id and e.user_id = u.user_id
    where e.catalog_exam_id = p_catalog_exam_id
  )
  select m.user_id, m.exam_id
  from members m
  where exists (select 1 from members me where me.user_id = (select auth.uid()));
$$;
-- Internal: used by the functions below, never called from the app.
revoke execute on function public.exam_ranking_members(uuid) from public, anon, authenticated;

-- 4. How many users are studying the exam now (0 for users who are not among them).
create or replace function public.count_exam_students(p_catalog_exam_id uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) from public.exam_ranking_members(p_catalog_exam_id);
$$;
revoke execute on function public.count_exam_students(uuid) from public, anon;
grant execute on function public.count_exam_students(uuid) to authenticated;

-- 5. Totals of those users, counting only study recorded for that exam. Same rules and privacy as get_ranking:
-- totals only, never raw rows or user ids; name and photo as each user chose.
create or replace function public.get_exam_ranking(
  p_catalog_exam_id uuid,
  p_metric text,
  p_start timestamptz,
  p_end timestamptz,
  p_limit int default 50
)
returns table (rank_position bigint, display_name text, avatar_url text, total bigint, is_me boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with totals as (
    select
      u.user_id,
      coalesce(
        nullif(btrim(u.display_name), ''),
        case
          when cardinality(n.words) > 1 then n.words[1] || ' ' || upper(left(n.words[cardinality(n.words)], 1)) || '.'
          else n.words[1]
        end,
        'Estudante'
      ) as display_name,
      case when u.hide_ranking_avatar then null else nullif(u.avatar_url, '') end as avatar_url,
      case p_metric
        when 'questions' then (
          select coalesce(sum(r.questions_answered), 0)
          from public.session_reports r
          where r.user_id = m.user_id and r.exam_id = m.exam_id and r.ended_at >= p_start and r.ended_at < p_end
        )
        when 'hours' then (
          select coalesce(sum(s.duration_seconds), 0)
          from public.timer_sessions s
          where s.user_id = m.user_id and s.exam_id = m.exam_id and s.mode = 'focus'
            and s.ended_at >= p_start and s.ended_at < p_end
        )
      end::bigint as total
    from public.exam_ranking_members(p_catalog_exam_id) m
    join public.users u on u.user_id = m.user_id
    cross join lateral (
      select regexp_split_to_array(nullif(btrim(u.full_name), ''), '\s+') as words
    ) n
  ),
  ranked as (
    select
      rank() over (order by t.total desc) as rank_position,
      t.display_name,
      t.avatar_url,
      t.total,
      t.user_id = (select auth.uid()) as is_me
    from totals t
    where t.total > 0
  )
  select ranked.rank_position, ranked.display_name, ranked.avatar_url, ranked.total, ranked.is_me
  from ranked
  where ranked.rank_position <= least(greatest(p_limit, 1), 100) or ranked.is_me
  order by ranked.rank_position, ranked.display_name;
$$;
revoke execute on function public.get_exam_ranking(uuid, text, timestamptz, timestamptz, int) from public, anon;
grant execute on function public.get_exam_ranking(uuid, text, timestamptz, timestamptz, int) to authenticated;
