import type { Cycle, CycleDiscipline } from '@/lib/study-cycle';
import type { Weekday } from '@/types/study-plan';

/**
 * Builds a weekly plan: each block of available time is cut into sessions of about the chosen
 * length, and the sessions are handed out in time order so that each discipline gets a share of
 * the week's minutes proportional to its importance, and disciplines alternate.
 */

export const WEEKDAYS: { short: string; long: string }[] = [
  { short: 'Seg', long: 'Segunda' },
  { short: 'Ter', long: 'Terça' },
  { short: 'Qua', long: 'Quarta' },
  { short: 'Qui', long: 'Quinta' },
  { short: 'Sex', long: 'Sexta' },
  { short: 'Sáb', long: 'Sábado' },
  { short: 'Dom', long: 'Domingo' },
];

/** Blocks shorter than this are left out. */
export const MIN_BLOCK_MINUTES = 15;
const ROUND_TO = 5;

export interface TimeBlock {
  weekday: Weekday;
  start_minute: number;
  end_minute: number;
}

export interface WeeklySession {
  weekday: Weekday;
  start_minute: number;
  minutes: number;
  discipline_id: string;
}

export interface WeeklyPlan {
  sessions: WeeklySession[];
  /** Same shape as a cycle, so the share bars can show it. */
  shares: Cycle;
}

/** "19:00" */
export const formatClock = (minute: number) =>
  `${String(Math.floor(minute / 60) % 24).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;

const minutesOf = (blocks: TimeBlock[]) => blocks.reduce((sum, b) => sum + b.end_minute - b.start_minute, 0);
export const availableMinutes = (blocks: TimeBlock[]) =>
  minutesOf(blocks.filter((b) => b.end_minute - b.start_minute >= MIN_BLOCK_MINUTES));

/** Cuts one block into sessions as close as possible to `sessionMinutes`, on 5-minute marks. */
function cutBlock(block: TimeBlock, sessionMinutes: number): Omit<WeeklySession, 'discipline_id'>[] {
  const length = block.end_minute - block.start_minute;
  if (length < MIN_BLOCK_MINUTES) return [];
  const count = Math.max(1, Math.round(length / sessionMinutes));
  const edges = Array.from({ length: count + 1 }, (_, i) =>
    i === count ? block.end_minute : block.start_minute + Math.round((i * length) / count / ROUND_TO) * ROUND_TO,
  );
  return edges.slice(0, -1).map((start, i) => ({
    weekday: block.weekday,
    start_minute: start,
    minutes: edges[i + 1] - start,
  }));
}

export function buildWeeklyPlan(
  blocks: TimeBlock[],
  sessionMinutes: number,
  disciplines: CycleDiscipline[],
): WeeklyPlan {
  const times =
    sessionMinutes > 0
      ? [...blocks]
          .sort((a, b) => a.weekday - b.weekday || a.start_minute - b.start_minute)
          .flatMap((block) => cutBlock(block, sessionMinutes))
      : [];
  const total = times.reduce((sum, t) => sum + t.minutes, 0);
  const totalImportance = disciplines.reduce((sum, d) => sum + d.importance, 0);
  const target = disciplines.map((d) => (totalImportance ? (total * d.importance) / totalImportance : 0));
  const assigned = disciplines.map(() => 0);

  // Each session goes to the discipline furthest below its share of the week,
  // never the same as the session just before it when another one is possible.
  let last = -1;
  const sessions: WeeklySession[] = disciplines.length
    ? times.map((time) => {
        const need = (i: number) => (target[i] - assigned[i]) / (target[i] || 1);
        let pick = -1;
        disciplines.forEach((_, i) => {
          if (i === last && disciplines.length > 1) return;
          if (pick === -1 || need(i) > need(pick) || (need(i) === need(pick) && target[i] > target[pick])) pick = i;
        });
        assigned[pick] += time.minutes;
        last = pick;
        return { ...time, discipline_id: disciplines[pick].id };
      })
    : [];

  return {
    sessions,
    shares: {
      sessionCount: sessions.length,
      leftoverMinutes: 0,
      order: sessions.map((s) => s.discipline_id),
      allocation: disciplines.map((d, i) => ({
        ...d,
        sessions: sessions.filter((s) => s.discipline_id === d.id).length,
        minutes: assigned[i],
        share: total ? assigned[i] / total : 0,
      })),
    },
  };
}

/** Monday-first weekday and minutes after midnight, at `date`. */
export function nowInWeek(date: Date): { weekday: Weekday; minute: number } {
  return { weekday: ((date.getDay() + 6) % 7) as Weekday, minute: date.getHours() * 60 + date.getMinutes() };
}

/**
 * The session happening now, or the next one to start, with a label like "Agora, até 20:00",
 * "Hoje, 19:00–20:00", "Amanhã, …" or "Quarta, …". Sessions must be in week order.
 */
export function findNextSession(
  sessions: Omit<WeeklySession, 'discipline_id'>[],
  date: Date,
): { index: number; when: string } | null {
  if (!sessions.length) return null;
  const now = nowInWeek(date);
  const nowInMinutes = now.weekday * 1440 + now.minute;
  const found = sessions.findIndex((s) => s.weekday * 1440 + s.start_minute + s.minutes > nowInMinutes);
  const wrapped = found === -1;
  const index = wrapped ? 0 : found;
  const session = sessions[index];
  const start = session.weekday * 1440 + session.start_minute;
  const end = formatClock(session.start_minute + session.minutes);
  const span = `${formatClock(session.start_minute)}–${end}`;

  let when: string;
  if (!wrapped && start <= nowInMinutes) when = `Agora, até ${end}`;
  else if (!wrapped && session.weekday === now.weekday) when = `Hoje, ${span}`;
  else if (session.weekday === (now.weekday + 1) % 7) when = `Amanhã, ${span}`;
  else if (wrapped && session.weekday === now.weekday) when = `${WEEKDAYS[session.weekday].long} que vem, ${span}`;
  else when = `${WEEKDAYS[session.weekday].long}, ${span}`;
  return { index, when };
}
