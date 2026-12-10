import { supabase } from '@/lib/supabase';
import { parseTimerSettings } from '@/lib/timer-settings';
import { snakeKeys, snakeRows } from '@/utils/snakeKeys';
import type { Discipline } from '@/types/discipline';
import type { Exam } from '@/types/exam';
import type { ExamDiscipline } from '@/types/exam-discipline';
import type { ExamExcludedTopic } from '@/types/exam-excluded-topic';
import type { ExamTopicPosition } from '@/types/exam-topic-position';
import type { SessionReport } from '@/types/session-report';
import type { TimerSession } from '@/types/timer-session';
import type { Topic } from '@/types/topic';

/**
 * One-time upload of the data the app used to keep only in this browser's localStorage.
 * It runs when an account with no data in Supabase signs in, keeps the same ids, and
 * deletes the browser copy once everything is saved.
 */

const KEYS = {
  study: 'mentoria:study-data',
  sessions: 'mentoria:timer-sessions',
  reports: 'mentoria:session-reports',
  settings: 'mentoria:timer-settings',
};

function read(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export const hasLocalData = () => Object.values(KEYS).some((key) => localStorage.getItem(key) !== null);

const uniqueBy = <T>(rows: T[], key: (row: T) => string) => [...new Map(rows.map((row) => [key(row), row])).values()];

async function insert(table: string, rows: object[]) {
  if (!rows.length) return;
  const { error } = await supabase.from(table).insert(rows);
  if (error) throw error;
}

/** Uploads the localStorage data. Rows pointing to something that no longer exists are dropped or unlinked. */
export async function importLocalData(userId: string) {
  const study = snakeKeys<Record<string, unknown>>(read(KEYS.study)) ?? {};

  const disciplines = snakeRows<Discipline>(study.disciplines).map(({ id, name, created_at }) => ({ id, name, created_at }));
  const disciplineIds = new Set(disciplines.map((d) => d.id));

  const topics = snakeRows<Topic>(study.topics)
    .filter((t) => disciplineIds.has(t.discipline_id))
    .map(({ id, discipline_id, name, studied, created_at }) => ({ id, discipline_id, name, studied: studied ?? false, created_at }));
  const topicIds = new Set(topics.map((t) => t.id));

  const exams = snakeRows<Exam>(study.exams).map(({ id, name, board, exam_date, created_at }) => ({
    id,
    name,
    board: board ?? '',
    exam_date: exam_date || null,
    created_at,
  }));
  const examIds = new Set(exams.map((e) => e.id));

  const examDisciplines = uniqueBy(
    snakeRows<ExamDiscipline>(study.exam_disciplines).filter((l) => examIds.has(l.exam_id) && disciplineIds.has(l.discipline_id)),
    (l) => `${l.exam_id}:${l.discipline_id}`,
  ).map(({ exam_id, discipline_id }) => ({ exam_id, discipline_id }));
  const linkedTopic = (row: { exam_id: string; topic_id: string }) => examIds.has(row.exam_id) && topicIds.has(row.topic_id);
  const excluded = uniqueBy(snakeRows<ExamExcludedTopic>(study.exam_excluded_topics).filter(linkedTopic), (e) => `${e.exam_id}:${e.topic_id}`)
    .map(({ exam_id, topic_id }) => ({ exam_id, topic_id }));
  const positions = uniqueBy(
    snakeRows<ExamTopicPosition>(study.exam_topic_positions).filter((p) => linkedTopic(p) && p.position >= 0),
    (p) => `${p.exam_id}:${p.topic_id}`,
  ).map(({ exam_id, topic_id, position }) => ({ exam_id, topic_id, position }));

  const keep = (ids: Set<string>, id: string | null | undefined) => (id && ids.has(id) ? id : null);
  const sessions = snakeRows<TimerSession>(read(KEYS.sessions))
    .filter((s) => s.duration_seconds > 0)
    .map((s) => ({
      id: s.id,
      mode: s.mode,
      started_at: s.started_at,
      ended_at: s.ended_at,
      duration_seconds: s.duration_seconds,
      discipline_id: keep(disciplineIds, s.discipline_id),
      topic_id: keep(topicIds, s.topic_id),
      exam_id: keep(examIds, s.exam_id),
    }));
  const reports = snakeRows<SessionReport>(read(KEYS.reports)).map((r) => ({
    id: r.id,
    ended_at: r.ended_at,
    discipline_id: keep(disciplineIds, r.discipline_id),
    exam_id: keep(examIds, r.exam_id),
    completed_topic_ids: r.completed_topic_ids ?? [],
    questions_answered: r.questions_answered ?? 0,
  }));

  // Parents before the rows that point to them.
  await insert('disciplines', disciplines);
  await insert('topics', topics);
  await insert('exams', exams);
  await insert('exam_disciplines', examDisciplines);
  await insert('exam_excluded_topics', excluded);
  await insert('exam_topic_positions', positions);
  await insert('timer_sessions', sessions);
  await insert('session_reports', reports);

  const savedSettings = read(KEYS.settings);
  const { error } = await supabase.from('users').upsert(
    {
      user_id: userId,
      ...(savedSettings ? parseTimerSettings(snakeKeys(savedSettings)) : {}),
      current_exam_id: keep(examIds, study.current_exam_id as string | null | undefined),
    },
    { onConflict: 'user_id' },
  );
  if (error) throw error;

  Object.values(KEYS).forEach((key) => localStorage.removeItem(key));
}
