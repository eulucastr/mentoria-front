import { useState, type FormEvent } from 'react';
import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/atoms/select';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/atoms/sheet';
import { ToggleGroup, ToggleGroupItem } from '@/components/atoms/toggle-group';
import { daysFromNow, scheduleReviews } from '@/lib/reviews';
import { dayKey } from '@/lib/study-stats';
import { getDisciplineTopics, getExamDisciplines, getExamTopics, sortByName, useStudyData } from '@/lib/study-store';

/** Quick choices for when a review is due. */
export const REVIEW_INTERVALS = [
  { days: 1, label: 'Amanhã' },
  { days: 7, label: 'Em 7 dias' },
  { days: 30, label: 'Em 30 dias' },
];

const OTHER = 'other';

/** A day for a review: one of the quick choices, or any date from today on. */
export function ReviewDatePicker({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (date: string) => void;
}) {
  const quick = REVIEW_INTERVALS.find((i) => daysFromNow(i.days) === value);
  const [other, setOther] = useState(!quick);
  const choice = other ? OTHER : quick ? String(quick.days) : OTHER;

  return (
    <div className="flex flex-col gap-2">
      <ToggleGroup
        multiple={false}
        variant="outline"
        spacing={1}
        aria-label="Quando revisar"
        className="flex-wrap"
        value={[choice]}
        onValueChange={(next) => {
          if (!next[0]) return;
          if (next[0] === OTHER) return setOther(true);
          setOther(false);
          onChange(daysFromNow(Number(next[0])));
        }}
      >
        {REVIEW_INTERVALS.map((i) => (
          <ToggleGroupItem
            key={i.days}
            value={String(i.days)}
            className="aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            {i.label}
          </ToggleGroupItem>
        ))}
        <ToggleGroupItem value={OTHER} className="aria-pressed:bg-primary aria-pressed:text-primary-foreground">
          Outra data
        </ToggleGroupItem>
      </ToggleGroup>
      {other && (
        <Input
          id={id}
          type="date"
          min={dayKey(new Date())}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label="Data da revisão"
        />
      )}
    </div>
  );
}

/** Schedules a review of any topic: of the current exam's disciplines, or of all when no exam is current. */
export function ReviewScheduleSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto">
        {/* Remount on open so the form starts empty. */}
        {open && <ScheduleForm onDone={() => onOpenChange(false)} />}
      </SheetContent>
    </Sheet>
  );
}

function ScheduleForm({ onDone }: { onDone: () => void }) {
  const data = useStudyData();
  const examId = data.exams.some((e) => e.id === data.current_exam_id) ? (data.current_exam_id ?? null) : null;
  const disciplines = examId ? getExamDisciplines(data, examId) : sortByName(data.disciplines);
  const [disciplineId, setDisciplineId] = useState<string | null>(disciplines[0]?.id ?? null);
  const [topicId, setTopicId] = useState<string | null>(null);
  const [dueDate, setDueDate] = useState(() => daysFromNow(7));

  const topics = disciplineId
    ? examId
      ? getExamTopics(data, examId, disciplineId)
      : getDisciplineTopics(data, disciplineId)
    : [];
  const disciplineItems = disciplines.map((d) => ({ label: d.name, value: d.id }));
  const topicItems = topics.map((t) => ({ label: t.name, value: t.id }));
  const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(dueDate) && dueDate >= dayKey(new Date());
  const valid = !!topicId && topics.some((t) => t.id === topicId) && dateValid;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid || !topicId) return;
    scheduleReviews([{ topicId, dueDate }]);
    onDone();
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-1 flex-col">
      <SheetHeader>
        <SheetTitle>Agendar revisão</SheetTitle>
        <SheetDescription>Escolha o tópico e o dia em que você quer revisá-lo.</SheetDescription>
      </SheetHeader>

      <div className="flex flex-col gap-4 px-4">
        {disciplines.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {examId ? 'Seu concurso atual ainda não tem disciplinas.' : 'Você ainda não cadastrou disciplinas.'}
          </p>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              <Label>Disciplina</Label>
              <Select
                items={disciplineItems}
                value={disciplineId}
                onValueChange={(id) => {
                  setDisciplineId(id);
                  setTopicId(null);
                }}
              >
                <SelectTrigger
                  className="w-full **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate"
                  aria-label="Disciplina"
                >
                  <SelectValue placeholder="Escolha a disciplina" />
                </SelectTrigger>
                <SelectContent>
                  {disciplineItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-2">
              <Label>Tópico</Label>
              {topicItems.length === 0 ? (
                <p className="text-sm text-muted-foreground">Esta disciplina ainda não tem tópicos.</p>
              ) : (
                <Select items={topicItems} value={topicId} onValueChange={(id) => setTopicId(id)}>
                  <SelectTrigger
                    className="w-full **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate"
                    aria-label="Tópico"
                  >
                    <SelectValue placeholder="Escolha o tópico" />
                  </SelectTrigger>
                  <SelectContent>
                    {topicItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="review-date">Quando revisar</Label>
              <ReviewDatePicker id="review-date" value={dueDate} onChange={setDueDate} />
              {!dateValid && <span className="text-xs text-destructive">Escolha uma data de hoje em diante.</span>}
            </div>
          </>
        )}
      </div>

      <SheetFooter className="mt-auto">
        <Button type="submit" disabled={!valid}>
          Agendar
        </Button>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
      </SheetFooter>
    </form>
  );
}

/** Moves a review to another day. */
export function ReviewRescheduleSheet({
  dueDate,
  onSave,
  onClose,
}: {
  /** The review's current day; null keeps the sheet closed. */
  dueDate: string | null;
  onSave: (date: string) => void;
  onClose: () => void;
}) {
  return (
    <Sheet open={dueDate !== null} onOpenChange={(next) => !next && onClose()}>
      <SheetContent className="overflow-y-auto">
        {dueDate !== null && <RescheduleForm initial={dueDate} onSave={onSave} onClose={onClose} />}
      </SheetContent>
    </Sheet>
  );
}

function RescheduleForm({
  initial,
  onSave,
  onClose,
}: {
  initial: string;
  onSave: (date: string) => void;
  onClose: () => void;
}) {
  const today = dayKey(new Date());
  const [date, setDate] = useState(initial < today ? daysFromNow(1) : initial);
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= today;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    onSave(date);
    onClose();
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-1 flex-col">
      <SheetHeader>
        <SheetTitle>Remarcar revisão</SheetTitle>
        <SheetDescription>Escolha o novo dia da revisão.</SheetDescription>
      </SheetHeader>
      <div className="flex flex-col gap-2 px-4">
        <ReviewDatePicker id="reschedule-date" value={date} onChange={setDate} />
        {!valid && <span className="text-xs text-destructive">Escolha uma data de hoje em diante.</span>}
      </div>
      <SheetFooter className="mt-auto">
        <Button type="submit" disabled={!valid}>
          Salvar
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
      </SheetFooter>
    </form>
  );
}
