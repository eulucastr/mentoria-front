import type { SessionReport } from '@/types/session-report';

/**
 * Groups the questions from session reports by period and by discipline.
 * Dates are the user's local calendar days; weeks start on Monday.
 */

export type Span = 'week' | 'month' | 'year';

export interface Period {
  span: Span;
  /** First moment of the period, local time. */
  start: Date;
  /** First moment after the period. */
  end: Date;
}

export interface QuestionBucket {
  /** Short axis label: "Seg 7", "15" or "jan". */
  label: string;
  /** Full label for the tooltip: "segunda, 7 de dezembro". */
  title: string;
  questions: number;
}

export interface DisciplineQuestions {
  /** null for questions saved without a discipline. */
  disciplineId: string | null;
  questions: number;
  sessions: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

export function periodContaining(span: Span, date: Date): Period {
  if (span === 'week') {
    const start = addDays(startOfDay(date), -((date.getDay() + 6) % 7));
    return { span, start, end: addDays(start, 7) };
  }
  if (span === 'month') {
    return {
      span,
      start: new Date(date.getFullYear(), date.getMonth(), 1),
      end: new Date(date.getFullYear(), date.getMonth() + 1, 1),
    };
  }
  return { span, start: new Date(date.getFullYear(), 0, 1), end: new Date(date.getFullYear() + 1, 0, 1) };
}

/** The period `by` steps before (negative) or after (positive) this one. */
export function shiftPeriod(period: Period, by: number): Period {
  const { span, start } = period;
  const date =
    span === 'week'
      ? addDays(start, 7 * by)
      : span === 'month'
        ? new Date(start.getFullYear(), start.getMonth() + by, 1)
        : new Date(start.getFullYear() + by, 0, 1);
  return periodContaining(span, date);
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const monthShort = (date: Date) => date.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');

/** "7–13 dez 2026", "29 dez – 4 jan 2027", "dezembro de 2026" or "2026". */
export function periodLabel(period: Period): string {
  const { span, start } = period;
  if (span === 'year') return String(start.getFullYear());
  if (span === 'month') return start.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const last = addDays(start, 6);
  return start.getMonth() === last.getMonth()
    ? `${start.getDate()}–${last.getDate()} ${monthShort(last)} ${last.getFullYear()}`
    : `${start.getDate()} ${monthShort(start)} – ${last.getDate()} ${monthShort(last)} ${last.getFullYear()}`;
}

/** Reports that ended within the period, for one exam or (examId null) all of them. */
export function reportsIn(reports: SessionReport[], period: Period, examId: string | null): SessionReport[] {
  return reports.filter((r) => {
    const ended = new Date(r.ended_at);
    return ended >= period.start && ended < period.end && (examId === null || r.exam_id === examId);
  });
}

export const totalQuestions = (reports: SessionReport[]) => reports.reduce((sum, r) => sum + r.questions_answered, 0);

/** One bucket per day (week, month) or per month (year), in order, including empty ones. */
export function questionBuckets(reports: SessionReport[], period: Period): QuestionBucket[] {
  const { span, start, end } = period;
  if (span === 'year') {
    const buckets = Array.from({ length: 12 }, (_, month) => {
      const date = new Date(start.getFullYear(), month, 1);
      return {
        label: monthShort(date),
        title: date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }),
        questions: 0,
      };
    });
    reports.forEach((r) => (buckets[new Date(r.ended_at).getMonth()].questions += r.questions_answered));
    return buckets;
  }

  const days = Math.round((end.getTime() - start.getTime()) / DAY_MS);
  const buckets = Array.from({ length: days }, (_, i) => {
    const date = addDays(start, i);
    return {
      label:
        span === 'week'
          ? `${capitalize(date.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''))} ${date.getDate()}`
          : String(date.getDate()),
      title: date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }),
      questions: 0,
    };
  });
  reports.forEach((r) => {
    const index = Math.round((startOfDay(new Date(r.ended_at)).getTime() - start.getTime()) / DAY_MS);
    if (buckets[index]) buckets[index].questions += r.questions_answered;
  });
  return buckets;
}

/** Questions and sessions per discipline, most questions first. Disciplines with no questions are left out. */
export function questionsByDiscipline(reports: SessionReport[]): DisciplineQuestions[] {
  const byId = new Map<string | null, DisciplineQuestions>();
  reports.forEach((r) => {
    const entry = byId.get(r.discipline_id) ?? { disciplineId: r.discipline_id, questions: 0, sessions: 0 };
    entry.questions += r.questions_answered;
    entry.sessions += 1;
    byId.set(r.discipline_id, entry);
  });
  return [...byId.values()].filter((d) => d.questions > 0).sort((a, b) => b.questions - a.questions);
}

/** Days of the period that have started by `now`; at least 1. */
export function elapsedDays(period: Period, now: Date): number {
  const until = Math.min(period.end.getTime(), addDays(startOfDay(now), 1).getTime());
  return Math.max(1, Math.round((until - period.start.getTime()) / DAY_MS));
}
