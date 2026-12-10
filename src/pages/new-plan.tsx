import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CalendarRange,
  Check,
  Pencil,
  Plus,
  Repeat,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import { ToggleGroup, ToggleGroupItem } from '@/components/atoms/toggle-group';
import { AvailabilityGrid, availabilityToBlocks, type Availability } from '@/components/molecules/availability-grid';
import { CycleRing, CycleShares } from '@/components/molecules/cycle-preview';
import { ExamFormSheet } from '@/components/molecules/exam-form-sheet';
import { ImportancePicker } from '@/components/molecules/importance-picker';
import { WeekSchedule } from '@/components/molecules/week-schedule';
import { disciplineColors } from '@/lib/discipline-colors';
import { buildCycle } from '@/lib/study-cycle';
import { createPlan } from '@/lib/study-plans';
import { availableMinutes, buildWeeklyPlan, MIN_BLOCK_MINUTES } from '@/lib/weekly-plan';
import { getExamDisciplines, useStudyData } from '@/lib/study-store';
import { cn } from '@/lib/utils';
import type { Importance, PlanKind } from '@/types/study-plan';
import { formatDateOnly } from '@/utils/formatDate';
import { formatHoursMinutes } from '@/utils/formatDuration';

const STEPS = ['Tipo', 'Concurso', 'Disponibilidade', 'Disciplinas', 'Revisão'];
const LAST_STEP = STEPS.length - 1;
const SESSION_PRESETS = [30, 45, 50, 60, 90];
const DEFAULT_IMPORTANCE: Importance = 3;
const MAX_WEEKLY_HOURS = 112; // 16 hours a day
const MIN_SESSION_MINUTES = 10;
const MAX_SESSION_MINUTES = 240;

