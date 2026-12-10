import { importLocalData, hasLocalData } from '@/lib/local-import';
import { setRemoteUser } from '@/lib/remote';
import { replaceSessionReports } from '@/lib/session-reports';
import { replaceSessions, uploadPendingSession } from '@/lib/sessions';
import { EMPTY_STUDY_DATA, examFromRow, replaceStudyData } from '@/lib/study-store';
import { supabase } from '@/lib/supabase';
import { DEFAULT_TIMER_SETTINGS, parseTimerSettings, replaceTimerSettings } from '@/lib/timer-settings';
import type { Discipline } from '@/types/discipline';
import type { ExamDiscipline } from '@/types/exam-discipline';
import type { ExamExcludedTopic } from '@/types/exam-excluded-topic';
import type { ExamTopicPosition } from '@/types/exam-topic-position';
import type { SessionReport } from '@/types/session-report';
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
  const [exams, disciplines, topics, examDisciplines, examExcludedTopics, examTopicPositions, sessions, reports, user] =
    await Promise.all([
      fetchRows<Parameters<typeof examFromRow>[0]>('exams', 'id, name, board, exam_date, created_at', ['created_at', 'id']),
      fetchRows<Discipline>('disciplines', 'id, name, created_at', ['created_at', 'id']),
      fetchRows<Topic>('topics', 'id, discipline_id, name, studied, created_at', ['created_at', 'id']),
      fetchRows<ExamDiscipline>('exam_disciplines', 'exam_id, discipline_id', ['exam_id', 'discipline_id']),
      fetchRows<ExamExcludedTopic>('exam_excluded_topics', 'exam_id, topic_id', ['exam_id', 'topic_id']),
      fetchRows<ExamTopicPosition>(
        'exam_topic_positions',
        'exam_id, topic_id, position',
        ['exam_id', 'topic_id'],
      ),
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
      supabase
        .from('users')
        .select('timer_type, focus_minutes, break_minutes, cycles, current_exam_id')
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
    settings: user.data ? parseTimerSettings(user.data) : DEFAULT_TIMER_SETTINGS,
  };
}

function show(loaded: Awaited<ReturnType<typeof fetchAll>>) {
  replaceStudyData(loaded.study);
  replaceSessions(loaded.sessions);
  replaceSessionReports(loaded.reports);
  replaceTimerSettings(loaded.settings);
}

async function load(userId: string) {
  let loaded = await fetchAll(userId);

  const isEmpty =
    !loaded.study.exams.length &&
    !loaded.study.disciplines.length &&
    !loaded.sessions.length &&
    !loaded.reports.length;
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
  replaceTimerSettings(DEFAULT_TIMER_SETTINGS);
}
