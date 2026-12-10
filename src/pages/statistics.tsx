import { useState, type ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ReferenceLine, XAxis, YAxis } from 'recharts';
import { ChevronLeft, ChevronRight, Clock, Flame, TrendingDown, TrendingUp } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/atoms/chart';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/atoms/select';
import { StudyCalendar } from '@/components/molecules/study-calendar';
import { ToggleGroup, ToggleGroupItem } from '@/components/atoms/toggle-group';
import { useNow } from '@/hooks/use-now';
import { disciplineColors } from '@/lib/discipline-colors';
import {
  elapsedDays,
  periodContaining,
  periodLabel,
  reportsIn,
  shiftPeriod,
  totalQuestions,
  type Period,
  type Span,
} from '@/lib/question-stats';
import { useSessionReports } from '@/lib/session-reports';
import { useSessions } from '@/lib/sessions';
import {
  busiest,
  busiestTwoHours,
  examProgress,
  focusByDay,
  focusSummary,
  sessionsIn,
  studyStreaks,
  timeBuckets,
  timeByDiscipline,
  timeByHour,
  timeByWeekday,
  WEEKDAY_PLURAL,
  WEEKDAY_SHORT,
} from '@/lib/study-stats';
import { getActivePlan, getPlanDisciplines, useStudyPlans } from '@/lib/study-plans';
import { sortByName, useStudyData } from '@/lib/study-store';
import { formatHoursMinutes } from '@/utils/formatDuration';

const SPANS: { value: Span; label: string; previous: string }[] = [
  { value: 'week', label: 'Semana', previous: 'semana anterior' },
  { value: 'month', label: 'Mês', previous: 'mês anterior' },
  { value: 'year', label: 'Ano', previous: 'ano anterior' },
];

/** Amounts of time, one series per chart: a single hue (slot 1 of the reference palette, dark step). */
const TIME_HUE = '#338ced';
/** Breaks, and disciplines past the eighth or missing: the palette's neutral. */
const NEUTRAL_HUE = '#8a8a8a';
const chartConfig = { hours: { label: 'Tempo', color: TIME_HUE } } satisfies ChartConfig;

const NO_DISCIPLINE = 'Sem disciplina';
const formatNumber = (n: number, digits = 0) => n.toLocaleString('pt-BR', { maximumFractionDigits: digits });
const percent = (part: number, total: number) => (total ? Math.round((part / total) * 100) : 0);
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Tooltip row that shows hours as "1h 30min". */
const timeTooltip = (
  <ChartTooltipContent
    labelFormatter={(_, payload) => capitalize((payload?.[0]?.payload as { title?: string } | undefined)?.title ?? '')}
    formatter={(value) => (
      <div className="flex w-full items-center justify-between gap-4">
        <span className="text-muted-foreground">Tempo</span>
        <span className="font-mono font-medium tabular-nums">
          {formatHoursMinutes(Math.round(Number(value) * 3600))}
        </span>
      </div>
    )}
  />
);

