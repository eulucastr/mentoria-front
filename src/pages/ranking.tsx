import { useEffect, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Clock, ListChecks, Pencil, Trophy, Users } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/atoms/avatar';
import { Button } from '@/components/atoms/button';
import { Card, CardContent } from '@/components/atoms/card';
import { Checkbox } from '@/components/atoms/checkbox';
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import { Skeleton } from '@/components/atoms/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/atoms/toggle-group';
import { rankingName, setDisplayName, setHideRankingAvatar, useProfile } from '@/lib/profile';
import { periodContaining, periodLabel, shiftPeriod, type Period, type Span } from '@/lib/question-stats';
import { fetchRanking, RANKING_SIZE } from '@/lib/ranking';
import { cn } from '@/lib/utils';
import type { RankingEntry, RankingMetric } from '@/types/ranking';
import { formatHoursMinutes } from '@/utils/formatDuration';

const METRICS: { value: RankingMetric; label: string; icon: typeof ListChecks }[] = [
  { value: 'questions', label: 'Questões resolvidas', icon: ListChecks },
  { value: 'hours', label: 'Horas estudadas', icon: Clock },
];
const SPANS: { value: Span; label: string }[] = [
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mês' },
  { value: 'year', label: 'Ano' },
];
const PODIUM_STYLES = [
  'border-amber-400/60 bg-amber-400/10',
  'border-zinc-300/50 bg-zinc-300/10',
  'border-orange-700/60 bg-orange-700/10',
];

const formatTotal = (metric: RankingMetric, total: number) =>
  metric === 'hours'
    ? formatHoursMinutes(total)
    : `${total.toLocaleString('pt-BR')} ${total === 1 ? 'questão' : 'questões'}`;

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return letters
    .map((word) => word[0])
    .join('')
    .toUpperCase();
}

type Result = { key: string; entries: RankingEntry[] | null; failed: boolean };

