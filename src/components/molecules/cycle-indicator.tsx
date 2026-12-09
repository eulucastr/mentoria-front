import type { CSSProperties } from 'react';
import { useTimerContext } from '@/contexts/timer-context';
import { cn } from '@/lib/utils';

/** Dots for the focus cycles; the active one stretches and fills as the focus turn runs. */
export function CycleIndicator({ compact = false }: { compact?: boolean }) {
  const { timerType, mode, cycles, cycleCount, focusHasStarted, totalSeconds, turnSeconds } = useTimerContext();

  if (timerType === 'stopwatch') return null;

  const cycleProgress = Math.max(0, Math.min(100, (totalSeconds / turnSeconds) * 100));
  const elapsedProgress = cycleProgress ? 100 - cycleProgress : 0;

  const dot = compact ? 'h-2 w-2' : 'h-3 w-3';
  const activeDot = compact ? 'w-6' : 'w-8';

  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {Array.from({ length: cycles }).map((_, index) => {
        const isActiveCycle = index + 1 === cycleCount;
        const cycleBarProgress = isActiveCycle && mode === 'focus' ? elapsedProgress : 100;

        return (
          <div
            key={index}
            style={
              isActiveCycle ? ({ '--cycle-progress': `${cycleBarProgress}%` } as CSSProperties) : undefined
            }
            className={cn(
              'rounded-full transition-all duration-300 ease-in-out',
              dot,
              isActiveCycle && focusHasStarted && activeDot,
              mode === 'focus' ? 'bg-sky-200/20' : 'bg-sky-200/30',
              index + 1 < cycleCount && (mode === 'focus' ? 'bg-sky-500' : 'bg-white'),
              isActiveCycle &&
                "relative overflow-hidden before:absolute before:inset-y-0 before:left-0 before:w-(--cycle-progress) before:rounded-full before:transition-[width] before:duration-200 before:ease-linear before:content-['']",
              isActiveCycle && (mode === 'focus' ? 'before:bg-sky-500' : 'before:bg-white'),
            )}
          />
        );
      })}
    </div>
  );
}
