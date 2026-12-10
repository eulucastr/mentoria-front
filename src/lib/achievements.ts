import { dayKey } from '@/lib/study-stats';
import type { Achievement, AchievementCategory } from '@/types/achievement';
import type { SessionReport } from '@/types/session-report';
import type { StudyData } from '@/types/study-data';
import type { StudyPlansData } from '@/types/study-plan';
import type { TimerSession } from '@/types/timer-session';

/**
 * Achievements are worked out from the study history every time, so past study counts and nothing
 * needs saving. Each one also gets the moment it was reached, replayed from that history.
 * Everything counts across all exams.
 */

export interface AchievementInput {
  sessions: TimerSession[];
  reports: SessionReport[];
  study: StudyData;
  plans: StudyPlansData;
}

export const CATEGORIES: { value: AchievementCategory; label: string }[] = [
  { value: 'hours', label: 'Horas estudadas' },
  { value: 'questions', label: 'Questões resolvidas' },
  { value: 'streak', label: 'Sequência de dias' },
  { value: 'days', label: 'Dias estudados' },
  { value: 'topics', label: 'Tópicos concluídos' },
  { value: 'sessions', label: 'Sessões encerradas' },
  { value: 'special', label: 'Especiais' },
];

const HOURS = [1, 10, 50, 100, 250, 500, 1000];
const QUESTIONS = [10, 100, 500, 1000, 5000, 10000];
const STREAK = [3, 7, 14, 30, 60, 100];
const DAYS = [10, 30, 100, 365];
const TOPICS = [1, 10, 50, 100, 250];
const SESSIONS = [1, 10, 50, 100, 500];
const MARATHON_SECONDS = 5 * 3600;

const formatNumber = (n: number) => n.toLocaleString('pt-BR');
const plural = (n: number, one: string, many: string) => `${formatNumber(n)} ${n === 1 ? one : many}`;

/** A running total: each event adds an amount at a moment, in time order. */
interface Step {
  at: string;
  total: number;
}

function runningTotal(events: { at: string; amount: number }[]): Step[] {
  let total = 0;
  return [...events].sort((a, b) => a.at.localeCompare(b.at)).map((e) => ({ at: e.at, total: (total += e.amount) }));
}

/** When a running total first reached the target, or null. */
const reachedAt = (steps: Step[], target: number) => steps.find((s) => s.total >= target)?.at ?? null;

function tier(
  category: AchievementCategory,
  target: number,
  current: number,
  steps: Step[],
  name: string,
  description: string,
): Achievement {
  const unlocked = current >= target;
  return {
    id: `${category}-${target}`,
    category,
    name,
    description,
    current: Math.min(current, target),
    target,
    unlocked,
    unlocked_at: unlocked ? reachedAt(steps, target) : null,
  };
}

function special(
  id: string,
  name: string,
  description: string,
  current: number,
  target: number,
  unlocked_at: string | null,
): Achievement {
  return {
    id: `special-${id}`,
    category: 'special',
    name,
    description,
    current: Math.min(current, target),
    target,
    unlocked: current >= target,
    unlocked_at: current >= target ? unlocked_at : null,
  };
}

const dateOfKey = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** Studied days in order, with the date each day-in-a-row run first reached each length. */
function streakSteps(dayKeys: string[]): Step[] {
  const steps: Step[] = [];
  let run = 0;
  let best = 0;
  let previous: Date | null = null;
  for (const key of dayKeys) {
    const date = dateOfKey(key);
    const next = previous && new Date(previous.getFullYear(), previous.getMonth(), previous.getDate() + 1);
    run = next && dayKey(next) === key ? run + 1 : 1;
    if (run > best) {
      best = run;
      steps.push({ at: date.toISOString(), total: best });
    }
    previous = date;
  }
  return steps;
}

const earliest = (dates: string[]) => (dates.length ? [...dates].sort()[0] : null);

