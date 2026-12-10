import { Play, Pause } from 'lucide-react';
import { formatTime } from '../utils/formatTime';
import { Button } from '../components/atoms/button';
import { useTimerContext } from '@/contexts/timer-context';
import { CycleIndicator } from '@/components/molecules/cycle-indicator';
import { SessionStopButton } from '@/components/molecules/session-stop-sheet';
import { StudySubjectPicker } from '@/components/molecules/study-subject-picker';
import { TimerSettingsButton } from '@/components/molecules/timer-settings-sheet';
import { TimerTypeSwitch } from '@/components/molecules/timer-type-switch';

export function TimerPage() {
  const { timerType, mode, label, focusHasStarted, totalSeconds, isRunning, toggleTimer } = useTimerContext();
  // A paused chronometer or focus turn takes the look of a pomodoro break.
  const isPaused = !isRunning && (timerType === 'stopwatch' ? totalSeconds > 0 : focusHasStarted);
  const isFocus = mode === 'focus' && !isPaused;

  return (
    <div className="w-full h-full flex items-center justify-center">
      <div
        className={`relative flex h-full w-full flex-col items-center justify-center gap-8 p-8 transition-all duration-300 bg-radial dark:from-zinc-900 dark:to-zinc-950 from-zinc-50 to-zinc-100 text-foreground`}
      >
        <div
          className={`absolute inset-0 transition-opacity duration-300 ${
            isFocus ? 'opacity-0' : 'opacity-100'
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
              variant={`${isFocus ? 'default' : 'default'}`}
              className={`
                w-15 h-15 rounded-full transition-all duration-300 ease-in-ou
                ${isFocus ? 'bg-sky-200/15' : 'bg-sky-200/20'} 
                ${isFocus ? 'text-foreground' : 'text-white'}
                ${isFocus ? 'hover:bg-sky-200/20' : 'hover:bg-sky-200/25'}
              `}
              title={isRunning ? 'Pausar Temporizador' : 'Iniciar Temporizador'}
            >
              {isRunning ? <Pause className="size-7" /> : <Play className="size-7" />}
            </Button>

            <SessionStopButton
              className={`
                w-15 h-15 rounded-full transition-all duration-300 ease-in-out 
                ${isFocus ? 'bg-sky-200/15' : 'bg-sky-200/20'} 
                ${isFocus ? 'text-foreground' : 'text-white'}
                ${isFocus ? 'hover:bg-sky-200/20' : 'hover:bg-sky-200/25'}
              `}
              iconClassName="size-6"
            />
          </div>

          <StudySubjectPicker />
        </div>
      </div>
    </div>
  );
}
