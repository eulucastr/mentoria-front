import { Link } from 'react-router-dom';
import { Pause, Play } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { useTimerContext } from '@/contexts/timer-context';
import { formatTime } from '@/utils/formatTime';

/** Compact timer shown in the header on pages other than the timer page. */
export function MiniTimer() {
  const { mode, totalSeconds, isRunning, toggleTimer } = useTimerContext();
  const isFocus = mode === 'focus';

  return (
    <div className="flex items-center gap-1 rounded-full bg-muted/60 py-0.5 pr-0.5 pl-3 text-sm">
      <Link to="/" className="flex items-center gap-2" title="Abrir timer">
        <span className={`size-2 rounded-full ${isFocus ? 'bg-sky-500' : 'bg-white'}`} />
        <span className="text-muted-foreground">{isFocus ? 'Foco' : 'Pausa'}</span>
        <span className="font-mono tabular-nums">{formatTime(totalSeconds)}</span>
      </Link>
      <Button
        size="icon"
        variant="ghost"
        className="size-7 rounded-full"
        onClick={toggleTimer}
        title={isRunning ? 'Pausar Temporizador' : 'Iniciar Temporizador'}
      >
        {isRunning ? <Pause className="size-4" /> : <Play className="size-4" />}
      </Button>
    </div>
  );
}
