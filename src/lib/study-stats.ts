import type { Period } from '@/lib/question-stats';
import { getExamDisciplines, getExamTopics } from '@/lib/study-store';
import type { ExamProgress } from '@/types/study-progress';
import type { SessionReport } from '@/types/session-report';
import type { StudyData } from '@/types/study-data';
import type { TimerSession } from '@/types/timer-session';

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
    if (examId !== undefined && session.exam_id !== examId) return total;

    const start = new Date(session.started_at).getTime();
    const end = new Date(session.ended_at).getTime();
    if (end <= windowStart) return total;
    if (start >= windowStart) return total + session.duration_seconds;

    return total + Math.round((end - windowStart) / 1000);
  }, 0);
}

/** Questions registered when ending sessions. examId: only that exam's reports (undefined = any exam). */
export function questionsAnswered(reports: SessionReport[], { examId }: { examId?: string | null } = {}): number {
  return reports.reduce(
    (total, report) => (examId !== undefined && report.exam_id !== examId ? total : total + report.questions_answered),
    0,
  );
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

/*
 * Statistics page. A timer session counts on the local day and hour it started: sessions split on
 * every pause and turn, so they are short and rarely cross midnight.
 */

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const monthShort = (date: Date) => date.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');

/** Local calendar day as "2026-12-10". */
export const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const matchesExam = (session: TimerSession, examId: string | null) => examId === null || session.exam_id === examId;
const isFocus = (session: TimerSession) => session.mode === 'focus';

/** Sessions of any mode that started within the period, for one exam or (examId null) all of them. */
export function sessionsIn(sessions: TimerSession[], period: Period, examId: string | null): TimerSession[] {
  return sessions.filter((s) => {
    const started = new Date(s.started_at);
    return started >= period.start && started < period.end && matchesExam(s, examId);
  });
}

export const totalSeconds = (sessions: TimerSession[]) => sessions.reduce((sum, s) => sum + s.duration_seconds, 0);

/** Focus seconds per local day. */
export function focusByDay(sessions: TimerSession[], examId: string | null): Map<string, number> {
  const byDay = new Map<string, number>();
  sessions.forEach((s) => {
    if (!isFocus(s) || !matchesExam(s, examId) || s.duration_seconds <= 0) return;
    const key = dayKey(new Date(s.started_at));
    byDay.set(key, (byDay.get(key) ?? 0) + s.duration_seconds);
  });
  return byDay;
}

/** Number of days with any focus time. */
export const daysStudied = (sessions: TimerSession[]) => focusByDay(sessions, null).size;

/**
 * Days in a row with study. The current streak ends today, or yesterday while today has no study yet,
 * so it doesn't drop to zero in the morning.
 */
export function studyStreaks(byDay: Map<string, number>, now: Date): { current: number; best: number } {
  let current = 0;
  let day = startOfDay(now);
  if (!byDay.has(dayKey(day))) day = addDays(day, -1);
  while (byDay.has(dayKey(day))) {
    current += 1;
    day = addDays(day, -1);
  }

  const keys = [...byDay.keys()].sort();
  let best = 0;
  let run = 0;
  let previous: Date | null = null;
  for (const key of keys) {
    const [y, m, d] = key.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    run = previous && dayKey(addDays(previous, 1)) === key ? run + 1 : 1;
    best = Math.max(best, run);
    previous = date;
  }
  return { current, best: Math.max(best, current) };
}

export interface TimeBucket {
  /** Short axis label: "Seg 7", "15" or "jan". */
  label: string;
  /** Full label for the tooltip. */
  title: string;
  /** Focus hours, for the chart. */
  hours: number;
}

/** Focus hours per day (week, month) or per month (year), in order, including empty ones. */
export function timeBuckets(sessions: TimerSession[], period: Period): TimeBucket[] {
  const { span, start, end } = period;
  const focus = sessions.filter(isFocus);
  if (span === 'year') {
    const seconds = Array<number>(12).fill(0);
    focus.forEach((s) => (seconds[new Date(s.started_at).getMonth()] += s.duration_seconds));
    return seconds.map((sec, month) => {
      const date = new Date(start.getFullYear(), month, 1);
      return {
        label: monthShort(date),
        title: date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }),
        hours: sec / 3600,
      };
    });
  }

  const days = Math.round((end.getTime() - start.getTime()) / DAY_MS);
  const seconds = Array<number>(days).fill(0);
  focus.forEach((s) => {
    const index = Math.round((startOfDay(new Date(s.started_at)).getTime() - start.getTime()) / DAY_MS);
    if (index >= 0 && index < days) seconds[index] += s.duration_seconds;
  });
  return seconds.map((sec, i) => {
    const date = addDays(start, i);
    return {
      label:
        span === 'week'
          ? `${capitalize(date.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''))} ${date.getDate()}`
          : String(date.getDate()),
      title: date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }),
      hours: sec / 3600,
    };
  });
}