/** Wizard that builds a study plan, a cycle or a week, for one exam. */
export function NewPlanPage() {
  const navigate = useNavigate();
  const data = useStudyData();
  const [step, setStep] = useState(0);
  const [kind, setKind] = useState<PlanKind>('cycle');
  const [availability, setAvailability] = useState<Availability>(new Set());
  const [examId, setExamId] = useState<string | null>(null);
  const [importance, setImportance] = useState<Record<string, Importance>>({});
  const [hours, setHours] = useState('20');
  const [sessionMinutes, setSessionMinutes] = useState('50');
  const [name, setName] = useState('');
  const [examSheet, setExamSheet] = useState<'create' | 'edit' | null>(null);

  const exam = data.exams.find((e) => e.id === examId) ?? null;
  // Read live, so edits made in the exam editor show up right away.
  const disciplines = exam ? getExamDisciplines(data, exam.id) : [];
  const names = new Map(disciplines.map((d) => [d.id, d.name]));
  const colors = disciplineColors(disciplines.map((d) => d.id));
  const importanceOf = (id: string) => importance[id] ?? DEFAULT_IMPORTANCE;

  const weeklyMinutes = Math.round(Number(hours) * 60);
  const minutesPerSession = Number(sessionMinutes);
  const weekly = kind === 'weekly';
  const blocks = availabilityToBlocks(availability);
  const hoursError = weekly
    ? availableMinutes(blocks) === 0
      ? `Marque pelo menos ${MIN_BLOCK_MINUTES} minutos seguidos na semana.`
      : undefined
    : !hours || !(Number(hours) > 0)
      ? 'Informe quantas horas você tem por semana.'
      : Number(hours) > MAX_WEEKLY_HOURS
        ? `O máximo é ${MAX_WEEKLY_HOURS} horas por semana.`
        : undefined;
  const sessionError =
    !Number.isInteger(minutesPerSession) ||
    minutesPerSession < MIN_SESSION_MINUTES ||
    minutesPerSession > MAX_SESSION_MINUTES
      ? `Use de ${MIN_SESSION_MINUTES} a ${MAX_SESSION_MINUTES} minutos por sessão.`
      : !weekly && !hoursError && minutesPerSession > weeklyMinutes
        ? 'A sessão não pode ser maior que o tempo da semana.'
        : undefined;

  const ranked = disciplines.map((d) => ({ id: d.id, importance: importanceOf(d.id) }));
  const timeIsValid = !hoursError && !sessionError;
  const cycle = buildCycle(timeIsValid && !weekly ? weeklyMinutes : 0, minutesPerSession, ranked);
  const week = buildWeeklyPlan(timeIsValid && weekly ? blocks : [], minutesPerSession, ranked);
  // What the share bars and counts show, whichever kind of plan this is.
  const shares = weekly ? week.shares : cycle;

  const canAdvance = [true, Boolean(exam), timeIsValid, disciplines.length > 0, shares.sessionCount > 0][step];
  const planName = name.trim() || exam?.name || '';

  const submit = () => {
    if (!exam || !canAdvance) return;
    createPlan({
      kind,
      exam_id: exam.id,
      name: planName,
      weekly_minutes: weeklyMinutes,
      session_minutes: minutesPerSession,
      disciplines: disciplines.map((d) => ({ discipline_id: d.id, importance: importanceOf(d.id) })),
      availability: weekly ? blocks : undefined,
    });
    toast.success('Plano de estudos criado.');
    navigate('/planejamento');
  };

  // The side panel is narrow, so a weekly plan shows only its shares there; the week itself is on the review step.
  const preview = exam && disciplines.length > 0 && shares.sessionCount > 0 && (
    <div className="flex flex-col gap-6">
      {!weekly && (
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-muted-foreground">Ordem do ciclo</span>
          <CycleRing order={cycle.order} names={names} colors={colors} sessionMinutes={minutesPerSession} />
        </div>
      )}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-muted-foreground">Tempo por disciplina</span>
        <CycleShares cycle={shares} names={names} colors={colors} />
      </div>
    </div>
  );
  const showAside = (step === 2 && !weekly) || step === 3;

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <div className="flex flex-col gap-2">
        <Link
          to="/planejamento"
          className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Planejamento
        </Link>
        <h2 className="text-xl font-medium">Novo plano de estudos</h2>
      </div>

      <Stepper step={step} onSelect={(target) => target < step && setStep(target)} />

      <div className={cn('grid items-start gap-6', showAside && 'lg:grid-cols-[minmax(0,1fr)_380px]')}>
        <div key={step} className="animate-in fade-in slide-in-from-right-4 duration-300">
          {step === 0 && (
            <StepCard
              title="Que tipo de plano você quer?"
              description="Você pode criar planos dos dois tipos e escolher qual seguir."
            >
              <div className="grid gap-3 sm:grid-cols-2">
                {(
                  [
                    {
                      value: 'cycle',
                      icon: Repeat,
                      title: 'Ciclo de estudos',
                      text: 'As disciplinas se revezam em uma ordem fixa. Você estuda a próxima sessão do ciclo quando puder, em qualquer dia.',
                    },
                    {
                      value: 'weekly',
                      icon: CalendarRange,
                      title: 'Plano semanal',
                      text: 'Você marca os horários livres de cada dia e cada sessão ganha um dia e um horário na semana.',
                    },
                  ] as const
                ).map((option) => {
                  const selected = kind === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setKind(option.value)}
                      aria-pressed={selected}
                      className={cn(
                        'flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all hover:bg-muted/40',
                        selected && 'border-primary bg-muted/40 ring-1 ring-primary',
                      )}
                    >
                      <span className="flex w-full items-center justify-between gap-2 font-medium">
                        <span className="flex items-center gap-2">
                          <option.icon className="size-4" /> {option.title}
                        </span>
                        {selected && <Check className="size-4 shrink-0 text-primary" />}
                      </span>
                      <span className="text-sm text-muted-foreground">{option.text}</span>
                    </button>
                  );
                })}
              </div>
            </StepCard>
          )}

          {step === 1 && (
            <StepCard
              title="Para qual concurso é este plano?"
              description="O ciclo usa as disciplinas do concurso escolhido."
            >
              <div className="grid gap-3 sm:grid-cols-2">
                {data.exams.map((e) => {
                  const count = getExamDisciplines(data, e.id).length;
                  const selected = e.id === examId;
                  return (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => setExamId(e.id)}
                      aria-pressed={selected}
                      className={cn(
                        'flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all hover:bg-muted/40',
                        selected && 'border-primary bg-muted/40 ring-1 ring-primary',
                      )}
                    >
                      <span className="flex w-full items-center justify-between gap-2 font-medium">
                        {e.name}
                        {selected && <Check className="size-4 shrink-0 text-primary" />}
                      </span>
                      <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {e.board && <Badge variant="secondary">{e.board}</Badge>}
                        {e.exam_date && (
                          <span className="flex items-center gap-1">
                            <CalendarDays className="size-3.5" /> {formatDateOnly(e.exam_date)}
                          </span>
                        )}
                        <span>
                          {count} {count === 1 ? 'disciplina' : 'disciplinas'}
                        </span>
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setExamSheet('create')}
                  className="flex min-h-24 items-center justify-center gap-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground"
                >
                  <Plus className="size-4" /> Novo concurso
                </button>
              </div>
            </StepCard>
          )}

          {step === 2 && exam && (
            <StepCard
              title={weekly ? 'Quando você pode estudar?' : 'Quanto tempo você tem?'}
              description={
                weekly
                  ? 'Marque seus horários livres. Cada bloco vira sessões com mais ou menos a duração escolhida.'
                  : 'O ciclo divide esse tempo em sessões de estudo.'
              }
            >
              <div className="flex flex-col gap-6">
                {weekly ? (
                  <div className="flex flex-col gap-2">
                    <AvailabilityGrid value={availability} onChange={setAvailability} />
                    {hoursError && availability.size > 0 && <p className="text-sm text-destructive">{hoursError}</p>}
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="plan-hours">Horas disponíveis por semana</Label>
                    <Input
                      id="plan-hours"
                      type="number"
                      inputMode="decimal"
                      min={1}
                      max={MAX_WEEKLY_HOURS}
                      step={0.5}
                      value={hours}
                      onChange={(e) => setHours(e.target.value)}
                      aria-invalid={Boolean(hoursError)}
                      className="max-w-40"
                    />
                    {hoursError && <p className="text-sm text-destructive">{hoursError}</p>}
                  </div>
                )}

                <div className="flex flex-col gap-2">
                  <Label htmlFor="plan-session">
                    {weekly ? 'Duração aproximada de cada sessão (minutos)' : 'Duração de cada sessão (minutos)'}
                  </Label>
                  <div className="flex flex-wrap items-center gap-3">
                    <ToggleGroup
                      multiple={false}
                      variant="outline"
                      size="sm"
                      spacing={1}
                      aria-label="Durações comuns"
                      value={SESSION_PRESETS.includes(minutesPerSession) ? [String(minutesPerSession)] : []}
                      onValueChange={(next) => {
                        if (next[0]) setSessionMinutes(next[0]);
                      }}
                    >
                      {SESSION_PRESETS.map((preset) => (
                        <ToggleGroupItem
                          key={preset}
                          value={String(preset)}
                          className="tabular-nums aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                        >
                          {preset}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                    <Input
                      id="plan-session"
                      type="number"
                      inputMode="numeric"
                      min={MIN_SESSION_MINUTES}
                      max={MAX_SESSION_MINUTES}
                      step={5}
                      value={sessionMinutes}
                      onChange={(e) => setSessionMinutes(e.target.value)}
                      aria-invalid={Boolean(sessionError)}
                      className="w-24"
                    />
                  </div>
                  {sessionError && <p className="text-sm text-destructive">{sessionError}</p>}
                </div>

                <div className="flex flex-col gap-2">
                  <Label htmlFor="plan-name">Nome do plano</Label>
                  <Input
                    id="plan-name"
                    value={name}
                    placeholder={exam.name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              </div>
            </StepCard>
          )}

          {step === 3 && exam && (
            <StepCard
              title="Qual a importância de cada disciplina?"
              description="Disciplinas mais importantes recebem mais sessões no ciclo."
              action={
                <Button variant="outline" size="sm" onClick={() => setExamSheet('edit')}>
                  <Pencil /> Editar concurso
                </Button>
              }
            >
              {disciplines.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Este concurso ainda não tem disciplinas. Use "Editar concurso" para adicioná-las.
                </p>
              ) : (
                <ul className="flex flex-col divide-y">
                  {disciplines.map((d) => (
                    <li
                      key={d.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <span className="flex min-w-0 items-center gap-2 text-sm">
                        <span
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: colors.get(d.id) }}
                        />
                        <span className="truncate">{d.name}</span>
                      </span>
                      <ImportancePicker
                        label={d.name}
                        value={importanceOf(d.id)}
                        onChange={(value) => setImportance((current) => ({ ...current, [d.id]: value }))}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </StepCard>
          )}

          {step === 4 && exam && (
            <StepCard
              title={planName}
              description={weekly ? `Plano semanal para ${exam.name}` : `Ciclo de estudos para ${exam.name}`}
            >
              <div className="flex flex-col gap-6">
                <div className="grid grid-cols-3 gap-3">
                  <Stat label={weekly ? 'Sessões na semana' : 'Sessões no ciclo'} value={String(shares.sessionCount)} />
                  <Stat
                    label="Por semana"
                    value={formatHoursMinutes(
                      (weekly ? availableMinutes(blocks) : cycle.sessionCount * minutesPerSession) * 60,
                    )}
                  />
                  <Stat label="Cada sessão" value={weekly ? `~${minutesPerSession} min` : `${minutesPerSession} min`} />
                </div>
                {weekly && <WeekSchedule sessions={week.sessions} names={names} colors={colors} />}
                {!weekly && cycle.leftoverMinutes > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {cycle.leftoverMinutes} min da semana não completam uma sessão e ficaram fora do ciclo.
                  </p>
                )}
                {preview}
              </div>
            </StepCard>
          )}
        </div>

        {showAside && (
          <aside className="lg:sticky lg:top-4">
            <Card size="sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Sparkles className="size-4" /> {weekly ? 'Prévia da semana' : 'Prévia do ciclo'}
                </CardTitle>
                {shares.sessionCount > 0 && (
                  <CardDescription>
                    {weekly
                      ? `${shares.sessionCount} sessões · ${formatHoursMinutes(availableMinutes(blocks) * 60)} por semana`
                      : `${cycle.sessionCount} sessões de ${minutesPerSession} min por semana`}
                  </CardDescription>
                )}
              </CardHeader>
              <CardContent>
                {preview || (
                  <p className="text-sm text-muted-foreground">
                    {disciplines.length === 0
                      ? 'Adicione disciplinas ao concurso para ver o plano.'
                      : 'Informe seu tempo disponível para ver o plano.'}
                  </p>
                )}
              </CardContent>
            </Card>
          </aside>
        )}
      </div>

      <div className="flex items-center justify-between gap-4 border-t pt-4">
        <Button variant="ghost" onClick={() => (step === 0 ? navigate('/planejamento') : setStep(step - 1))}>
          <ArrowLeft /> {step === 0 ? 'Cancelar' : 'Voltar'}
        </Button>
        {step < LAST_STEP ? (
          <Button disabled={!canAdvance} onClick={() => setStep(step + 1)}>
            Continuar <ArrowRight />
          </Button>
        ) : (
          <Button disabled={!canAdvance} onClick={submit}>
            <Check /> Criar plano
          </Button>
        )}
      </div>

      <ExamFormSheet
        open={examSheet !== null}
        onOpenChange={(open) => !open && setExamSheet(null)}
        exam={examSheet === 'edit' ? (exam ?? undefined) : undefined}
        onSaved={(savedId) => setExamId(savedId)}
      />
    </div>
  );
}

function Stepper({ step, onSelect }: { step: number; onSelect: (step: number) => void }) {
  return (
    <ol className="flex items-center gap-2" aria-label="Etapas">
      {STEPS.map((label, i) => {
        const done = i < step;
        const current = i === step;
        return (
          <li key={label} className="flex flex-1 items-center gap-2 last:flex-none">
            <button
              type="button"
              onClick={() => onSelect(i)}
              disabled={!done}
              aria-current={current ? 'step' : undefined}
              className="flex items-center gap-2 text-sm disabled:cursor-default"
            >
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full border text-xs tabular-nums transition-colors duration-300',
                  done && 'border-primary bg-primary text-primary-foreground',
                  current && 'border-primary text-foreground ring-2 ring-primary/30',
                  !done && !current && 'text-muted-foreground',
                )}
              >
                {done ? <Check className="size-3.5" /> : i + 1}
              </span>
              <span className={cn('hidden sm:inline', current ? 'font-medium' : 'text-muted-foreground')}>{label}</span>
            </button>
            {i < STEPS.length - 1 && (
              <span className="h-px flex-1 bg-border">
                <span
                  className="block h-full bg-primary transition-[width] duration-500 ease-out"
                  style={{ width: done ? '100%' : '0%' }}
                />
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function StepCard({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        {action}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border p-3">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-lg font-medium tabular-nums">{value}</span>
    </div>
  );
}
