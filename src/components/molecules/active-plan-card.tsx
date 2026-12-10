import { cn } from '@/lib/utils';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Info, Play, RotateCcw, Star, Trash2 } from 'lucide-react';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { CycleRing, CycleShares } from '@/components/molecules/cycle-preview';
import { WeekSchedule } from '@/components/molecules/week-schedule';
import { useTimerContext } from '@/contexts/timer-context';
import { useNow } from '@/hooks/use-now';
import { findNextSession, formatClock, nowInWeek } from '@/lib/weekly-plan';
import { completeSession, confirmDeletePlan, describePlan, planSummary, restartCycle } from '@/lib/study-plans';
import type { StudyData } from '@/types/study-data';
import type { StudyPlan, StudyPlansData } from '@/types/study-plan';

const UPCOMING = 3;

/**
 * The active study plan: the next session with its actions, and the cycle as a doughnut.
 * `compact` is the dashboard version: a smaller ring, the next few sessions instead of the
 * weekly shares, and no restart or delete buttons. There the timer is already on the page,
 * so "Estudar agora" only selects the discipline.
 */
export function ActivePlanCard({
  plan,
  plans,
  study,
  compact = false,
}: {
  plan: StudyPlan;
  plans: StudyPlansData;
  study: StudyData;
  compact?: boolean;
}) {
  const navigate = useNavigate();
  const { selectDiscipline } = useTimerContext();
  const now = useNow();
  const { slots, order, names, colors, shares, totalMinutes, exam, current } = describePlan(plans, study, plan);
  const weekly = plan.kind === 'weekly';

  // Weekly plans follow the clock; cycles follow the user's position in the cycle.
  const week = weekly
    ? slots
        .filter((s) => s.weekday !== null && s.start_minute !== null)
        .map((s) => ({
          weekday: s.weekday!,
          start_minute: s.start_minute!,
          minutes: s.minutes,
          discipline_id: s.discipline_id,
        }))
    : [];
  const nextWeekly = weekly ? findNextSession(week, now) : null;
  const nextIndex = weekly ? (nextWeekly?.index ?? 0) : current;
  const next = slots[nextIndex];
  const progress = slots.length ? (current / slots.length) * 100 : 0;
  const today = nowInWeek(now).weekday;

  // Under the next session: the next few of the cycle, or today's sessions of the week.
  const upcoming = weekly
    ? week.flatMap((s, index) =>
        s.weekday === today
          ? [{ index, label: formatClock(s.start_minute), discipline_id: s.discipline_id, minutes: s.minutes }]
          : [],
      )
    : Array.from({ length: Math.min(UPCOMING, Math.max(slots.length - 1, 0)) }, (_, i) => {
        const index = (current + 1 + i) % slots.length;
        return {
          index,
          label: String(index + 1),
          discipline_id: slots[index].discipline_id,
          minutes: slots[index].minutes,
        };
      });
  const otherExam = compact && Boolean(study.current_exam_id) && study.current_exam_id !== plan.exam_id;

  const studyNow = () => {
    if (!next) return;
    selectDiscipline(next.discipline_id);
    if (!compact) navigate('/timer');
  };

  const ring = !weekly && order.length > 0 && (
    <CycleRing
      order={order}
      names={names}
      colors={colors}
      sessionMinutes={plan.session_minutes}
      current={current}
      className={compact ? 'max-w-48' : 'max-w-60'}
    />
  );

  return (
    <Card>
      <CardHeader>
        {compact && <CardDescription>Plano de estudos</CardDescription>}
        <CardTitle className="flex flex-wrap items-center gap-2">
          {plan.name}
          {!compact && (
            <Badge>
              <Star /> Ativo
            </Badge>
          )}
          {otherExam && (
            <Badge variant="secondary" title="O plano ativo é de um concurso diferente do concurso atual">
              <Info /> Plano de outro concurso
            </Badge>
          )}
        </CardTitle>
        <CardDescription>
          {exam?.name} · {planSummary(plan, slots.length, totalMinutes)}
          {!weekly &&
            plan.completed_cycles > 0 &&
            ` · ${plan.completed_cycles} ${plan.completed_cycles === 1 ? 'ciclo concluído' : 'ciclos concluídos'}`}
        </CardDescription>
        <CardAction className="flex gap-1">
          {compact ? (
            <Button variant="ghost" size="sm" render={<Link to="/planejamento" />}>
              Ver planejamento <ArrowRight />
            </Button>
          ) : (
            <>
              {!weekly && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  title="Recomeçar o ciclo"
                  onClick={() => restartCycle(plan)}
                  disabled={current === 0}
                >
                  <RotateCcw />
                </Button>
              )}
              <Button variant="ghost" size="icon-sm" title="Excluir plano" onClick={() => confirmDeletePlan(plan)}>
                <Trash2 />
              </Button>
            </>
          )}
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-6">
        {!next ? (
          <p className="text-sm text-muted-foreground">
            As disciplinas deste plano foram excluídas. Crie um novo plano para continuar.
          </p>
        ) : (
          <div
            className={
              compact
                ? 'grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]'
                : 'grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]'
            }
          >
            {compact && ring}

            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-4 rounded-xl border p-4">
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground">
                    {weekly ? nextWeekly?.when : `Próxima sessão · ${current + 1} de ${slots.length}`}
                  </span>
                  <span
                    key={`${plan.id}:${nextIndex}`}
                    className="flex items-center gap-2 text-2xl font-medium animate-in fade-in slide-in-from-bottom-2 duration-300"
                  >
                    <span
                      className="size-3 shrink-0 rounded-full"
                      style={{ backgroundColor: colors.get(next.discipline_id) }}
                    />
                    <span className="truncate">{names.get(next.discipline_id)}</span>
                  </span>
                  <span className="text-sm text-muted-foreground">{next.minutes} minutos</span>
                </div>
                {!weekly && (
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                    aria-label={`${Math.round(progress)}% do ciclo concluído`}
                  >
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button onClick={studyNow}>
                    <Play /> Estudar agora
                  </Button>
                  {!weekly && (
                    <Button variant="outline" onClick={() => completeSession(plan, slots.length)}>
                      <CheckCircle2 /> Concluí esta sessão
                    </Button>
                  )}
                </div>
              </div>

              {compact && (upcoming.length > 0 || weekly) && (
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-medium text-muted-foreground">{weekly ? 'Hoje' : 'Depois'}</span>
                  {upcoming.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nenhuma sessão marcada para hoje.</p>
                  ) : (
                    <ol className="flex flex-col gap-1.5">
                      {upcoming.map((item) => (
                        <li
                          key={item.index}
                          className={cn(
                            'flex items-center gap-2 text-sm',
                            weekly && item.index < nextIndex && 'opacity-50',
                          )}
                        >
                          <span
                            className={cn(
                              'text-right text-xs tabular-nums text-muted-foreground',
                              weekly ? 'w-10' : 'w-6',
                            )}
                          >
                            {item.label}
                          </span>
                          <span
                            className="size-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: colors.get(item.discipline_id) }}
                          />
                          <span className="truncate">{names.get(item.discipline_id)}</span>
                          <span className="ml-auto shrink-0 text-xs tabular-nums text-muted-foreground">
                            {item.minutes} min
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )}
            </div>

            {!compact && (
              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {weekly ? 'Tempo por disciplina na semana' : 'Tempo por disciplina no ciclo'}
                </span>
                <CycleShares cycle={shares} names={names} colors={colors} />
              </div>
            )}
          </div>
        )}

        {!compact && weekly && week.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-muted-foreground">Semana</span>
            <WeekSchedule sessions={week} names={names} colors={colors} now={now} highlight={nextIndex} />
          </div>
        )}

        {!compact && ring && (
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-muted-foreground">Ciclo</span>
            {ring}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
