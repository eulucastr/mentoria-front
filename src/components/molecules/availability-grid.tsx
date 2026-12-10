import { useRef, useState, type PointerEvent } from 'react';
import { Copy, Eraser } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { cn } from '@/lib/utils';
import { formatClock, WEEKDAYS, type TimeBlock } from '@/lib/weekly-plan';
import type { Weekday } from '@/types/study-plan';
import { formatHoursMinutes } from '@/utils/formatDuration';

export const GRID_START = 5 * 60;
export const GRID_END = 24 * 60;
export const CELL_MINUTES = 30;
const ROWS = (GRID_END - GRID_START) / CELL_MINUTES;

/** "weekday:row" for each marked half hour. */
export type Availability = Set<string>;

const key = (weekday: number, row: number) => `${weekday}:${row}`;

/** Joins marked half hours into continuous blocks, per day. */
export function availabilityToBlocks(cells: Availability): TimeBlock[] {
  const blocks: TimeBlock[] = [];
  for (let weekday = 0; weekday < 7; weekday++) {
    let start: number | null = null;
    for (let row = 0; row <= ROWS; row++) {
      const marked = row < ROWS && cells.has(key(weekday, row));
      if (marked && start === null) start = row;
      if (!marked && start !== null) {
        blocks.push({
          weekday: weekday as Weekday,
          start_minute: GRID_START + start * CELL_MINUTES,
          end_minute: GRID_START + row * CELL_MINUTES,
        });
        start = null;
      }
    }
  }
  return blocks;
}

/**
 * Week grid where the user marks when they can study: click or drag to mark half hours,
 * and start a drag on a marked cell to clear instead. Works with mouse and touch.
 */
export function AvailabilityGrid({ value, onChange }: { value: Availability; onChange: (next: Availability) => void }) {
  const drag = useRef<{ mark: boolean; next: Availability } | null>(null);
  const [hoverRow, setHoverRow] = useState<number | null>(null);

  const cellAt = (event: PointerEvent) => {
    const element = document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null;
    const cell = element?.closest<HTMLElement>('[data-cell]');
    return cell ? { weekday: Number(cell.dataset.weekday), row: Number(cell.dataset.row) } : null;
  };

  const paint = (weekday: number, row: number) => {
    const current = drag.current;
    if (!current) return;
    const k = key(weekday, row);
    if (current.mark === current.next.has(k)) return;
    current.next = new Set(current.next);
    if (current.mark) current.next.add(k);
    else current.next.delete(k);
    onChange(current.next);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const cell = cellAt(event);
    if (!cell) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { mark: !value.has(key(cell.weekday, cell.row)), next: value };
    paint(cell.weekday, cell.row);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const cell = cellAt(event);
    setHoverRow(cell?.row ?? null);
    if (cell) paint(cell.weekday, cell.row);
  };

  const endDrag = () => {
    drag.current = null;
  };

  const dayMinutes = (weekday: number) =>
    Array.from({ length: ROWS }, (_, row) => value.has(key(weekday, row))).filter(Boolean).length * CELL_MINUTES;
  const weekMinutes = value.size * CELL_MINUTES;

  const copyMondayToWeekdays = () => {
    const next = new Set([...value].filter((k) => Number(k.split(':')[0]) > 4 || k.startsWith('0:')));
    for (let row = 0; row < ROWS; row++) {
      if (!value.has(key(0, row))) continue;
      for (let weekday = 1; weekday <= 4; weekday++) next.add(key(weekday, row));
    }
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">
          {weekMinutes
            ? `${formatHoursMinutes(weekMinutes * 60)} por semana`
            : 'Clique ou arraste para marcar seus horários.'}
        </span>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={copyMondayToWeekdays} disabled={!dayMinutes(0)}>
            <Copy /> Copiar segunda para dias úteis
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(new Set())} disabled={!value.size}>
            <Eraser /> Limpar
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <div className="grid min-w-[560px] grid-cols-[3rem_repeat(7,minmax(0,1fr))] text-xs">
          <div className="sticky top-0 border-b bg-card" />
          {WEEKDAYS.map((day, weekday) => (
            <div key={day.short} className="flex flex-col items-center border-b border-l bg-card py-1.5">
              <span className="font-medium">{day.short}</span>
              <span className="tabular-nums text-muted-foreground">
                {dayMinutes(weekday) ? formatHoursMinutes(dayMinutes(weekday) * 60) : '—'}
              </span>
            </div>
          ))}

          <div className="max-h-[26rem] overflow-y-auto [grid-column:1/-1]">
            <div
              className="grid cursor-pointer touch-none select-none grid-cols-[3rem_repeat(7,minmax(0,1fr))]"
              role="grid"
              aria-label="Horários disponíveis na semana"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onPointerLeave={() => setHoverRow(null)}
            >
              {Array.from({ length: ROWS }, (_, row) => (
                <div key={row} className="contents" role="row">
                  <div
                    className={cn(
                      'h-5 pr-1.5 text-right tabular-nums leading-none text-muted-foreground',
                      row % 2 === 1 && 'invisible',
                      hoverRow === row && 'visible text-foreground',
                    )}
                  >
                    {formatClock(GRID_START + row * CELL_MINUTES)}
                  </div>
                  {WEEKDAYS.map((day, weekday) => {
                    const marked = value.has(key(weekday, row));
                    return (
                      <div
                        key={day.short}
                        role="gridcell"
                        aria-selected={marked}
                        aria-label={`${day.long}, ${formatClock(GRID_START + row * CELL_MINUTES)}`}
                        data-cell
                        data-weekday={weekday}
                        data-row={row}
                        className={cn(
                          'h-5 border-l transition-colors duration-100',
                          row % 2 === 0 ? 'border-t border-t-border' : 'border-t border-t-border/40',
                          marked ? 'bg-primary/80' : 'hover:bg-muted',
                        )}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
