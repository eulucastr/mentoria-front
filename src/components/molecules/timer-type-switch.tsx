import { useState } from 'react';
import { Button } from '@/components/atoms/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/atoms/toggle-group';
import { useTimerContext } from '@/contexts/timer-context';
import { useTimerSettings } from '@/lib/timer-settings';
import type { TimerType } from '@/types/timer-settings';

/** Quick switch between pomodoro and stopwatch. Asks first if switching would restart a timer in progress. */
export function TimerTypeSwitch() {
  const settings = useTimerSettings();
  const { timerType, hasProgress, applySettings } = useTimerContext();
  const [pendingType, setPendingType] = useState<TimerType | null>(null);

  // Drop the question if it no longer applies, e.g. the user reset the timer meanwhile.
  if (pendingType && (!hasProgress || pendingType === timerType)) setPendingType(null);

  const switchTo = (type: TimerType) => {
    setPendingType(null);
    applySettings({ ...settings, timer_type: type });
  };

  const select = (type: TimerType | undefined) => {
    if (!type || type === timerType) return;
    if (hasProgress) setPendingType(type);
    else switchTo(type);
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <ToggleGroup
        multiple={false}
        variant="outline"
        aria-label="Tipo de timer"
        value={[timerType]}
        onValueChange={(value) => select(value[0] as TimerType | undefined)}
      >
        <ToggleGroupItem value="pomodoro">Pomodoro</ToggleGroupItem>
        <ToggleGroupItem value="stopwatch">Cronômetro</ToggleGroupItem>
      </ToggleGroup>

      {pendingType && (
        <div role="status" className="flex max-w-xs flex-col items-center gap-2 text-center text-sm">
          <p>Trocar reinicia o timer em andamento. O tempo já estudado continua registrado.</p>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => switchTo(pendingType)}>
              Trocar
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setPendingType(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
