import { cn } from '@/lib/utils';
import { useState } from 'react';
import type { Cycle } from '@/lib/study-cycle';
import { formatHoursMinutes } from '@/utils/formatDuration';

/** Weekly time per discipline, as share bars. */
export function CycleShares({
  cycle,
  names,
  colors,
}: {
  cycle: Cycle;
  names: Map<string, string>;
  colors: Map<string, string>;
}) {
  const included = cycle.allocation.filter((a) => a.sessions > 0).sort((a, b) => b.sessions - a.sessions);
  const leftOut = cycle.allocation.filter((a) => a.sessions === 0);

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3" aria-label="Tempo semanal por disciplina">
        {included.map((a) => (
          <li key={a.id} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: colors.get(a.id) }} />
                <span className="truncate">{names.get(a.id)}</span>
              </span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {formatHoursMinutes(a.minutes * 60)} · {a.sessions} {a.sessions === 1 ? 'sessão' : 'sessões'} ·{' '}
                {Math.round(a.share * 100)}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full transition-[width] duration-500 ease-out"
                style={{
                  width: `${a.share * 100}%`,
                  backgroundColor: colors.get(a.id),
                }}
              />
            </div>
          </li>
        ))}
      </ul>
      {leftOut.length > 0 && (
        <p className="text-xs text-amber-400">
          Sem sessões suficientes para todas as disciplinas. Ficaram de fora:{' '}
          {leftOut.map((a) => names.get(a.id)).join(', ')}. Aumente as horas por semana ou diminua a duração da sessão.
        </p>
      )}
    </div>
  );
}

const SIZE = 240;
const CENTER = SIZE / 2;
const RADIUS = 96; // middle of the ring
const THICKNESS = 26;
const CURRENT_EXTRA = 8; // the next session's segment grows outward by this much
const GAP = 2; // px of surface between segments

/** Point on a circle, at an angle measured clockwise from the top. */
const point = (radius: number, angle: number) =>
  [CENTER + radius * Math.sin(angle), CENTER - radius * Math.cos(angle)].map((n) => n.toFixed(2)).join(' ');

function arcPath(radius: number, from: number, to: number) {
  const largeArc = to - from > Math.PI ? 1 : 0;
  return `M ${point(radius, from)} A ${radius} ${radius} 0 ${largeArc} 1 ${point(radius, to)}`;
}

/**
 * The cycle as a doughnut: one segment per session, in study order, clockwise from the top.
 * `current` highlights the next session and fades the ones already done. Hovering a segment
 * shows that session in the middle of the ring.
 */
export function CycleRing({
  order,
  names,
  colors,
  sessionMinutes,
  current,
  className = 'max-w-60',
}: {
  order: string[];
  names: Map<string, string>;
  colors: Map<string, string>;
  sessionMinutes: number;
  current?: number;
  /** Sets the ring's size (a max-width). */
  className?: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const count = order.length;
  const step = (2 * Math.PI) / Math.max(count, 1);
  const gap = count > 1 ? GAP / RADIUS : 0;
  const shown = hovered ?? current ?? null;
  // Legend in the plan's discipline order, only for disciplines that have sessions.
  const legend = [...colors.keys()].filter((id) => order.includes(id));

  return (
    <div className="@container w-full">
      <div className="flex flex-col items-center gap-4 @sm:flex-row @sm:gap-6">
        <div className={cn('relative w-full shrink-0', className)}>
          <svg
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            className="block w-full overflow-visible"
            role="img"
            aria-label={`Ciclo com ${count} sessões: ${order.map((id) => names.get(id)).join(', ')}`}
            onMouseLeave={() => setHovered(null)}
          >
            <circle cx={CENTER} cy={CENTER} r={RADIUS} fill="none" className="stroke-muted" strokeWidth={THICKNESS} />
            {order.map((id, i) => {
              const isCurrent = current === i;
              const done = current !== undefined && i < current;
              const radius = isCurrent ? RADIUS + CURRENT_EXTRA / 2 : RADIUS;
              const width = isCurrent ? THICKNESS + CURRENT_EXTRA : THICKNESS;
              const from = i * step + gap / 2;
              const to = (i + 1) * step - gap / 2;
              const label = `${i + 1}. ${names.get(id)} · ${sessionMinutes} min${isCurrent ? ' (próxima)' : done ? ' (concluída)' : ''}`;
              const common = {
                fill: 'none',
                stroke: colors.get(id),
                strokeWidth: width,
                onMouseEnter: () => setHovered(i),
                className: 'cursor-default transition-[opacity,stroke-width] duration-300',
                style: {
                  opacity: done ? 0.3 : hovered !== null && hovered !== i ? 0.55 : 1,
                },
              };
              return count === 1 ? (
                <circle key={i} cx={CENTER} cy={CENTER} r={radius} {...common}>
                  <title>{label}</title>
                </circle>
              ) : (
                <path key={i} d={arcPath(radius, from, to)} {...common}>
                  <title>{label}</title>
                </path>
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-[22%] flex flex-col items-center justify-center text-center">
            {shown !== null && order[shown] ? (
              <>
                <span className="text-xs text-muted-foreground">
                  Sessão {shown + 1} de {count}
                  {hovered === null && current !== undefined ? ' · próxima' : ''}
                </span>
                <span className="line-clamp-2 text-sm font-medium leading-tight">{names.get(order[shown])}</span>
                <span className="text-xs text-muted-foreground tabular-nums">{sessionMinutes} min</span>
              </>
            ) : (
              <>
                <span className="text-2xl font-medium tabular-nums">{count}</span>
                <span className="text-xs text-muted-foreground">
                  {count === 1 ? 'sessão' : 'sessões'} · {formatHoursMinutes(count * sessionMinutes * 60)}
                </span>
              </>
            )}
          </div>
        </div>

        <ul className="flex flex-wrap justify-center gap-x-4 gap-y-2 @sm:flex-col" aria-label="Legenda">
          {legend.map((id) => (
            <li key={id} className="flex min-w-0 items-center gap-2 text-sm">
              <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: colors.get(id) }} />
              <span className="truncate">{names.get(id)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
