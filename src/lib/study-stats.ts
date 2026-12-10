import type { SessionReport } from '@/lib/session-reports';
import type { TimerSession } from '@/lib/sessions';
import { getExamDisciplines, getExamTopics, type Discipline, type StudyData } from '@/lib/study-store';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Seconds of study (focus sessions only; breaks don't count).
 * - examId: only sessions recorded while that exam was current (undefined = any exam)
 * - lastDays: only time within the last N days, counted back from `now`. A session that
 *   started before the window counts only for the part inside it.
 */
export function studySeconds(
  sessions: TimerSession[],
  { examId, lastDays, now = new Date() }: { examId?: string | null; lastDays?: number; now?: Date } = {},
): number {
  const windowStart = lastDays ? now.getTime() - lastDays * DAY_MS : -Infinity;

  return sessions.reduce((total, session) => {
    if (session.mode !== 'focus') return total;
    if (examId !== undefined && session.examId !== examId) return total;

    const start = new Date(session.startedAt).getTime();
    const end = new Date(session.endedAt).getTime();
    if (end <= windowStart) return total;
    if (start >= windowStart) return total + session.durationSeconds;

    return total + Math.round((end - windowStart) / 1000);
  }, 0);
}

/** Questions registered when ending sessions. examId: only that exam's reports (undefined = any exam). */
export function questionsAnswered(reports: SessionReport[], { examId }: { examId?: string | null } = {}): number {
  return reports.reduce(
    (total, report) => (examId !== undefined && report.examId !== examId ? total : total + report.questionsAnswered),
    0,
  );
}

export interface DisciplineProgress {
  discipline: Discipline;
  studied: number;
  total: number;
}

export interface ExamProgress {
  studied: number;
  total: number;
  /** 0–100; 0 when the exam has no topics. */
  percent: number;
  disciplines: DisciplineProgress[];
}

/** Topics marked as studied among those the exam includes, across all of its disciplines. */
export function examProgress(data: StudyData, examId: string): ExamProgress {
  const disciplines = getExamDisciplines(data, examId).map((discipline) => {
    const topics = getExamTopics(data, examId, discipline.id);
    return { discipline, total: topics.length, studied: topics.filter((t) => t.studied).length };
  });

  const studied = disciplines.reduce((sum, d) => sum + d.studied, 0);
  const total = disciplines.reduce((sum, d) => sum + d.total, 0);

  return { studied, total, percent: total ? Math.round((studied / total) * 100) : 0, disciplines };
}