export function computeAchievements({ sessions, reports, study, plans }: AchievementInput): Achievement[] {
  const focus = sessions
    .filter((s) => s.mode === 'focus' && s.duration_seconds > 0)
    .sort((a, b) => a.started_at.localeCompare(b.started_at));
  const sortedReports = [...reports].sort((a, b) => a.ended_at.localeCompare(b.ended_at));

  // Hours
  const hourSteps = runningTotal(focus.map((s) => ({ at: s.ended_at, amount: s.duration_seconds / 3600 })));
  const hours = hourSteps.at(-1)?.total ?? 0;

  // Questions and ended sessions
  const questionSteps = runningTotal(sortedReports.map((r) => ({ at: r.ended_at, amount: r.questions_answered })));
  const questions = questionSteps.at(-1)?.total ?? 0;
  const sessionSteps = sortedReports.map((r, i) => ({ at: r.ended_at, total: i + 1 }));

  // Topics: progress from the studied marks; dates from the sessions where topics were completed.
  const topicIds = new Set(study.topics.map((t) => t.id));
  const seenTopics = new Set<string>();
  const topicSteps: Step[] = [];
  sortedReports.forEach((r) =>
    r.completed_topic_ids.forEach((id) => {
      if (!topicIds.has(id) || seenTopics.has(id)) return;
      seenTopics.add(id);
      topicSteps.push({ at: r.ended_at, total: seenTopics.size });
    }),
  );
  const topics = study.topics.filter((t) => t.studied).length;

  // Days, streaks and the biggest day
  const byDay = new Map<string, number>();
  const marathon: Step[] = [];
  let bestDay = 0;
  focus.forEach((s) => {
    const key = dayKey(new Date(s.started_at));
    const total = (byDay.get(key) ?? 0) + s.duration_seconds;
    byDay.set(key, total);
    if (total > bestDay) {
      bestDay = total;
      marathon.push({ at: s.ended_at, total });
    }
  });
  const dayKeys = [...byDay.keys()].sort();
  const daySteps = dayKeys.map((key, i) => ({ at: dateOfKey(key).toISOString(), total: i + 1 }));
  const streak = streakSteps(dayKeys);
  const bestStreak = streak.at(-1)?.total ?? 0;

  // Time of day: study started from 4h to before 6h, or from 23h to before 4h.
  const hourOf = (s: TimerSession) => new Date(s.started_at).getHours();
  const early = focus.find((s) => hourOf(s) >= 4 && hourOf(s) < 6);
  const late = focus.find((s) => hourOf(s) >= 23 || hourOf(s) < 4);

  // A weekend with study on both Saturday and the Sunday after it.
  const weekend = dayKeys.find((key) => {
    const date = dateOfKey(key);
    if (date.getDay() !== 0) return false;
    return byDay.has(dayKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1)));
  });

  const firstExam = earliest(study.exams.map((e) => e.created_at));
  const firstPlan = earliest(plans.plans.map((p) => p.created_at));

  return [
    ...HOURS.map((n) =>
      tier(
        'hours',
        n,
        hours,
        hourSteps,
        n === 1 ? 'Primeira hora' : `${formatNumber(n)} horas`,
        `Estude ${plural(n, 'hora', 'horas')} no total`,
      ),
    ),
    ...QUESTIONS.map((n) =>
      tier(
        'questions',
        n,
        questions,
        questionSteps,
        `${formatNumber(n)} questões`,
        `Resolva ${formatNumber(n)} questões no total`,
      ),
    ),
    ...STREAK.map((n) =>
      tier('streak', n, bestStreak, streak, `${n} dias seguidos`, `Estude ${n} dias seguidos, sem pular nenhum`),
    ),
    ...DAYS.map((n) =>
      tier('days', n, dayKeys.length, daySteps, `${n} dias de estudo`, `Estude em ${n} dias diferentes`),
    ),
    ...TOPICS.map((n) =>
      tier(
        'topics',
        n,
        topics,
        topicSteps,
        n === 1 ? 'Primeiro tópico' : `${n} tópicos`,
        `Conclua ${plural(n, 'tópico', 'tópicos')}`,
      ),
    ),
    ...SESSIONS.map((n) =>
      tier(
        'sessions',
        n,
        sortedReports.length,
        sessionSteps,
        n === 1 ? 'Primeira sessão' : `${n} sessões`,
        `Encerre ${plural(n, 'sessão de estudo', 'sessões de estudo')} com o botão de parar`,
      ),
    ),
    special('first-exam', 'Primeiro concurso', 'Cadastre seu primeiro concurso', study.exams.length, 1, firstExam),
    special('first-plan', 'Plano traçado', 'Crie seu primeiro plano de estudos', plans.plans.length, 1, firstPlan),
    special(
      'early-bird',
      'Madrugador',
      'Comece a estudar entre 4h e 6h da manhã',
      early ? 1 : 0,
      1,
      early?.started_at ?? null,
    ),
    special('night-owl', 'Coruja', 'Estude depois das 23h', late ? 1 : 0, 1, late?.started_at ?? null),
    special(
      'marathon',
      'Maratona',
      'Estude 5 horas em um único dia',
      bestDay / 3600,
      MARATHON_SECONDS / 3600,
      reachedAt(marathon, MARATHON_SECONDS),
    ),
    special(
      'weekend',
      'Fim de semana produtivo',
      'Estude no sábado e no domingo do mesmo fim de semana',
      weekend ? 1 : 0,
      1,
      weekend ? dateOfKey(weekend).toISOString() : null,
    ),
  ];
}

/** "37h de 50h", "370 de 500", "5 de 7 dias". */
export function progressLabel({ category, current, target, id }: Achievement): string {
  if (category === 'hours' || id === 'special-marathon') return `${Math.floor(current)}h de ${formatNumber(target)}h`;
  if (category === 'streak' || category === 'days') return `${current} de ${target} dias`;
  if (category === 'special') return current >= target ? 'Concluída' : 'Ainda não';
  return `${formatNumber(current)} de ${formatNumber(target)}`;
}

/** The locked achievements nearest to done, by share of the target reached. */
export function nextAchievements(achievements: Achievement[], count: number): Achievement[] {
  return achievements
    .filter((a) => !a.unlocked && a.current > 0)
    .sort((a, b) => b.current / b.target - a.current / a.target)
    .slice(0, count);
}
