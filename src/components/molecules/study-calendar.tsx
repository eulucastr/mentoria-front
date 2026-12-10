import { useEffect, useRef, useState } from 'react';
import { calendarLevel, calendarWeeks, dayKey, WEEKDAY_SHORT, type CalendarDay } from '@/lib/study-stats';
import { cn } from '@/lib/utils';
import { formatHoursMinutes } from '@/utils/formatDuration';

/** Smallest square plus the gap after it, in px: sets how many weeks fit the width. */
const MIN_STEP = 15;
const GAP = 3;
/** Room for the weekday labels on the left. */
const LABEL_WIDTH = 28;
const MIN_WEEKS = 8;
/** At most a year; past that the squares grow instead. */
const MAX_WEEKS = 53;
const DEFAULT_WEEKS = 26;

/** One hue, lighter to stronger with more hours (slot 1 of the reference palette, dark step). */
const CALENDAR_SHADES = ['bg-muted', 'bg-[#338ced]/30', 'bg-[#338ced]/55', 'bg-[#338ced]/80', 'bg-[#338ced]'];
const CALENDAR_LEGEND = ['Sem estudo', 'Até 1h', '1–2h', '2–3h', '3h ou mais'];
/** Days still ahead: the grid stays complete, but clearly empty. */
const FUTURE_SHADE = 'bg-muted/35';
const TODAY_RING = 'ring-2 ring-foreground';
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const weeksFor = (width: number) =>
  Math.min(MAX_WEEKS, Math.max(MIN_WEEKS, Math.floor((width - LABEL_WIDTH + GAP) / MIN_STEP)));

/**
 * Study per day, one square per day, darker with more hours, weeks as columns. Today's week sits in the
 * middle, with past weeks on the left and the weeks ahead, still empty, drawn faintly on the right.
 * It fills the full width: as many weeks as fit (up to a year), squares stretched to close the gap.
 */
export function StudyCalendar({ byDay, now }: { byDay: Map<string, number>; now: Date }) {
  const container = useRef<HTMLDivElement>(null);
  const [weekCount, setWeekCount] = useState(DEFAULT_WEEKS);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWeekCount(weeksFor(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Shift the last week forward so this week lands in the middle column.
  const weeksAhead = Math.floor(weekCount / 2);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayKey = dayKey(today);
  const lastDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7 * weeksAhead);
  const weeks = calendarWeeks(byDay, lastDay, weekCount).map((week) =>
    week.map((day) => ({ ...day, future: day.date > today })),
  );
  const monthLabel = (week: CalendarDay[], i: number) => {
    const first = week[0].date;
    const previous = weeks[i - 1]?.[0].date;
    return !previous || previous.getMonth() !== first.getMonth()
      ? first.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
      : '';
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={container}
        className="grid grid-flow-col text-[10px] text-muted-foreground"
        style={{
          gap: GAP,
          gridTemplateColumns: `${LABEL_WIDTH - GAP}px repeat(${weeks.length}, minmax(0, 1fr))`,
          gridTemplateRows: '1rem repeat(7, auto)',
        }}
      >
        <span />
        {WEEKDAY_SHORT.map((day, i) => (
          <span key={day} className="flex items-center">
            {i % 2 === 0 ? day : ''}
          </span>
        ))}
        {weeks.map((week, i) => [
          <span key={`${week[0].key}-month`} className="overflow-visible whitespace-nowrap">
            {monthLabel(week, i)}
          </span>,
          ...week.map((day) => (
            <span
              key={day.key}
              title={`${capitalize(day.date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }))}${
                day.key === todayKey ? ' (hoje)' : ''
              }${day.future ? '' : `: ${day.seconds ? formatHoursMinutes(day.seconds) : 'sem estudo'}`}`}
              className={cn(
                'aspect-square w-full rounded-[3px]',
                day.future ? FUTURE_SHADE : CALENDAR_SHADES[calendarLevel(day.seconds)],
                day.key === todayKey && TODAY_RING,
              )}
            />
          )),
        ])}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {CALENDAR_LEGEND.map((label, level) => (
          <span key={label} className="flex items-center gap-1.5">
            <span className={cn('size-3 rounded-[3px]', CALENDAR_SHADES[level])} />
            {label}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className={cn('size-3 rounded-[3px] bg-muted', TODAY_RING)} />
          Hoje
        </span>
      </div>
    </div>
  );
}
