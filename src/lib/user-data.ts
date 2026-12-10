import { importLocalData, hasLocalData } from '@/lib/local-import';
import { EMPTY_PROFILE, replaceProfile } from '@/lib/profile';
import { setRemoteUser } from '@/lib/remote';
import { replaceReviews } from '@/lib/reviews';
import { replaceSessionReports } from '@/lib/session-reports';
import { replaceSessions, uploadPendingSession } from '@/lib/sessions';
import { EMPTY_STUDY_PLANS, replaceStudyPlans } from '@/lib/study-plans';
import { EMPTY_STUDY_DATA, examFromRow, replaceStudyData } from '@/lib/study-store';
import { supabase } from '@/lib/supabase';
import { DEFAULT_TIMER_SETTINGS, parseTimerSettings, replaceTimerSettings } from '@/lib/timer-settings';
import type { Discipline } from '@/types/discipline';
import type { ExamDiscipline } from '@/types/exam-discipline';
import type { ExamExcludedTopic } from '@/types/exam-excluded-topic';
import type { ExamTopicPosition } from '@/types/exam-topic-position';
import type { Review } from '@/types/review';
import type { SessionReport } from '@/types/session-report';
import type { StudyPlan, StudyPlanAvailability, StudyPlanDiscipline, StudyPlanSlot } from '@/types/study-plan';
import type { TimerSession } from '@/types/timer-session';
import type { Topic } from '@/types/topic';

/** Loads the signed-in user's data from Supabase into the stores, and clears it on sign-out. */

const PAGE_SIZE = 1000;

/** Supabase returns at most 1000 rows per request, so read the table page by page. */
async function fetchRows<T>(table: string, columns: string, orderBy: string[]): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    let query = supabase.from(table).select(columns);
    for (const column of orderBy) query = query.order(column);
    const { data, error } = await query.range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data as T[]));
    if (data.length < PAGE_SIZE) return rows;
  }
}

/** Timestamps come back as "…+00:00"; the app compares ISO strings, so use the same "…Z" form it writes. */
const iso = (value: string) => new Date(value).toISOString();

async function fetchAll(userId: string) {
  const [
    exams,
    disciplines,
    topics,
    examDisciplines,
    examExcludedTopics,
    examTopicPositions,
    sessions,
    reports,
    plans,
    planDisciplines,
    slots,
    availability,
    reviews,
    user,
  ] = await Promise.all([
    fetchRows<Parameters<typeof examFromRow>[0]>('exams', 'id, name, board, exam_date, catalog_exam_id, created_at', [
      'created_at',
      'id',
    ]),
    fetchRows<Discipline>('disciplines', 'id, name, created_at', ['created_at', 'id']),
    fetchRows<Topic>('topics', 'id, discipline_id, name, studied, created_at', ['created_at', 'id']),
    fetchRows<ExamDiscipline>('exam_disciplines', 'exam_id, discipline_id', ['exam_id', 'discipline_id']),
    fetchRows<ExamExcludedTopic>('exam_excluded_topics', 'exam_id, topic_id', ['exam_id', 'topic_id']),
    fetchRows<ExamTopicPosition>('exam_topic_positions', 'exam_id, topic_id, position', ['exam_id', 'topic_id']),
    fetchRows<TimerSession>(
      'timer_sessions',
      'id, mode, started_at, ended_at, duration_seconds, discipline_id, topic_id, exam_id',
      ['started_at', 'id'],
    ),
    fetchRows<SessionReport>(
      'session_reports',
      'id, ended_at, discipline_id, exam_id, completed_topic_ids, questions_answered',
      ['ended_at', 'id'],
    ),
    fetchRows<StudyPlan>(
      'study_plans',
      'id, kind, exam_id, name, weekly_minutes, session_minutes, current_position, completed_cycles, created_at',
      ['created_at', 'id'],
    ),
    fetchRows<StudyPlanDiscipline>('study_plan_disciplines', 'plan_id, discipline_id, importance', [
      'plan_id',
      'discipline_id',
    ]),
    fetchRows<StudyPlanSlot>('study_plan_slots', 'plan_id, position, discipline_id, minutes, weekday, start_minute', [
      'plan_id',
      'position',
    ]),
    fetchRows<StudyPlanAvailability>('study_plan_availability', 'plan_id, weekday, start_minute, end_minute', [
      'plan_id',
      'weekday',
      'start_minute',
    ]),
    fetchRows<Review>('reviews', 'id, topic_id, due_date, completed_at, created_at', ['created_at', 'id']),
    supabase
      .from('users')
      .select(
        'timer_type, focus_minutes, break_minutes, cycles, current_exam_id, active_plan_id, full_name, avatar_url, display_name, hide_ranking_avatar',
      )
      .eq('user_id', userId)
      .maybeSingle(),
  ]);
  if (user.error) throw user.error;

  return {
    study: {
      exams: exams.map((e) => examFromRow({ ...e, created_at: iso(e.created_at) })),
      disciplines: disciplines.map((d) => ({ ...d, created_at: iso(d.created_at) })),
      topics: topics.map((t) => ({ ...t, created_at: iso(t.created_at) })),
      examDisciplines,
      examExcludedTopics,
      examTopicPositions,
      current_exam_id: user.data?.current_exam_id ?? null,
    },
    sessions: sessions.map((s) => ({ ...s, started_at: iso(s.started_at), ended_at: iso(s.ended_at) })),
    reports: reports.map((r) => ({ ...r, ended_at: iso(r.ended_at) })),
    reviews: reviews.map((r) => ({
      ...r,
      completed_at: r.completed_at && iso(r.completed_at),
      created_at: iso(r.created_at),
    })),
    settings: user.data ? parseTimerSettings(user.data) : DEFAULT_TIMER_SETTINGS,
    profile: {
      full_name: user.data?.full_name ?? null,
      avatar_url: user.data?.avatar_url ?? null,
      display_name: user.data?.display_name ?? null,
      hide_ranking_avatar: user.data?.hide_ranking_avatar ?? false,
    },
    plans: {
      plans: plans.map((p) => ({ ...p, created_at: iso(p.created_at) })),
      planDisciplines,
      slots,
      availability,
      active_plan_id: user.data?.active_plan_id ?? null,
    },
  };
}