export function StatisticsPage() {
  const data = useStudyData();
  const plans = useStudyPlans();
  const sessions = useSessions();
  const reports = useSessionReports();
  const now = useNow();
  const [period, setPeriod] = useState<Period>(() => periodContaining('month', new Date()));
  const [examId, setExamId] = useState<string | null>(() => data.current_exam_id ?? null);

  const span = SPANS.find((s) => s.value === period.span)!;
  const isCurrent = now >= period.start && now < period.end;

  const inPeriod = sessionsIn(sessions, period, examId);
  const focus = focusSummary(inPeriod);
  const previousFocus = focusSummary(sessionsIn(sessions, shiftPeriod(period, -1), examId)).focusSeconds;
  const byDay = focusByDay(sessions, examId);
  const daysWithStudy = focusByDay(inPeriod, null).size;
  const days = elapsedDays(period, now);
  const streaks = studyStreaks(byDay, now);
  const periodReports = reportsIn(reports, period, examId);
  const questions = totalQuestions(periodReports);
  const focusHours = focus.focusSeconds / 3600;

  // Same colors as the active plan; other disciplines follow in order of time studied.
  const activePlan = getActivePlan(plans, data);
  const byDiscipline = timeByDiscipline(inPeriod);
  const order = [
    ...(activePlan ? getPlanDisciplines(plans, activePlan.id).map((d) => d.discipline_id) : []),
    ...byDiscipline.map((d) => d.disciplineId).filter((id): id is string => id !== null),
    ...sortByName(data.disciplines).map((d) => d.id),
  ];
  const colors = disciplineColors([...new Set(order)]);
  const names = new Map(data.disciplines.map((d) => [d.id, d.name]));
  const colorOf = (id: string | null) => (id ? (colors.get(id) ?? NEUTRAL_HUE) : NEUTRAL_HUE);
  const nameOf = (id: string | null) => (id ? (names.get(id) ?? 'Disciplina excluída') : NO_DISCIPLINE);

  const progressExamId = examId ?? data.current_exam_id;
  const progressExam = data.exams.find((e) => e.id === progressExamId) ?? null;

  const exams = sortByName(data.exams);
  const examItems = [
    { label: 'Todos os concursos', value: null },
    ...exams.map((e) => ({ label: e.name, value: e.id })),
  ];

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <div>
        <h2 className="text-xl font-medium">Estatísticas</h2>
        <p className="text-sm text-muted-foreground">
          Seu tempo de estudo em detalhes. Contam apenas os períodos de foco do timer; pausas aparecem à parte.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <ToggleGroup
          multiple={false}
          variant="outline"
          spacing={1}
          aria-label="Período"
          value={[period.span]}
          onValueChange={(next) => {
            if (next[0]) setPeriod(periodContaining(next[0] as Span, new Date()));
          }}
        >
          {SPANS.map((s) => (
            <ToggleGroupItem
              key={s.value}
              value={s.value}
              className="aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {s.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            title="Período anterior"
            onClick={() => setPeriod(shiftPeriod(period, -1))}
          >
            <ChevronLeft />
          </Button>
          <span className="min-w-40 text-center text-sm font-medium first-letter:uppercase">{periodLabel(period)}</span>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Próximo período"
            onClick={() => setPeriod(shiftPeriod(period, 1))}
            disabled={isCurrent}
          >
            <ChevronRight />
          </Button>
          {!isCurrent && (
            <Button variant="link" size="sm" onClick={() => setPeriod(periodContaining(period.span, new Date()))}>
              Hoje
            </Button>
          )}
        </div>

        <Select items={examItems} value={examId} onValueChange={(id) => setExamId(id)}>
          <SelectTrigger className="w-64 max-w-full sm:ml-auto **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate">
            <SelectValue placeholder="Todos os concursos" />
          </SelectTrigger>
          <SelectContent>
            {examItems.map((item) => (
              <SelectItem key={item.value ?? 'all'} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* 1. Summary */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatTile
          label={
            <>
              <Clock className="size-3.5" /> Horas estudadas
            </>
          }
          value={formatHoursMinutes(focus.focusSeconds)}
          note={<Change current={focus.focusSeconds} previous={previousFocus} previousLabel={span.previous} />}
        />
        <StatTile
          label="Dias estudados"
          value={formatNumber(daysWithStudy)}
          note={`de ${days} ${days === 1 ? 'dia' : 'dias'} ${isCurrent ? 'até hoje' : 'do período'}`}
        />
        <StatTile
          label="Média por dia estudado"
          value={daysWithStudy ? formatHoursMinutes(Math.round(focus.focusSeconds / daysWithStudy)) : '—'}
          note={`${formatHoursMinutes(Math.round(focus.focusSeconds / days))} por dia, contando todos os dias`}
        />
        <StatTile
          label={
            <>
              <Flame className="size-3.5" /> Sequência atual
            </>
          }
          value={`${streaks.current} ${streaks.current === 1 ? 'dia' : 'dias'}`}
          note={`Recorde: ${streaks.best} ${streaks.best === 1 ? 'dia' : 'dias'} seguidos`}
        />
        <StatTile
          label="Questões por hora"
          value={focusHours >= 0.1 ? formatNumber(questions / focusHours, 1) : '—'}
          note={`${formatNumber(questions)} ${questions === 1 ? 'questão' : 'questões'} no período`}
        />
      </div>

      {focus.focusSeconds === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Nenhum tempo de estudo registrado neste período. O tempo é contado enquanto o timer está no foco.
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 xl:grid-cols-2">
            <HoursOverTime sessions={inPeriod} period={period} now={now} isCurrent={isCurrent} />
            <TimeByDiscipline
              rows={byDiscipline.map((d) => ({
                id: d.disciplineId ?? 'none',
                name: nameOf(d.disciplineId),
                color: colorOf(d.disciplineId),
                hours: d.seconds / 3600,
                share: percent(d.seconds, focus.focusSeconds),
              }))}
              period={period}
            />
          </div>
          <div className="grid gap-4 xl:grid-cols-2">
            <WhenYouStudy sessions={inPeriod} period={period} />
            <FocusAndBreaks
              focusSeconds={focus.focusSeconds}
              breakSeconds={focus.breakSeconds}
              averageBlock={focus.averageBlock}
              blocks={focus.focusBlocks}
              endedSessions={periodReports.length}
              period={period}
            />
          </div>
        </>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Progresso nos tópicos</CardTitle>
            <CardDescription>
              {progressExam
                ? `${progressExam.name} · tópicos marcados como estudados`
                : 'Escolha um concurso para ver o progresso'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {progressExam ? (
              <TopicProgress progress={examProgress(data, progressExam.id)} colorOf={colorOf} />
            ) : (
              <p className="text-sm text-muted-foreground">
                Selecione um concurso no filtro acima ou defina um concurso atual.
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Constância</CardTitle>
            <CardDescription>Horas estudadas por dia nas últimas semanas</CardDescription>
          </CardHeader>
          <CardContent>
            <StudyCalendar byDay={byDay} now={now} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatTile({ label, value, note }: { label: ReactNode; value: string; note: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardDescription className="flex items-center gap-1.5">{label}</CardDescription>
        <CardTitle className="text-3xl font-semibold tabular-nums">{value}</CardTitle>
      </CardHeader>
      <CardContent className="flex items-center gap-1.5 text-sm text-muted-foreground">{note}</CardContent>
    </Card>
  );
}

function Change({ current, previous, previousLabel }: { current: number; previous: number; previousLabel: string }) {
  if (!previous) return <>{current ? `Nada estudado no ${previousLabel}` : `Sem comparação com o ${previousLabel}`}</>;
  const diff = current - previous;
  return (
    <>
      {diff >= 0 ? <TrendingUp className="size-4" /> : <TrendingDown className="size-4" />}
      {diff >= 0 ? '+' : '−'}
      {formatHoursMinutes(Math.abs(diff))} vs. {previousLabel}
    </>
  );
}

/** 2. Hours per day (or month), with the period's average as a dashed line. */
function HoursOverTime({
  sessions,
  period,
  now,
  isCurrent,
}: {
  sessions: ReturnType<typeof sessionsIn>;
  period: Period;
  now: Date;
  isCurrent: boolean;
}) {
  const buckets = timeBuckets(sessions, period);
  const total = buckets.reduce((sum, b) => sum + b.hours, 0);
  const elapsed = period.span === 'year' ? (isCurrent ? now.getMonth() + 1 : 12) : elapsedDays(period, now);
  const average = total / elapsed;
  const unit = period.span === 'year' ? 'mês' : 'dia';

  return (
    <Card>
      <CardHeader>
        <CardTitle>Horas estudadas ao longo do tempo</CardTitle>
        <CardDescription>
          Por {unit} · média de {formatHoursMinutes(Math.round(average * 3600))} por {unit} (linha tracejada)
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="aspect-auto h-64 w-full">
          <BarChart data={buckets} margin={{ top: 8, left: 0, right: 0 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={8} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={36}
              allowDecimals={false}
              tickFormatter={(h: number) => `${h}h`}
            />
            <ChartTooltip cursor={{ fill: 'var(--muted)', opacity: 0.5 }} content={timeTooltip} />
            <Bar dataKey="hours" fill="var(--color-hours)" radius={[4, 4, 0, 0]} maxBarSize={36} />
            {average > 0 && (
              <ReferenceLine y={average} stroke="var(--muted-foreground)" strokeDasharray="4 4" strokeWidth={1.5} />
            )}
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

/** 3. Time per discipline, named and colored as in the plan. */
function TimeByDiscipline({
  rows,
  period,
}: {
  rows: { id: string; name: string; color: string; hours: number; share: number }[];
  period: Period;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Tempo por disciplina</CardTitle>
        <CardDescription>{capitalize(periodLabel(period))} · horas e % do tempo estudado</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer
          config={chartConfig}
          className="aspect-auto w-full"
          style={{ height: Math.max(rows.length * 40 + 16, 120) }}
        >
          <BarChart data={rows} layout="vertical" margin={{ left: 0, right: 112 }}>
            <XAxis type="number" hide />
            <YAxis
              type="category"
              dataKey="name"
              tickLine={false}
              axisLine={false}
              width={140}
              tickFormatter={(name: string) => (name.length > 20 ? `${name.slice(0, 19)}…` : name)}
            />
            <ChartTooltip
              cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
              content={
                <ChartTooltipContent
                  labelKey="name"
                  formatter={(value, _name, item) => (
                    <div className="flex w-full items-center justify-between gap-4">
                      <span className="text-muted-foreground">Tempo</span>
                      <span className="font-mono font-medium tabular-nums">
                        {formatHoursMinutes(Math.round(Number(value) * 3600))} ·{' '}
                        {(item.payload as { share: number }).share}%
                      </span>
                    </div>
                  )}
                />
              }
            />
            <Bar dataKey="hours" radius={[0, 4, 4, 0]} maxBarSize={24}>
              {rows.map((row) => (
                <Cell key={row.id} fill={row.color} />
              ))}
              <LabelList
                dataKey="hours"
                position="right"
                className="fill-foreground tabular-nums"
                fontSize={12}
                formatter={(value) => {
                  const hours = Number(value);
                  const row = rows.find((r) => r.hours === hours);
                  return `${formatHoursMinutes(Math.round(hours * 3600))} · ${row?.share ?? 0}%`;
                }}
              />
            </Bar>
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

/** 4. Weekday and hour of day, with the busiest of each said in words. */
function WhenYouStudy({ sessions, period }: { sessions: ReturnType<typeof sessionsIn>; period: Period }) {
  const weekdays = timeByWeekday(sessions);
  const hours = timeByHour(sessions);
  const topDay = busiest(weekdays);
  const topHours = busiestTwoHours(hours);
  const weekdayData = weekdays.map((seconds, i) => ({
    label: WEEKDAY_SHORT[i],
    title: WEEKDAY_SHORT[i],
    hours: seconds / 3600,
  }));
  const hourData = hours.map((seconds, h) => ({ label: `${h}h`, title: `${h}h–${h + 1}h`, hours: seconds / 3600 }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Quando você estuda</CardTitle>
        <CardDescription>{capitalize(periodLabel(period))}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {topDay !== null && topHours !== null && (
          <p className="text-sm">
            Você estuda mais <strong className="font-medium">{WEEKDAY_PLURAL[topDay]}</strong>, e o horário com mais
            estudo é{' '}
            <strong className="font-medium">
              entre {topHours}h e {(topHours + 2) % 24}h
            </strong>
            .
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-2 text-xs text-muted-foreground">Por dia da semana</p>
            <ChartContainer config={chartConfig} className="aspect-auto h-40 w-full">
              <BarChart data={weekdayData} margin={{ top: 4, left: 0, right: 0 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={6} />
                <YAxis hide />
                <ChartTooltip cursor={{ fill: 'var(--muted)', opacity: 0.5 }} content={timeTooltip} />
                <Bar dataKey="hours" fill="var(--color-hours)" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ChartContainer>
          </div>
          <div>
            <p className="mb-2 text-xs text-muted-foreground">Por hora do dia</p>
            <ChartContainer config={chartConfig} className="aspect-auto h-40 w-full">
              <BarChart data={hourData} margin={{ top: 4, left: 0, right: 0 }} barCategoryGap={1}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={6} interval={5} />
                <YAxis hide />
                <ChartTooltip cursor={{ fill: 'var(--muted)', opacity: 0.5 }} content={timeTooltip} />
                <Bar dataKey="hours" fill="var(--color-hours)" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/** 5. Focus against breaks, as one proportion bar, plus focus block length. */
function FocusAndBreaks({
  focusSeconds,
  breakSeconds,
  averageBlock,
  blocks,
  endedSessions,
  period,
}: {
  focusSeconds: number;
  breakSeconds: number;
  averageBlock: number;
  blocks: number;
  endedSessions: number;
  period: Period;
}) {
  const total = focusSeconds + breakSeconds;
  const focusShare = percent(focusSeconds, total);
  const parts = [
    { label: 'Foco', seconds: focusSeconds, share: focusShare, color: TIME_HUE },
    { label: 'Pausas', seconds: breakSeconds, share: 100 - focusShare, color: NEUTRAL_HUE },
  ].filter((p) => p.seconds > 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Foco e pausas</CardTitle>
        <CardDescription>{capitalize(periodLabel(period))} · tempo no timer</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={`Foco ${focusShare}%`}>
            {parts.map((p) => (
              <div key={p.label} style={{ width: `${(p.seconds / total) * 100}%`, background: p.color }} />
            ))}
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            {parts.map((p) => (
              <span key={p.label} className="flex items-center gap-2">
                <span className="size-2.5 rounded-sm" style={{ background: p.color }} />
                {p.label}: <span className="font-medium tabular-nums">{formatHoursMinutes(p.seconds)}</span>
                <span className="text-muted-foreground">({p.share}%)</span>
              </span>
            ))}
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-muted-foreground">Bloco de foco médio</dt>
            <dd className="text-2xl font-semibold tabular-nums">{formatHoursMinutes(averageBlock)}</dd>
            <dd className="text-xs text-muted-foreground">
              {blocks} {blocks === 1 ? 'bloco' : 'blocos'}, contados entre pausas
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Sessões encerradas</dt>
            <dd className="text-2xl font-semibold tabular-nums">{endedSessions}</dd>
            <dd className="text-xs text-muted-foreground">Encerradas com o botão de parar</dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
}

/** 6. Studied topics out of each discipline's total for one exam. */
function TopicProgress({
  progress,
  colorOf,
}: {
  progress: ReturnType<typeof examProgress>;
  colorOf: (id: string | null) => string;
}) {
  if (!progress.disciplines.length) {
    return <p className="text-sm text-muted-foreground">Este concurso ainda não tem disciplinas.</p>;
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        <span className="text-2xl font-semibold tabular-nums">{progress.percent}%</span>{' '}
        <span className="text-muted-foreground">
          · {progress.studied} de {progress.total} tópicos estudados
        </span>
      </p>
      <ul className="flex flex-col gap-3">
        {progress.disciplines.map(({ discipline, studied, total }) => (
          <li key={discipline.id} className="flex flex-col gap-1.5 text-sm">
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate">{discipline.name}</span>
              <span className="shrink-0 text-muted-foreground tabular-nums">
                {studied} de {total} · {percent(studied, total)}%
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full"
                style={{ width: `${percent(studied, total)}%`, background: colorOf(discipline.id) }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
