import { useState } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { formatTime } from '../utils/formatTime';
import { Button } from '../components/atoms/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/atoms/toggle-group';
import { useTimerContext } from '@/contexts/timer-context';
import { CycleIndicator } from '@/components/molecules/cycle-indicator';
import { StudySubjectPicker } from '@/components/molecules/study-subject-picker';
import { TimerSettingsButton } from '@/components/molecules/timer-settings-sheet';
import { useTimerSettings, type TimerType } from '@/lib/timer-settings';

/** Quick switch between pomodoro and stopwatch. Asks first if switching would restart a timer in progress. */
function TimerTypeSwitch() {
  const settings = useTimerSettings();
  const { timerType, hasProgress, applySettings } = useTimerContext();
  const [pendingType, setPendingType] = useState<TimerType | null>(null);

  // Drop the question if it no longer applies, e.g. the user reset the timer meanwhile.
  if (pendingType && (!hasProgress || pendingType === timerType)) setPendingType(null);

  const switchTo = (type: TimerType) => {
    setPendingType(null);
    applySettings({ ...settings, timerType: type });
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

export function TimerPage() {
  const { mode, label, totalSeconds, isRunning, toggleTimer, resetTimer } = useTimerContext();

  return (
    <div className="w-full h-full flex items-center justify-center">
      <div
        className={`relative flex h-full w-full flex-col items-center justify-center gap-8 p-8 transition-all duration-300 bg-radial dark:from-zinc-900 dark:to-zinc-950 from-zinc-50 to-zinc-100 text-foreground`}
      >
        <div
          className={`absolute inset-0 transition-opacity duration-300 ${
            mode === 'focus' ? 'opacity-0' : 'opacity-100'
          } bg-radial from-sky-700/20 to-primary/10 dark:from-sky-500/20 dark:to-primary/10`}
        />
        <div className="absolute top-4 left-1/2 z-10 -translate-x-1/2">
          <TimerTypeSwitch />
        </div>
        <div className="absolute top-4 right-4 z-10 flex h-8 items-center">
          <TimerSettingsButton />
        </div>
        <div className="relative z-10 flex flex-col items-center gap-8">
          <div className="text-2xl font-normal tracking-wide drop-shadow-md">
            {label}
          </div>

          {/* Display do Tempo */}
          <div className="text-7xl font-normal tracking-wide">{formatTime(totalSeconds)}</div>

          {/* Indicador de Ciclos */}
          <CycleIndicator />

          {/* Botões de Ação */}
          <div className="flex items-center gap-4">
            <Button
              onClick={toggleTimer}
              variant={`${mode === 'focus' ? 'default' : 'default'}`}
              className={`
                w-15 h-15 rounded-full transition-all duration-300 ease-in-ou
                ${mode === 'focus' ? 'bg-sky-200/15' : 'bg-sky-200/20'} 
                ${mode === 'focus' ? 'text-foreground' : 'text-white'}
                ${mode === 'focus' ? 'hover:bg-sky-200/20' : 'hover:bg-sky-200/25'}
              `}
              title={isRunning ? 'Pausar Temporizador' : 'Iniciar Temporizador'}
            >
              {isRunning ? <Pause className="size-7" /> : <Play className="size-7" />}
            </Button>

            <Button
              onClick={resetTimer}
              variant={`${mode === 'focus' ? 'default' : 'default'}`}
              className={`
                w-15 h-15 rounded-full transition-all duration-300 ease-in-out 
                ${mode === 'focus' ? 'bg-sky-200/15' : 'bg-sky-200/20'} 
                ${mode === 'focus' ? 'text-foreground' : 'text-white'}
                ${mode === 'focus' ? 'hover:bg-sky-200/20' : 'hover:bg-sky-200/25'}
              `}
              title="Reiniciar Temporizador"
            >
              <RotateCcw className="size-7" />
            </Button>
          </div>

          <StudySubjectPicker />
        </div>
      </div>
    </div>
  );
}
