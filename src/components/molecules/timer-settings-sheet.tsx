import { useState, type FormEvent } from 'react';
import { Settings } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { FieldDescription, FieldError } from '@/components/atoms/field';
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/atoms/sheet';
import { ToggleGroup, ToggleGroupItem } from '@/components/atoms/toggle-group';
import { useTimerContext } from '@/contexts/timer-context';
import {
  MAX_CYCLES,
  MAX_MINUTES,
  MIN_CYCLES,
  MIN_MINUTES,
  sameTimerSettings,
  timerSettingsSchema,
  useTimerSettings,
  type TimerSettings,
  type TimerType,
} from '@/lib/timer-settings';

/** Gear button that opens the timer settings panel. */
export function TimerSettingsButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        size="icon-sm"
        variant="ghost"
        title="Configurar timer"
        aria-label="Configurar timer"
        onClick={() => setOpen(true)}
      >
        <Settings />
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="overflow-y-auto">
          {/* Remount on open so the form starts from the saved settings. */}
          {open && <TimerSettingsForm onDone={() => setOpen(false)} />}
        </SheetContent>
      </Sheet>
    </>
  );
}

function TimerSettingsForm({ onDone }: { onDone: () => void }) {
  const settings = useTimerSettings();
  const { hasProgress, applySettings } = useTimerContext();

  const [timerType, setTimerType] = useState<TimerType>(settings.timerType);
  const [focus, setFocus] = useState(String(settings.focusMinutes));
  const [breakTime, setBreakTime] = useState(String(settings.breakMinutes));
  const [cycles, setCycles] = useState(String(settings.cycles));

  const isPomodoro = timerType === 'pomodoro';

  // The stopwatch doesn't use the pomodoro fields, so they keep their saved values.
  const candidate: TimerSettings = isPomodoro
    ? { timerType, focusMinutes: Number(focus), breakMinutes: Number(breakTime), cycles: Number(cycles) }
    : { ...settings, timerType };

  const result = timerSettingsSchema.safeParse(candidate);
  const errorOf = (field: keyof TimerSettings) =>
    result.error?.issues.find((issue) => issue.path[0] === field)?.message;

  const willRestart = result.success && hasProgress && !sameTimerSettings(settings, result.data);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!result.success) return;
    applySettings(result.data);
    onDone();
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-1 flex-col">
      <SheetHeader>
        <SheetTitle>Configurar timer</SheetTitle>
        <SheetDescription>Escolha entre o pomodoro e um cronômetro simples.</SheetDescription>
      </SheetHeader>

      <div className="flex flex-col gap-4 px-4">
        <div className="flex flex-col gap-2">
          <Label>Tipo de timer</Label>
          <ToggleGroup
            multiple={false}
            variant="outline"
            aria-label="Tipo de timer"
            value={[timerType]}
            onValueChange={(value) => {
              if (value[0]) setTimerType(value[0] as TimerType);
            }}
          >
            <ToggleGroupItem value="pomodoro">Pomodoro</ToggleGroupItem>
            <ToggleGroupItem value="stopwatch">Cronômetro</ToggleGroupItem>
          </ToggleGroup>
        </div>

        {isPomodoro ? (
          <>
            <NumberField
              id="timer-focus"
              label="Foco (minutos)"
              min={MIN_MINUTES}
              max={MAX_MINUTES}
              value={focus}
              onChange={setFocus}
              error={errorOf('focusMinutes')}
            />
            <NumberField
              id="timer-break"
              label="Pausa (minutos)"
              description="A pausa longa, depois do último ciclo, dura o dobro."
              min={MIN_MINUTES}
              max={MAX_MINUTES}
              value={breakTime}
              onChange={setBreakTime}
              error={errorOf('breakMinutes')}
            />
            <NumberField
              id="timer-cycles"
              label="Ciclos"
              min={MIN_CYCLES}
              max={MAX_CYCLES}
              value={cycles}
              onChange={setCycles}
              error={errorOf('cycles')}
            />
          </>
        ) : (
          <p className="text-muted-foreground">
            O cronômetro conta o tempo sem ciclos nem pausas, e o tempo conta como foco nas estatísticas.
          </p>
        )}

        {willRestart && (
          <p role="status" className="rounded-lg border p-3">
            Ao salvar, o timer em andamento será reiniciado. O tempo já estudado continua registrado.
          </p>
        )}
      </div>

      <SheetFooter className="mt-auto">
        <Button type="submit" disabled={!result.success}>
          Salvar
        </Button>
      </SheetFooter>
    </form>
  );
}

function NumberField({
  id,
  label,
  description,
  min,
  max,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  description?: string;
  min: number;
  max: number;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        step={1}
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error)}
      />
      {description && <FieldDescription>{description}</FieldDescription>}
      {error && <FieldError>{error}</FieldError>}
    </div>
  );
}
