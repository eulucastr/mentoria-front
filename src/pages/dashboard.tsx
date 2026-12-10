import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Clock, Flame, Plus, ListChecks, Repeat } from 'lucide-react';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { ActivePlanCard } from '@/components/molecules/active-plan-card';
import { DashboardTimer } from '@/components/molecules/dashboard-timer';
import { StudyCalendar } from '@/components/molecules/study-calendar';
import { useNow } from '@/hooks/use-now';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/atoms/select';
import { useSessionReports } from '@/lib/session-reports';
import { useSessions } from '@/lib/sessions';
import { examProgress, focusByDay, studySeconds, studyStreaks, questionsAnswered } from '@/lib/study-stats';
import { getActivePlan, getPlans, useStudyPlans } from '@/lib/study-plans';
import { setCurrentExam, sortByName, useStudyData } from '@/lib/study-store';
import { formatDateOnly } from '@/utils/formatDate';
import { formatHoursMinutes } from '@/utils/formatDuration';

/** Whole days from today until a YYYY-MM-DD date (negative when it has passed). */
const daysUntil = (date: string) => {
  const [year, month, day] = date.split('-').map(Number);
  const today = new Date();
  const target = new Date(year, month - 1, day);
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((target.getTime() - todayStart.getTime()) / (24 * 60 * 60 * 1000));
};

const daysUntilLabel = (days: number) => {
  if (days > 1) return `faltam ${days} dias`;
  if (days === 1) return 'amanhã';
  if (days === 0) return 'hoje';
  return 'prova realizada';
};

function ProgressBar({ percent, className = 'h-2' }: { percent: number; className?: string }) {
  return (
    <div className={`w-full overflow-hidden rounded-full bg-muted ${className}`}>
      <div className="h-full rounded-full bg-sky-500 transition-[width]" style={{ width: `${percent}%` }} />
    </div>
  );
}

function StatCard({
  label,
  value,
  hint,
  icon = <Clock className="size-3.5" />,
}: {
  label: string;
  value: string | number;
  hint: string;
  icon?: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardDescription className="flex items-center gap-1.5">
          {icon} {label}
        </CardDescription>
        <CardTitle className="text-3xl font-semibold tabular-nums">{value}</CardTitle>
      </CardHeader>
      <CardContent className="text-muted-foreground">{hint}</CardContent>
    </Card>
  );
}