export function RankingPage() {
  const profile = useProfile();
  const [metric, setMetric] = useState<RankingMetric>('questions');
  const [period, setPeriod] = useState<Period>(() => periodContaining('week', new Date()));
  const [result, setResult] = useState<Result>({ key: '', entries: null, failed: false });

  // Refetch when the filters change, and when the user renames or hides their photo.
  const key = `${metric}:${period.start.toISOString()}:${period.span}:${profile.display_name}:${profile.hide_ranking_avatar}`;
  useEffect(() => {
    let cancelled = false;
    fetchRanking(metric, period).then(
      (entries) => !cancelled && setResult({ key, entries, failed: false }),
      (error) => {
        console.error('Loading the ranking failed', error);
        if (!cancelled) setResult({ key, entries: null, failed: true });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [key, metric, period]);

  const loading = result.key !== key;
  const entries = loading ? [] : (result.entries ?? []);
  const top = entries.filter((e) => e.rank_position <= RANKING_SIZE);
  const podium = top.slice(0, 3);
  const rest = top.slice(3);
  const me = entries.find((e) => e.is_me);
  const meOutside = me && me.rank_position > RANKING_SIZE;
  const now = new Date();
  const isCurrent = now >= period.start && now < period.end;

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-medium">Ranking</h2>
        <p className="text-sm text-muted-foreground">Compare seu ritmo com o de todos os estudantes do Mentoria.</p>
      </div>

      <RankingName />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <ToggleGroup
          multiple={false}
          variant="outline"
          spacing={1}
          aria-label="Ranking"
          value={[metric]}
          onValueChange={(next) => next[0] && setMetric(next[0] as RankingMetric)}
        >
          {METRICS.map((m) => (
            <ToggleGroupItem
              key={m.value}
              value={m.value}
              className="aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              <m.icon /> {m.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <ToggleGroup
          multiple={false}
          variant="outline"
          spacing={1}
          aria-label="Período"
          value={[period.span]}
          onValueChange={(next) => next[0] && setPeriod(periodContaining(next[0] as Span, new Date()))}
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
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col gap-3">
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-36 rounded-xl" />
            ))}
          </div>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-12 rounded-lg" />
          ))}
        </div>
      ) : result.failed ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Não foi possível carregar o ranking. Tente de novo em instantes.
          </CardContent>
        </Card>
      ) : top.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
            <Users className="size-6" />
            Ninguém pontuou neste período ainda.
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-4 animate-in fade-in duration-300">
          {/* Podium */}
          <ol className="grid gap-4 sm:grid-cols-3" aria-label="Pódio">
            {podium.map((entry) => (
              <li
                key={`${entry.rank_position}:${entry.display_name}`}
                className={cn(
                  'flex flex-col items-center gap-2 rounded-xl border p-5 text-center',
                  PODIUM_STYLES[entry.rank_position - 1] ?? PODIUM_STYLES[2],
                  entry.is_me && 'ring-2 ring-primary',
                )}
              >
                <span className="flex items-center gap-1 text-sm font-medium">
                  <Trophy className="size-4" /> {entry.rank_position}º
                </span>
                <Avatar className="size-14">
                  {entry.avatar_url && <AvatarImage src={entry.avatar_url} alt="" />}
                  <AvatarFallback>{initials(entry.display_name)}</AvatarFallback>
                </Avatar>
                <span className="max-w-full truncate font-medium">
                  {entry.display_name}
                  {entry.is_me && <span className="text-muted-foreground"> (você)</span>}
                </span>
                <span className="text-lg font-semibold tabular-nums">{formatTotal(metric, entry.total)}</span>
              </li>
            ))}
          </ol>

          {/* The rest of the top */}
          {rest.length > 0 && (
            <Card className="py-2">
              <ol aria-label={`Posições 4 a ${RANKING_SIZE}`}>
                {rest.map((entry) => (
                  <RankingRow key={`${entry.rank_position}:${entry.display_name}`} entry={entry} metric={metric} />
                ))}
              </ol>
            </Card>
          )}

          {/* The user's own place, when outside the top */}
          {meOutside && (
            <Card className="py-2">
              <ol aria-label="Sua posição">
                <RankingRow entry={me} metric={metric} />
              </ol>
            </Card>
          )}
          {!me && (
            <p className="text-sm text-muted-foreground">
              Você ainda não pontuou neste período.{' '}
              {metric === 'questions'
                ? 'Registre questões ao encerrar uma sessão de estudo.'
                : 'Estude com o timer para somar horas.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function RankingRow({ entry, metric }: { entry: RankingEntry; metric: RankingMetric }) {
  return (
    <li
      className={cn(
        'flex items-center gap-3 px-4 py-2.5 not-last:border-b',
        entry.is_me && 'bg-primary/10 font-medium',
      )}
    >
      <span className="w-10 text-right text-sm tabular-nums text-muted-foreground">{entry.rank_position}º</span>
      <Avatar className="size-8">
        {entry.avatar_url && <AvatarImage src={entry.avatar_url} alt="" />}
        <AvatarFallback className="text-xs">{initials(entry.display_name)}</AvatarFallback>
      </Avatar>
      <span className="min-w-0 flex-1 truncate">
        {entry.display_name}
        {entry.is_me && <span className="font-normal text-muted-foreground"> (você)</span>}
      </span>
      <span className="shrink-0 tabular-nums">{formatTotal(metric, entry.total)}</span>
    </li>
  );
}

/** The name others see in the ranking, and a way to change it. */
function RankingName() {
  const profile = useProfile();
  const current = rankingName(profile);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(current);
  const trimmed = name.trim();
  const valid = trimmed.length >= 2 && trimmed.length <= 30;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setDisplayName(trimmed);
    setEditing(false);
  };

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border px-4 py-3 text-sm">
      {editing ? (
        <form onSubmit={submit} className="flex w-full flex-wrap items-center gap-2">
          <Label htmlFor="ranking-name">Nome no ranking</Label>
          <Input
            id="ranking-name"
            value={name}
            maxLength={30}
            autoFocus
            onChange={(e) => setName(e.target.value)}
            className="w-56"
            aria-invalid={!valid}
          />
          <Button type="submit" size="sm" disabled={!valid}>
            Salvar
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setName(current);
              setEditing(false);
            }}
          >
            Cancelar
          </Button>
          {!valid && <span className="text-destructive">Use de 2 a 30 caracteres.</span>}
        </form>
      ) : (
        <>
          <span>
            Você aparece no ranking como <strong className="font-medium">{current}</strong>
            {profile.hide_ranking_avatar ? ', sem foto.' : ', com sua foto de perfil.'}
          </span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:ml-auto">
            <Label className="flex cursor-pointer items-center gap-2 font-normal">
              <Checkbox
                checked={!profile.hide_ranking_avatar}
                onCheckedChange={(checked) => setHideRankingAvatar(!checked)}
              />
              Mostrar minha foto no ranking
            </Label>
            <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
              <Pencil /> Alterar nome
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