/** Focus seconds per discipline, most first. null collects sessions without a discipline. */
export function timeByDiscipline(sessions: TimerSession[]): { disciplineId: string | null; seconds: number }[] {
  const byId = new Map<string | null, number>();
  sessions.filter(isFocus).forEach((s) => {
    const id = s.discipline_id ?? null;
    byId.set(id, (byId.get(id) ?? 0) + s.duration_seconds);
  });
  return [...byId.entries()]
    .map(([disciplineId, seconds]) => ({ disciplineId, seconds }))
    .filter((d) => d.seconds > 0)
    .sort((a, b) => b.seconds - a.seconds);
}

export const WEEKDAY_SHORT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
export const WEEKDAY_PLURAL = [
  'às segundas',
  'às terças',
  'às quartas',
  'às quintas',
  'às sextas',
  'aos sábados',
  'aos domingos',
];

/** Focus seconds per weekday, Monday first. */
export function timeByWeekday(sessions: TimerSession[]): number[] {
  const seconds = Array<number>(7).fill(0);
  sessions.filter(isFocus).forEach((s) => (seconds[(new Date(s.started_at).getDay() + 6) % 7] += s.duration_seconds));
  return seconds;
}

/** Focus seconds per hour of the day, 0–23, each session spread over the hours it covered. */
export function timeByHour(sessions: TimerSession[]): number[] {
  const seconds = Array<number>(24).fill(0);
  sessions.filter(isFocus).forEach((s) => {
    let at = new Date(s.started_at).getTime();
    let left = s.duration_seconds;
    while (left > 0) {
      const date = new Date(at);
      const nextHour = new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours() + 1).getTime();
      const part = Math.min(left, Math.max(1, Math.round((nextHour - at) / 1000)));
      seconds[date.getHours()] += part;
      left -= part;
      at += part * 1000;
    }
  });
  return seconds;
}

/** Index of the largest value, or null when all are zero. */
export function busiest(values: number[]): number | null {
  let best: number | null = null;
  values.forEach((v, i) => {
    if (v > 0 && (best === null || v > values[best])) best = i;
  });
  return best;
}

/** Start hour of the two-hour window with the most study, or null when there is none. */
export function busiestTwoHours(byHour: number[]): number | null {
  return busiest(byHour.map((v, h) => v + (byHour[h + 1] ?? 0)));
}

export interface FocusSummary {
  focusSeconds: number;
  breakSeconds: number;
  /** Focus blocks: the timer splits one on every pause and turn. */
  focusBlocks: number;
  /** Average length of a focus block, in seconds; 0 without blocks. */
  averageBlock: number;
}

export function focusSummary(sessions: TimerSession[]): FocusSummary {
  const focus = sessions.filter((s) => isFocus(s) && s.duration_seconds > 0);
  const focusSeconds = totalSeconds(focus);
  return {
    focusSeconds,
    breakSeconds: totalSeconds(sessions.filter((s) => !isFocus(s))),
    focusBlocks: focus.length,
    averageBlock: focus.length ? Math.round(focusSeconds / focus.length) : 0,
  };
}

export interface CalendarDay {
  key: string;
  date: Date;
  seconds: number;
  /** After today: drawn empty. */
  future: boolean;
}

/** The last `weeks` weeks up to the current one, as Monday-first columns of seven days. */
export function calendarWeeks(byDay: Map<string, number>, now: Date, weeks: number): CalendarDay[][] {
  const today = startOfDay(now);
  const thisMonday = addDays(today, -((today.getDay() + 6) % 7));
  const first = addDays(thisMonday, -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = addDays(first, w * 7 + d);
      const key = dayKey(date);
      return { key, date, seconds: byDay.get(key) ?? 0, future: date > today };
    }),
  );
}

/** Calendar shade, 0 (none) to 4, by hours studied that day: <1h, <2h, <3h, 3h or more. */
export function calendarLevel(seconds: number): 0 | 1 | 2 | 3 | 4 {
  if (seconds <= 0) return 0;
  if (seconds < 3600) return 1;
  if (seconds < 7200) return 2;
  if (seconds < 10800) return 3;
  return 4;
}
