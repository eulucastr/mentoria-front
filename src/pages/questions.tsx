import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from 'recharts';
import { ChevronLeft, ChevronRight, ListChecks, TrendingDown, TrendingUp } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/atoms/chart';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/atoms/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/atoms/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/atoms/toggle-group';
import { useNow } from '@/hooks/use-now';
import {
  elapsedDays,
  periodContaining,
  periodLabel,
  questionBuckets,
  questionsByDiscipline,
  reportsIn,
  shiftPeriod,
  totalQuestions,
  type Period,
  type Span,
} from '@/lib/question-stats';
import { useSessionReports } from '@/lib/session-reports';
import { sortByName, useStudyData } from '@/lib/study-store';

const SPANS: { value: Span; label: string; previous: string }[] = [
  { value: 'week', label: 'Semana', previous: 'semana anterior' },
  { value: 'month', label: 'Mês', previous: 'mês anterior' },
  { value: 'year', label: 'Ano', previous: 'ano anterior' },
];

/** One series showing an amount, so a single hue (slot 1 of the reference palette, dark step). */
const chartConfig = {
  questions: { label: 'Questões', color: '#338ced' },
} satisfies ChartConfig;

const NO_DISCIPLINE = 'Sem disciplina';
const formatNumber = (n: number) => n.toLocaleString('pt-BR');

export function QuestionsPage() {
  const data = useStudyData();
  const reports = useSessionReports();
  const now = useNow();
  const [period, setPeriod] = useState<Period>(() => periodContaining('month', new Date()));
  const [examId, setExamId] = useState<string | null>(() => data.current_exam_id ?? null);

  const exams = sortByName(data.exams);
  const examItems = [
    { label: 'Todos os concursos', value: null },
    ...exams.map((e) => ({ label: e.name, value: e.id })),
  ];
  const span = SPANS.find((s) => s.value === period.span)!;
  const isCurrent = now >= period.start && now < period.end;

  const inPeriod = reportsIn(reports, period, examId);
  const total = totalQuestions(inPeriod);
  const previousTotal = totalQuestions(reportsIn(reports, shiftPeriod(period, -1), examId));
  const change = previousTotal ? Math.round(((total - previousTotal) / previousTotal) * 100) : null;
  const perDay = total / elapsedDays(period, now);
  const buckets = questionBuckets(inPeriod, period);
  const names = new Map(data.disciplines.map((d) => [d.id, d.name]));
  const byDiscipline = questionsByDiscipline(inPeriod).map((d) => ({
    ...d,
    name: d.disciplineId ? (names.get(d.disciplineId) ?? 'Disciplina excluída') : NO_DISCIPLINE,
  }));
  const top = byDiscipline[0];

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <h2 className="text-xl font-medium">Questões</h2>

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

      {/* Stat tiles */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5">
              <ListChecks className="size-3.5" /> Questões resolvidas
            </CardDescription>
            <CardTitle className="text-3xl font-semibold tabular-nums">{formatNumber(total)}</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-1.5 text-muted-foreground">
            {change === null ? (
              previousTotal === 0 && total > 0 ? (
                `Nenhuma no ${span.previous}`
              ) : (
                `Sem comparação com o ${span.previous}`
              )
            ) : (
              <>
                {change >= 0 ? <TrendingUp className="size-4" /> : <TrendingDown className="size-4" />}
                {change > 0 ? '+' : ''}
                {change}% vs. {span.previous}
              </>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Média por dia</CardDescription>
            <CardTitle className="text-3xl font-semibold tabular-nums">
              {perDay.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground">
            {isCurrent
              ? `Nos ${elapsedDays(period, now)} dias até hoje`
              : `Nos ${elapsedDays(period, now)} dias do período`}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Disciplina com mais questões</CardDescription>
            <CardTitle className="truncate text-xl font-semibold">{top ? top.name : '—'}</CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground">
            {top
              ? `${formatNumber(top.questions)} questões · ${Math.round((top.questions / total) * 100)}% do total`
              : 'Nenhuma questão no período'}
          </CardContent>
        </Card>
      </div>

      {total === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Nenhuma questão registrada neste período. As questões são contadas quando você encerra uma sessão de estudo
            no timer.
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Questões resolvidas ao longo do tempo</CardTitle>
                <CardDescription>
                  {period.span === 'year' ? 'Por mês' : 'Por dia'} · {periodLabel(period)}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer config={chartConfig} className="aspect-auto h-64 w-full">
                  <BarChart data={buckets} margin={{ top: 8, left: 0, right: 0 }}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={8} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
                    <ChartTooltip
                      cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
                      content={
                        <ChartTooltipContent
                          labelFormatter={(_, payload) => {
                            const title = (payload?.[0]?.payload as { title?: string } | undefined)?.title ?? '';
                            return title.charAt(0).toUpperCase() + title.slice(1);
                          }}
                        />
                      }
                    />
                    <Bar dataKey="questions" fill="var(--color-questions)" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Questões por disciplina</CardTitle>
                <CardDescription>{periodLabel(period)}</CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={chartConfig}
                  className="aspect-auto w-full"
                  style={{ height: Math.max(byDiscipline.length * 40 + 16, 120) }}
                >
                  <BarChart data={byDiscipline} layout="vertical" margin={{ left: 0, right: 48 }}>
                    <XAxis type="number" hide allowDecimals={false} />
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
                      content={<ChartTooltipContent labelKey="name" />}
                    />
                    <Bar dataKey="questions" fill="var(--color-questions)" radius={[0, 4, 4, 0]} maxBarSize={24}>
                      <LabelList
                        dataKey="questions"
                        position="right"
                        className="fill-foreground tabular-nums"
                        fontSize={12}
                        formatter={(value) => formatNumber(Number(value))}
                      />
                    </Bar>
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Detalhes por disciplina</CardTitle>
              <CardDescription>{periodLabel(period)}</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Disciplina</TableHead>
                    <TableHead className="text-right">Questões</TableHead>
                    <TableHead className="text-right">% do total</TableHead>
                    <TableHead className="text-right">Sessões</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {byDiscipline.map((d) => (
                    <TableRow key={d.disciplineId ?? 'none'}>
                      <TableCell className={d.disciplineId ? undefined : 'text-muted-foreground'}>{d.name}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(d.questions)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {Math.round((d.questions / total) * 100)}%
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{d.sessions}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