function show(loaded: Awaited<ReturnType<typeof fetchAll>>) {
  replaceStudyData(loaded.study);
  replaceSessions(loaded.sessions);
  replaceSessionReports(loaded.reports);
  replaceReviews(loaded.reviews);
  replaceTimerSettings(loaded.settings);
  replaceStudyPlans(loaded.plans);
  replaceProfile(loaded.profile);
}

async function load(userId: string) {
  let loaded = await fetchAll(userId);

  const isEmpty =
    !loaded.study.exams.length && !loaded.study.disciplines.length && !loaded.sessions.length && !loaded.reports.length;
  if (isEmpty && hasLocalData()) {
    await importLocalData(userId);
    loaded = await fetchAll(userId);
  }

  const ids = {
    disciplines: new Set(loaded.study.disciplines.map((d) => d.id)),
    topics: new Set(loaded.study.topics.map((t) => t.id)),
    exams: new Set(loaded.study.exams.map((e) => e.id)),
  };
  if (await uploadPendingSession(userId, (table, id) => ids[table].has(id))) loaded = await fetchAll(userId);

  show(loaded);
}

let current: { userId: string; promise: Promise<void> } | null = null;

/** Loads the user's data; calling it again for the same user reuses the load in progress. */
export function loadUserData(userId: string): Promise<void> {
  if (current?.userId === userId) return current.promise;

  setRemoteUser(userId, () => {
    fetchAll(userId).then(show, (error) => console.error('Reload from Supabase failed', error));
  });
  const promise = load(userId).catch((error) => {
    if (current?.userId === userId) current = null;
    throw error;
  });
  current = { userId, promise };
  return promise;
}

/** Empties the stores, so the next person on this browser sees none of this user's data. */
export function clearUserData() {
  current = null;
  setRemoteUser(null, null);
  replaceStudyData(EMPTY_STUDY_DATA);
  replaceSessions([]);
  replaceSessionReports([]);
  replaceReviews([]);
  replaceTimerSettings(DEFAULT_TIMER_SETTINGS);
  replaceStudyPlans(EMPTY_STUDY_PLANS);
  replaceProfile(EMPTY_PROFILE);
}
