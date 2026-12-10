import { useState } from 'react';
import { Lock } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { AchievementIcon } from '@/components/molecules/achievement-icon';
import { ToggleGroup, ToggleGroupItem } from '@/components/atoms/toggle-group';
import { useAchievements } from '@/hooks/use-achievements';
import { CATEGORIES, nextAchievements, progressLabel } from '@/lib/achievements';
import { cn } from '@/lib/utils';
import type { Achievement } from '@/types/achievement';

type Filter = 'all' | 'unlocked' | 'locked';
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'unlocked', label: 'Conquistadas' },
  { value: 'locked', label: 'Em andamento' },
];

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');

function ProgressBar({ value, max, className }: { value: number; max: number; className?: string }) {
  return (
    <div className={cn('h-1.5 overflow-hidden rounded-full bg-muted', className)}>
      <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
    </div>
  );
}

export function AchievementsPage() {
  const achievements = useAchievements();
  const [filter, setFilter] = useState<Filter>('all');

  const unlocked = achievements.filter((a) => a.unlocked).length;
  const next = nextAchievements(achievements, 3);
  const shown = achievements.filter((a) =>
    filter === 'all' ? true : filter === 'unlocked' ? a.unlocked : !a.unlocked,
  );

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h2 className="text-xl font-medium">Conquistas</h2>
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground tabular-nums">
              {unlocked} de {achievements.length}
            </span>{' '}
            conquistas desbloqueadas
          </p>
          <ProgressBar value={unlocked} max={achievements.length} className="h-2 w-72 max-w-full" />
        </div>
        <ToggleGroup
          multiple={false}
          variant="outline"
          spacing={1}
          aria-label="Mostrar"
          value={[filter]}
          onValueChange={(value) => {
            if (value[0]) setFilter(value[0] as Filter);
          }}
        >
          {FILTERS.map((f) => (
            <ToggleGroupItem
              key={f.value}
              value={f.value}
              className="aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {f.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      {next.length > 0 && filter !== 'unlocked' && (
        <Card>
          <CardHeader>
            <CardTitle>Próximas conquistas</CardTitle>
            <CardDescription>As que você está mais perto de desbloquear</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            {next.map((a) => {
              return (
                <div key={a.id} className="flex items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted">
                    <AchievementIcon achievement={a} className="size-4" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="font-medium">{a.name}</span>
                    <ProgressBar value={a.current} max={a.target} />
                    <span className="text-xs text-muted-foreground tabular-nums">{progressLabel(a)}</span>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {CATEGORIES.map((category) => {
        const items = shown.filter((a) => a.category === category.value);
        if (!items.length) return null;
        const all = achievements.filter((a) => a.category === category.value);
        return (
          <section key={category.value} className="flex flex-col gap-3">
            <h3 className="flex items-baseline gap-2 font-medium">
              {category.label}
              <span className="text-sm font-normal text-muted-foreground tabular-nums">
                {all.filter((a) => a.unlocked).length} de {all.length}
              </span>
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {items.map((a) => (
                <AchievementCard key={a.id} achievement={a} />
              ))}
            </div>
          </section>
        );
      })}

      {shown.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {filter === 'unlocked'
              ? 'Nenhuma conquista ainda. Comece uma sessão no timer para desbloquear a primeira.'
              : 'Você desbloqueou todas as conquistas!'}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function AchievementCard({ achievement: a }: { achievement: Achievement }) {
  return (
    <Card size="sm" className={cn(a.unlocked && 'ring-amber-400/40')}>
      <CardContent className="flex items-start gap-3">
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-full',
            a.unlocked ? 'bg-amber-400/15 text-amber-400' : 'bg-muted text-muted-foreground',
          )}
        >
          <AchievementIcon achievement={a} className="size-5" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <span className={cn('font-medium', !a.unlocked && 'text-muted-foreground')}>{a.name}</span>
            {!a.unlocked && <Lock className="size-3.5 shrink-0 text-muted-foreground" aria-label="Bloqueada" />}
          </div>
          <span className="text-xs text-muted-foreground">{a.description}</span>
          {a.unlocked ? (
            <span className="text-xs text-amber-400">
              {a.unlocked_at ? `Conquistada em ${formatDate(a.unlocked_at)}` : 'Conquistada'}
            </span>
          ) : (
            a.target > 1 && (
              <div className="mt-1 flex flex-col gap-1">
                <ProgressBar value={a.current} max={a.target} />
                <span className="text-xs text-muted-foreground tabular-nums">{progressLabel(a)}</span>
              </div>
            )
          )}
        </div>
      </CardContent>
    </Card>
  );
}
