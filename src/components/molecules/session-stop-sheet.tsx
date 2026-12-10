import { useState, type FormEvent } from 'react';
import { Square } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Checkbox } from '@/components/atoms/checkbox';
import { FieldError } from '@/components/atoms/field';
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
import { useTimerContext } from '@/contexts/timer-context';
import { saveSessionReport } from '@/lib/session-reports';
import {
  getDisciplineTopics,
  getExamDisciplines,
  getExamTopics,
  setTopicStudied,
  sortByName,
  useStudyData,
} from '@/lib/study-store';
import { cn } from '@/lib/utils';

/**
 * Stop button of the timer. Pauses the timer and asks what was done in the session;
 * ending the session restarts the timer, and closing the panel carries on from where it was.
 */
export function SessionStopButton({ className, iconClassName }: { className?: string; iconClassName?: string }) {
  const { hasProgress, isRunning, toggleTimer, resetTimer } = useTimerContext();
  const [open, setOpen] = useState(false);
  const [resumeOnCancel, setResumeOnCancel] = useState(false);

  const stop = () => {
    setResumeOnCancel(isRunning);
    if (isRunning) toggleTimer();
    setOpen(true);
  };

  const cancel = () => {
    setOpen(false);
    if (resumeOnCancel) toggleTimer();
  };

  const endSession = () => {
    setOpen(false);
    resetTimer();
  };

  return (
    <>
      <Button
        onClick={stop}
        disabled={!hasProgress}
        className={className}
        title="Encerrar sessão"
        aria-label="Encerrar sessão"
      >
        <Square className={cn('fill-current', iconClassName)} />
      </Button>
      <Sheet open={open} onOpenChange={(next) => !next && cancel()}>
        <SheetContent className="overflow-y-auto">
          {/* Remount on open so every session starts from an empty form. */}
          {open && <SessionReportForm onDone={endSession} />}
        </SheetContent>
      </Sheet>
    </>
  );
}

function SessionReportForm({ onDone }: { onDone: () => void }) {
  const data = useStudyData();
  const { disciplineId, topicId } = useTimerContext();
  const [completed, setCompleted] = useState<Set<string>>(() => new Set());
  const [questions, setQuestions] = useState('0');

  const examId = data.exams.some((e) => e.id === data.current_exam_id) ? (data.current_exam_id ?? null) : null;

  // The exam's disciplines (or all of them), with the one selected in the timer first.
  const available = examId ? getExamDisciplines(data, examId) : sortByName(data.disciplines);
  const selected = data.disciplines.filter((d) => d.id === disciplineId);
  const groups = [...selected, ...available.filter((d) => d.id !== disciplineId)]
    .map((discipline) => ({
      discipline,
      topics: (examId ? getExamTopics(data, examId, discipline.id) : getDisciplineTopics(data, discipline.id)).filter(
        (t) => !t.studied,
      ),
    }))
    .filter((group) => group.topics.length > 0);

  const questionCount = Number(questions);
  const questionsValid =
    questions.trim() !== '' && Number.isSafeInteger(questionCount) && questionCount >= 0;

  const toggle = (id: string, checked: boolean) => {
    setCompleted((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!questionsValid) return;

    completed.forEach((id) => setTopicStudied(id, true));
    saveSessionReport({
      id: crypto.randomUUID(),
      ended_at: new Date().toISOString(),
      discipline_id: disciplineId,
      exam_id: examId,
      completed_topic_ids: [...completed],
      questions_answered: questionCount,
    });
    onDone();
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-1 flex-col">
      <SheetHeader>
        <SheetTitle>Encerrar sessão</SheetTitle>
        <SheetDescription>
          O timer está pausado. Registre o que você fez, ou feche este painel para continuar a sessão.
        </SheetDescription>
      </SheetHeader>

      <div className="flex flex-col gap-4 px-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="session-questions">Questões respondidas</Label>
          <Input
            id="session-questions"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={questions}
            onChange={(e) => setQuestions(e.target.value)}
            aria-invalid={!questionsValid}
          />
          {!questionsValid && <FieldError>Informe um número inteiro, 0 ou maior.</FieldError>}
        </div>

        <div className="flex flex-col gap-2">
          <Label>Tópicos concluídos</Label>
          {groups.length === 0 ? (
            <p className="text-muted-foreground">Nenhum tópico pendente.</p>
          ) : (
            groups.map(({ discipline, topics }) => (
              <div key={discipline.id} className="flex flex-col gap-2 rounded-lg border p-3">
                <span className="text-xs font-medium text-muted-foreground uppercase">{discipline.name}</span>
                {topics.map((topic) => (
                  <label
                    key={topic.id}
                    aria-current={topic.id === topicId ? 'true' : undefined}
                    className={cn(
                      '-mx-1 flex items-center gap-2 rounded-md px-1 py-0.5',
                      topic.id === topicId && 'bg-primary/15 font-medium ring-1 ring-primary/50',
                    )}
                  >
                    <Checkbox
                      checked={completed.has(topic.id)}
                      onCheckedChange={(checked) => toggle(topic.id, checked)}
                    />
                    {topic.name}
                    {topic.id === topicId && (
                      <span className="ml-auto text-xs font-normal text-muted-foreground">Selecionado no timer</span>
                    )}
                  </label>
                ))}
              </div>
            ))
          )}
        </div>
      </div>

      <SheetFooter className="mt-auto">
        <Button type="submit" disabled={!questionsValid}>
          Salvar e encerrar
        </Button>
        <Button type="button" variant="outline" onClick={onDone}>
          Encerrar sem registrar
        </Button>
      </SheetFooter>
    </form>
  );
}