export function DashboardPage() {
  const data = useStudyData();
  const sessions = useSessions();
  const reports = useSessionReports();
  const plans = useStudyPlans();
  const activePlan = getActivePlan(plans, data);
  const hasPlans = getPlans(plans, data).length > 0;
  const now = useNow();

  const exams = sortByName(data.exams);
  const currentExam = data.exams.find((e) => e.id === data.current_exam_id);

  if (exams.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4 p-4 lg:p-6">
        <h2 className="text-xl font-medium">Bem-vindo ao Mentoria</h2>
        <p className="text-sm text-muted-foreground">
          Cadastre um concurso para acompanhar seu tempo de estudo e seu progresso aqui.
        </p>
        <Button render={<Link to="/concursos" />}>
          <Plus /> Cadastrar concurso
        </Button>
      </div>
    );
  }

  // With an exam selected every number is about that exam; otherwise about all study.
  const scope = { examId: currentExam ? currentExam.id : undefined };
  const scopeHint = currentExam ? 'Neste concurso' : 'Em todos os estudos';
  const progress = currentExam ? examProgress(data, currentExam.id) : null;
  const examItems = [
    { label: 'Nenhum', value: null },
    ...exams.map((exam) => ({ label: exam.name, value: exam.id })),
  ];

  // Constância covers all study, whatever exam is current.
  const studyByDay = focusByDay(sessions, null);
  const streaks = studyStreaks(studyByDay, now);
  const days = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`;

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      {/* Current exam */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-muted-foreground uppercase">Concurso atual</span>
          <Select
            items={examItems}
            value={currentExam?.id ?? null}
            onValueChange={(id) => setCurrentExam(id)}
          >
            <SelectTrigger className="w-80 max-w-full **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate">
              <SelectValue placeholder="Selecione um concurso" />
            </SelectTrigger>
            <SelectContent>
              {examItems.map((item) => (
                <SelectItem key={item.value ?? 'none'} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {currentExam && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {currentExam.board && <Badge variant="secondary">{currentExam.board}</Badge>}
            {currentExam.exam_date && (
              <span className="flex items-center gap-1">
                <CalendarDays className="size-3.5" /> {formatDateOnly(currentExam.exam_date)} ·{' '}
                {daysUntilLabel(daysUntil(currentExam.exam_date))}
              </span>
            )}
            <Link
              to={`/concursos/${currentExam.id}`}
              className="underline underline-offset-4 hover:text-foreground"
            >
              Ver concurso
            </Link>
          </div>
        )}
      </div>

      {/* Study plan */}
      {activePlan ? (
        <ActivePlanCard plan={activePlan} plans={plans} study={data} compact />
      ) : (
        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <Repeat className="size-3.5" /> Plano de estudos
            </CardDescription>
            <CardTitle className="text-base font-normal text-muted-foreground">
              {hasPlans
                ? 'Nenhum plano ativo. Escolha um plano para ver aqui a sua próxima sessão.'
                : 'Monte um ciclo de estudos para saber sempre qual disciplina estudar em seguida.'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button variant="outline" render={<Link to={hasPlans ? '/planejamento' : '/planejamento/novo'} />}>
              {hasPlans ? 'Escolher plano' : (
                <>
                  <Plus /> Criar plano
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Study calendar */}
      <Card>
        <CardHeader>
          <CardTitle>Constância</CardTitle>
          <CardDescription className="flex flex-wrap items-center gap-x-1.5">
            <Flame className="size-3.5" /> Sequência atual: {days(streaks.current)} · Recorde: {days(streaks.best)}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <StudyCalendar byDay={studyByDay} now={now} />
        </CardContent>
      </Card>

      {/* Timer and statistics */}
      <div className="grid gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <DashboardTimer />

        <div className="flex min-w-0 flex-col gap-4">
          {/* Study time */}
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
            <StatCard label="Tempo total" value={formatHoursMinutes(studySeconds(sessions, scope))} hint={scopeHint} />
            <StatCard
              label="Últimos 7 dias"
              value={formatHoursMinutes(studySeconds(sessions, { ...scope, lastDays: 7 }))}
              hint={scopeHint}
            />
            <StatCard
              label="Últimos 30 dias"
              value={formatHoursMinutes(studySeconds(sessions, { ...scope, lastDays: 30 }))}
              hint={scopeHint}
            />
            <StatCard
              label="Questões respondidas"
              value={questionsAnswered(reports, scope)}
              hint={scopeHint}
              icon={<ListChecks className="size-3.5" />}
            />
          </div>

          {/* Progress */}
          <Card className="flex-1">
            <CardHeader>
              <CardDescription>Progresso no concurso</CardDescription>
              {progress ? (
                <CardTitle className="text-3xl font-semibold tabular-nums">{progress.percent}%</CardTitle>
              ) : (
                <CardTitle className="text-base font-normal text-muted-foreground">
                  Selecione um concurso para ver o progresso.
                </CardTitle>
              )}
            </CardHeader>

            {progress && (
              <CardContent className="flex flex-col gap-6">
                <div className="flex flex-col gap-2">
                  <ProgressBar percent={progress.percent} />
                  <span className="text-muted-foreground">
                    {progress.studied} de {progress.total} tópicos estudados
                  </span>
                </div>

                {progress.disciplines.length === 0 ? (
                  <p className="text-muted-foreground">
                    Este concurso ainda não tem disciplinas.{' '}
                    <Link to={`/concursos/${currentExam!.id}`} className="underline underline-offset-4">
                      Adicionar disciplinas
                    </Link>
                  </p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {progress.disciplines.map(({ discipline, studied, total }) => (
                      <li
                        key={discipline.id}
                        className="grid grid-cols-[minmax(0,12rem)_1fr_auto] items-center gap-3"
                      >
                        <span className="truncate">{discipline.name}</span>
                        <ProgressBar percent={total ? (studied / total) * 100 : 0} className="h-1.5" />
                        <span className="text-muted-foreground tabular-nums">
                          {total ? `${studied}/${total}` : 'sem tópicos'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
