import { cn } from '@/lib/utils';
import { formatClock, nowInWeek, WEEKDAYS } from '@/lib/weekly-plan';
import type { Weekday } from '@/types/study-plan';

export interface ScheduledSession {
  weekday: Weekday;
  start_minute: number;
  minutes: number;
  discipline_id: string;
}

const PX_PER_MINUTE = 0.8;

/**
 * The week as seven columns, each session a block at its time. With `now`, today's column is
 * marked, a line shows the current time and `highlight` (a session index) is outlined.
 */
export function WeekSchedule({
  sessions,
  names,
  colors,
  now,
  highlight,
}: {
  sessions: ScheduledSession[];
  names: Map<string, string>;
  colors: Map<string, string>;
  now?: Date;
  highlight?: number;
}) {
  if (!sessions.length) return null;
  const first = Math.min(...sessions.map((s) => s.start_minute));
  const last = Math.max(...sessions.map((s) => s.start_minute + s.minutes));
  const top = Math.floor(first / 60) * 60;
  const bottom = Math.ceil(last / 60) * 60;
  const height = (bottom - top) * PX_PER_MINUTE;
  const hours = Array.from({ length: (bottom - top) / 60 + 1 }, (_, i) => top + i * 60);
  const today = now ? nowInWeek(now) : null;

  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[640px] grid-cols-[2.75rem_repeat(7,minmax(0,1fr))] text-xs">
        <div />
        {WEEKDAYS.map((day, weekday) => (
          <div
            key={day.short}
            className={cn(
              'pb-2 text-center font-medium',
              today?.weekday === weekday ? 'text-foreground' : 'text-muted-foreground',
            )}
          >
            {day.short}
            {today?.weekday === weekday && <span className="ml-1 font-normal">· hoje</span>}
          </div>
        ))}

        <div className="relative" style={{ height }}>
          {hours.map((minute) => (
            <span
              key={minute}
              className="absolute right-1.5 -translate-y-1/2 tabular-nums text-muted-foreground"
              style={{ top: (minute - top) * PX_PER_MINUTE }}
            >
              {formatClock(minute)}
            </span>
          ))}
        </div>

        {WEEKDAYS.map((day, weekday) => (
          <div
            key={day.short}
            className={cn('relative border-l', today?.weekday === weekday && 'bg-muted/30')}
            style={{ height }}
          >
            {hours.map((minute) => (
              <div
                key={minute}
                className="absolute inset-x-0 border-t border-border/50"
                style={{ top: (minute - top) * PX_PER_MINUTE }}
              />
            ))}
            {sessions.map((session, index) => {
              if (session.weekday !== weekday) return null;
              const color = colors.get(session.discipline_id);
              const blockHeight = session.minutes * PX_PER_MINUTE;
              const label = `${names.get(session.discipline_id)} · ${formatClock(session.start_minute)}–${formatClock(session.start_minute + session.minutes)}`;
              return (
                <div
                  key={index}
                  title={label}
                  className={cn(
                    'absolute inset-x-1 overflow-hidden rounded-md border-l-4 px-1.5 py-1 leading-tight transition-shadow',
                    highlight === index && 'ring-2 ring-foreground/70',
                  )}
                  style={{
                    top: (session.start_minute - top) * PX_PER_MINUTE + 1,
                    height: blockHeight - 2,
                    borderLeftColor: color,
                    backgroundColor: `${color}2e`,
                  }}
                >
                  <span className="block truncate font-medium">{names.get(session.discipline_id)}</span>
                  {blockHeight >= 34 && (
                    <span className="block truncate tabular-nums text-muted-foreground">
                      {formatClock(session.start_minute)}–{formatClock(session.start_minute + session.minutes)}
                    </span>
                  )}
                </div>
              );
            })}
            {today?.weekday === weekday && today.minute >= top && today.minute <= bottom && (
              <div
                className="pointer-events-none absolute inset-x-0 h-0.5 bg-red-500"
                style={{ top: (today.minute - top) * PX_PER_MINUTE }}
                aria-label={`Agora, ${formatClock(today.minute)}`}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
