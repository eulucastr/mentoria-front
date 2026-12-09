import { Play, Pause, RotateCcw } from 'lucide-react';
import { formatTime } from '../utils/formatTime';
import { Button } from '../components/atoms/button';
import { useTimerContext } from '@/contexts/timer-context';
import { CycleIndicator } from '@/components/molecules/cycle-indicator';
import { StudySubjectPicker } from '@/components/molecules/study-subject-picker';

export function TimerPage() {
  const { mode, totalSeconds, isRunning, toggleTimer, resetTimer } = useTimerContext();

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
        <div className="relative z-10 flex flex-col items-center gap-8">
          <div className="text-2xl font-normal tracking-wide drop-shadow-md">
            {mode === 'focus' ? 'Foco' : 'Pausa'}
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
