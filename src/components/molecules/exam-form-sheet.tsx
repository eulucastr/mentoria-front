import { useState, type FormEvent } from 'react';
import { Button } from '@/components/atoms/button';
import { Checkbox } from '@/components/atoms/checkbox';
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
import { AddNameForm } from '@/components/molecules/add-name-form';
import {
  createDiscipline,
  createExam,
  getExamDisciplines,
  setExamDisciplines,
  sortByName,
  updateExam,
  useStudyData,
  type Exam,
} from '@/lib/study-store';

/** Side panel to create an exam, or edit one when `exam` is given. */
export function ExamFormSheet({
  open,
  onOpenChange,
  exam,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exam?: Exam;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto">
        {/* Remount on open so the form starts from the current exam values. */}
        {open && <ExamForm exam={exam} onDone={() => onOpenChange(false)} />}
      </SheetContent>
    </Sheet>
  );
}

function ExamForm({ exam, onDone }: { exam?: Exam; onDone: () => void }) {
  const data = useStudyData();
  const [name, setName] = useState(exam?.name ?? '');
  const [board, setBoard] = useState(exam?.board ?? '');
  const [examDate, setExamDate] = useState(exam?.examDate ?? '');
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(exam ? getExamDisciplines(data, exam.id).map((d) => d.id) : []),
  );

  const toggle = (id: string, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const input = { name: name.trim(), board: board.trim(), examDate };
    if (!input.name) return;

    if (exam) {
      updateExam(exam.id, input);
      setExamDisciplines(exam.id, [...selected]);
    } else {
      createExam(input, [...selected]);
    }
    onDone();
  };

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col">
      <SheetHeader>
        <SheetTitle>{exam ? 'Editar concurso' : 'Novo concurso'}</SheetTitle>
        <SheetDescription>Informe os dados do concurso e as disciplinas cobradas.</SheetDescription>
      </SheetHeader>

      <div className="flex flex-col gap-4 px-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="exam-name">Nome</Label>
          <Input
            id="exam-name"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Analista Judiciário - TRF 1"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="exam-board">Banca</Label>
          <Input
            id="exam-board"
            value={board}
            onChange={(e) => setBoard(e.target.value)}
            placeholder="Ex.: Cebraspe, FGV"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="exam-date">Data da prova</Label>
          <Input id="exam-date" type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} />
        </div>

        <div className="flex flex-col gap-2">
          <Label>Disciplinas</Label>
          {data.disciplines.length === 0 ? (
            <p className="text-muted-foreground">Nenhuma disciplina cadastrada ainda.</p>
          ) : (
            <div className="flex flex-col gap-2 rounded-lg border p-3">
              {sortByName(data.disciplines).map((discipline) => (
                <label key={discipline.id} className="flex items-center gap-2">
                  <Checkbox
                    checked={selected.has(discipline.id)}
                    onCheckedChange={(checked) => toggle(discipline.id, checked)}
                  />
                  {discipline.name}
                </label>
              ))}
            </div>
          )}
          <AddNameForm
            placeholder="Nova disciplina"
            onAdd={(disciplineName) => toggle(createDiscipline(disciplineName).id, true)}
          />
        </div>
      </div>

      <SheetFooter className="mt-auto">
        <Button type="submit" disabled={!name.trim()}>
          {exam ? 'Salvar' : 'Criar concurso'}
        </Button>
      </SheetFooter>
    </form>
  );
}
