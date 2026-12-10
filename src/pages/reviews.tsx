import { useState } from 'react';
import { toast } from 'sonner';
import { CalendarClock, Check, EllipsisVertical, Plus, RotateCcw, Undo2 } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/atoms/dropdown-menu';
import {
  REVIEW_INTERVALS,
  ReviewRescheduleSheet,
  ReviewScheduleSheet,
} from '@/components/molecules/review-schedule-sheet';
import {
  completeReview,
  daysFromNow,
  daysUntil,
  deleteReview,
  groupReviews,
  rescheduleReview,
  scheduleReviews,
  useReviews,
} from '@/lib/reviews';
import { useStudyData } from '@/lib/study-store';
import { cn } from '@/lib/utils';
import type { Review } from '@/types/review';
import { formatDateOnly } from '@/utils/formatDate';

/** How many completed reviews to list. */
const DONE_SHOWN = 20;

/** "Hoje", "Amanhã", "Há 3 dias"… */
function dueLabel(dueDate: string): string {
  const days = daysUntil(dueDate);
  if (days === 0) return 'Hoje';
  if (days === 1) return 'Amanhã';
  if (days === -1) return 'Ontem';
  return days < 0 ? `Há ${-days} dias` : `Em ${days} dias`;
}

export function ReviewsPage() {
  const data = useStudyData();
  const all = useReviews();
  const [scheduling, setScheduling] = useState(false);
  const [moving, setMoving] = useState<Review | null>(null);

  // Reviews of topics that were deleted go with them in the database; hide them here too.
  const topics = new Map(data.topics.map((t) => [t.id, t]));
  const disciplines = new Map(data.disciplines.map((d) => [d.id, d]));
  const groups = groupReviews(all.filter((r) => topics.has(r.topic_id)));
  const pending = groups.overdue.length + groups.today.length + groups.upcoming.length;

  const complete = (review: Review) => {
    completeReview(review.id);
    const topic = topics.get(review.topic_id);
    toast.success(`Revisão de "${topic?.name ?? 'tópico'}" concluída.`, {
      description: 'Agendar a próxima revisão deste tópico?',
      // Stays until the user picks an option or closes it.
      duration: Infinity,
      closeButton: true,
      // Wider than other toasts, growing leftward from the corner so it stays on screen.
      style: { width: 'min(30rem, calc(100vw - 2rem))', left: 'auto', right: 0 },
      action: {
        label: 'Em 7 dias',
        onClick: () => scheduleReviews([{ topicId: review.topic_id, dueDate: daysFromNow(7) }]),
      },
      cancel: {
        label: 'Em 30 dias',
        onClick: () => scheduleReviews([{ topicId: review.topic_id, dueDate: daysFromNow(30) }]),
      },
    });
  };

  const row = (review: Review) => {
    const topic = topics.get(review.topic_id);
    const discipline = topic && disciplines.get(topic.discipline_id);
    const days = daysUntil(review.due_date);
    const done = !!review.completed_at;
    return (
      <li key={review.id} className="flex items-center gap-3 px-4 py-2.5 not-last:border-b">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className={cn('truncate font-medium', done && 'text-muted-foreground line-through')}>
            {topic?.name}
          </span>
          <span className="truncate text-xs text-muted-foreground">{discipline?.name}</span>
        </div>
        <span
          className={cn(
            'shrink-0 text-right text-sm tabular-nums',
            !done && days < 0 ? 'text-destructive' : 'text-muted-foreground',
          )}
          title={formatDateOnly(review.due_date)}
        >
          {done
            ? `Concluída em ${new Date(review.completed_at!).toLocaleDateString('pt-BR')}`
            : dueLabel(review.due_date)}
          {!done && <span className="hidden sm:inline"> · {formatDateOnly(review.due_date)}</span>}
        </span>
        {!done && (
          <Button variant="outline" size="sm" onClick={() => complete(review)}>
            <Check /> Concluir
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon-sm" className="text-muted-foreground data-open:bg-muted" />}
          >
            <EllipsisVertical />
            <span className="sr-only">Mais ações</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            {done ? (
              <>
                {REVIEW_INTERVALS.map((i) => (
                  <DropdownMenuItem
                    key={i.days}
                    onClick={() => scheduleReviews([{ topicId: review.topic_id, dueDate: daysFromNow(i.days) }])}
                  >
                    <RotateCcw /> Revisar de novo {i.label.toLowerCase()}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuItem onClick={() => completeReview(review.id, false)}>
                  <Undo2 /> Marcar como pendente
                </DropdownMenuItem>
              </>
            ) : (
              <DropdownMenuItem onClick={() => setMoving(review)}>
                <CalendarClock /> Remarcar
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => deleteReview(review.id)}>
              Excluir
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </li>
    );
  };

  const section = (title: string, list: Review[], className?: string) =>
    list.length > 0 && (
      <section className="flex flex-col gap-2" aria-label={title}>
        <h3 className={cn('text-sm font-medium', className)}>
          {title} <span className="font-normal text-muted-foreground">({list.length})</span>
        </h3>
        <Card className="py-0">
          <ul>{list.map(row)}</ul>
        </Card>
      </section>
    );

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-medium">Revisões</h2>
          <p className="text-sm text-muted-foreground">
            Agende revisões dos tópicos que você estudou para não esquecer o conteúdo.
          </p>
        </div>
        <Button onClick={() => setScheduling(true)}>
          <Plus /> Agendar revisão
        </Button>
      </div>

      {pending === 0 && (
        <Card className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
          <RotateCcw className="size-6" />
          <p>Nenhuma revisão pendente.</p>
          <p>Agende uma aqui ou ao encerrar uma sessão de estudo.</p>
        </Card>
      )}

      {section('Atrasadas', groups.overdue, 'text-destructive')}
      {section('Hoje', groups.today)}
      {section('Próximas', groups.upcoming)}
      {section('Concluídas recentemente', groups.done.slice(0, DONE_SHOWN))}

      <ReviewScheduleSheet open={scheduling} onOpenChange={setScheduling} />
      <ReviewRescheduleSheet
        dueDate={moving?.due_date ?? null}
        onSave={(date) => moving && rescheduleReview(moving.id, date)}
        onClose={() => setMoving(null)}
      />
    </div>
  );
}
