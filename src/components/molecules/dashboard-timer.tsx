import { Link } from 'react-router-dom';
import { Maximize2, Pause, Play } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader } from '@/components/atoms/card';
import { CycleIndicator } from '@/components/molecules/cycle-indicator';
import { SessionStopButton } from '@/components/molecules/session-stop-sheet';
import { StudySubjectPicker } from '@/components/molecules/study-subject-picker';
import { TimerSettingsButton } from '@/components/molecules/timer-settings-sheet';
import { TimerTypeSwitch } from '@/components/molecules/timer-type-switch';
import { useTimerContext } from '@/contexts/timer-context';
import { cn } from '@/lib/utils';
import { formatTime } from '@/utils/formatTime';

/** Smaller version of the timer page, with the same controls. */
export function DashboardTimer() {
  const { timerType, mode, label, focusHasStarted, totalSeconds, isRunning, toggleTimer } = useTimerContext();
  // A paused chronometer or focus turn takes the look of a pomodoro break.
  const isPaused = !isRunning && (timerType === 'stopwatch' ? totalSeconds > 0 : focusHasStarted);
  const isFocus = mode === 'focus' && !isPaused;
  const buttonClass = cn(
    'size-11 rounded-full transition-all duration-300',
    isFocus ? 'bg-sky-200/15 text-foreground hover:bg-sky-200/20' : 'bg-sky-200/20 text-white hover:bg-sky-200/25',
  );

  return (
    <Card
      className={cn(
        'relative h-full transition-colors duration-300',
        !isFocus && 'bg-radial from-sky-700/20 to-primary/10 dark:from-sky-500/20 dark:to-primary/10',
      )}
    >
      <CardHeader>
        <CardDescription>Timer</CardDescription>
        <CardAction className="flex items-center gap-1">
          <TimerSettingsButton />
          <Button size="icon-sm" variant="ghost" title="Abrir timer completo" render={<Link to="/" />}>
            <Maximize2 />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col items-center justify-center gap-4">
        <TimerTypeSwitch />
        <div className="text-lg tracking-wide">{label}</div>
        <div className="text-5xl tracking-wide tabular-nums">{formatTime(totalSeconds)}</div>
        <CycleIndicator compact />
        <div className="flex items-center gap-3">
          <Button
            onClick={toggleTimer}
            className={buttonClass}
            title={isRunning ? 'Pausar Temporizador' : 'Iniciar Temporizador'}
          >
            {isRunning ? <Pause className="size-5" /> : <Play className="size-5" />}
          </Button>
          <SessionStopButton className={buttonClass} iconClassName="size-4" />
        </div>
        <StudySubjectPicker />
      </CardContent>
    </Card>
  );
}
