import { useEffect, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Checkbox } from '@/components/atoms/checkbox';
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/atoms/select';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/atoms/sheet';
import { AddNameForm } from '@/components/molecules/add-name-form';
import { BoardLogo } from '@/components/molecules/board-logo';
import { loadCatalog, useCatalog } from '@/lib/catalog';
import { sameName } from '@/lib/catalog-import';
import { ExamTopicList } from '@/components/molecules/exam-topic-list';
import {
  createDiscipline,
  createExam,
  getDisciplineTopics,
  getExamDisciplines,
  getExamTopicOrder,
  setExamDisciplines,
  setExamTopicSelection,
  sortByName,
  updateExam,
  useStudyData,
} from '@/lib/study-store';
import type { Exam } from '@/types/exam';

/** Side panel to create an exam, or edit one when `exam` is given. */
export function ExamFormSheet({
  open,
  onOpenChange,
  exam,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exam?: Exam;
  /** Called with the exam's id after it is saved. */
  onSaved?: (examId: string) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        {/* Remount on open so the form starts from the current exam values. */}
        {open && (
          <ExamForm
            exam={exam}
            onDone={(examId) => {
              onOpenChange(false);
              if (examId) onSaved?.(examId);
            }}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function ExamForm({ exam, onDone }: { exam?: Exam; onDone: (savedExamId?: string) => void }) {
  const data = useStudyData();
  const [name, setName] = useState(exam?.name ?? '');
  const [board, setBoard] = useState(exam?.board ?? '');
  const [examDate, setExamDate] = useState(exam?.exam_date ?? '');
  const [catalogExamId, setCatalogExamId] = useState<string | null>(exam?.catalog_exam_id ?? null);
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(exam ? getExamDisciplines(data, exam.id).map((d) => d.id) : []),
  );
  // Topic choices are a draft until the form is saved. Orders hold only the disciplines reordered here.
  const [excluded, setExcluded] = useState<Set<string>>(
    () => new Set(exam ? data.examExcludedTopics.filter((e) => e.exam_id === exam.id).map((e) => e.topic_id) : []),
  );
  const [reordered, setReordered] = useState<Record<string, string[]>>({});

  const topicsOf = (disciplineId: string) => {
    const saved = exam ? getExamTopicOrder(data, exam.id, disciplineId) : getDisciplineTopics(data, disciplineId);
    const order = reordered[disciplineId];
    return order ? order.flatMap((id) => saved.filter((topic) => topic.id === id)) : saved;
  };

  const toggleTopic = (topicId: string, included: boolean) => {
    setExcluded((prev) => {
      const next = new Set(prev);
      if (included) next.delete(topicId);
      else next.add(topicId);
      return next;
    });
  };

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
    const input = { name: name.trim(), board: board.trim(), exam_date: examDate, catalog_exam_id: catalogExamId };
    if (!input.name) return;

    const disciplineIds = [...selected];
    const topicOrders = disciplineIds.map((id) => topicsOf(id).map((topic) => topic.id));
    const excludedTopicIds = topicOrders.flat().filter((id) => excluded.has(id));

    let examId = exam?.id;
    if (examId) {
      updateExam(examId, input);
      setExamDisciplines(examId, disciplineIds);
    } else {
      examId = createExam(input, disciplineIds).id;
    }
    setExamTopicSelection(examId, topicOrders, excludedTopicIds);
    onDone(examId);
  };

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col">
      <SheetHeader>
        <SheetTitle>{exam ? 'Editar concurso' : 'Novo concurso'}</SheetTitle>
        <SheetDescription>
          Informe os dados do concurso, as disciplinas cobradas e os tópicos de cada uma.
        </SheetDescription>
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
        <BoardPicker value={board} onChange={setBoard} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="exam-date">Data da prova</Label>
          <Input id="exam-date" type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} />
        </div>
        <CatalogExamPicker value={catalogExamId} onChange={setCatalogExamId} />

        <div className="flex flex-col gap-2">
          <Label>Disciplinas e tópicos</Label>
          {data.disciplines.length === 0 ? (
            <p className="text-muted-foreground">Nenhuma disciplina cadastrada ainda.</p>
          ) : (
            <div className="flex flex-col gap-2 rounded-lg border p-3">
              {sortByName(data.disciplines).map((discipline) => {
                const topics = topicsOf(discipline.id);
                return (
                  <div key={discipline.id} className="flex flex-col gap-1">
                    <label className="flex items-center gap-2 font-medium">
                      <Checkbox
                        checked={selected.has(discipline.id)}
                        onCheckedChange={(checked) => toggle(discipline.id, checked)}
                      />
                      {discipline.name}
                    </label>
                    {selected.has(discipline.id) && topics.length > 0 && (
                      <div className="pl-2">
                        <ExamTopicList
                          topics={topics}
                          excluded={excluded}
                          onToggle={toggleTopic}
                          onReorder={(ids) => setReordered((prev) => ({ ...prev, [discipline.id]: ids }))}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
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

const NEW_BOARD = '__new__';

/**
 * Banca of the user's exam, saved as its name. The list has the catalog's bancas (with logos) and the ones
 * the user already typed in other exams; "Nova banca" lets them type any other name.
 */
function BoardPicker({ value, onChange }: { value: string; onChange: (board: string) => void }) {
  const data = useStudyData();
  const { data: catalog } = useCatalog();
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    void loadCatalog();
  }, []);

  const options: { name: string; logoUrl: string }[] = [];
  for (const board of catalog.boards) options.push({ name: board.name, logoUrl: board.logo_url });
  for (const exam of data.exams) {
    const name = exam.board.trim();
    if (name && !options.some((o) => sameName(o.name, name))) options.push({ name, logoUrl: '' });
  }
  options.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

  // The saved name as listed (the catalog's spelling when it matches), or the typed one.
  const listed = options.find((o) => sameName(o.name, value));
  const items = [
    { label: 'Sem banca', value: '' },
    ...options.map((o) => ({ label: o.name, value: o.name })),
    { label: 'Nova banca…', value: NEW_BOARD },
  ];

  if (typing || (value.trim() && !listed)) {
    return (
      <div className="flex flex-col gap-2">
        <Label htmlFor="exam-board">Banca</Label>
        <Input
          id="exam-board"
          autoFocus={typing}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Nome da nova banca"
        />
        <button
          type="button"
          className="self-start text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
          onClick={() => {
            setTyping(false);
            onChange('');
          }}
        >
          Escolher da lista
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Label>Banca</Label>
      <Select
        items={items}
        value={listed?.name ?? ''}
        onValueChange={(next) => {
          if (next === NEW_BOARD) {
            onChange('');
            setTyping(true);
          } else {
            onChange(next ?? '');
          }
        }}
      >
        <SelectTrigger className="w-full" aria-label="Banca">
          <SelectValue placeholder="Sem banca" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="">Sem banca</SelectItem>
          {options.length > 0 && <SelectSeparator />}
          {options.map((o) => (
            <SelectItem key={o.name} value={o.name}>
              <span className="flex items-center gap-2">
                <BoardLogo name={o.name} logoUrl={o.logoUrl} className="size-5 text-[8px]" />
                {o.name}
              </span>
            </SelectItem>
          ))}
          <SelectSeparator />
          <SelectItem value={NEW_BOARD}>
            <span className="flex items-center gap-2">
              <Plus className="size-4" /> Nova banca…
            </span>
          </SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

/**
 * The catalog exam this exam corresponds to. Linking puts the user in that exam's ranking while it is their
 * current exam. Copies from "Usar um modelo" come linked.
 */
function CatalogExamPicker({ value, onChange }: { value: string | null; onChange: (id: string | null) => void }) {
  const { data: catalog } = useCatalog();
  const items = [
    { label: 'Nenhum', value: null as string | null },
    ...catalog.exams.map((e) => ({ label: e.name, value: e.id as string | null })),
  ];
  // A link to an exam the admin deleted shows as none.
  const current = catalog.exams.some((e) => e.id === value) ? value : null;
  if (catalog.exams.length === 0 && !value) return null;

  return (
    <div className="flex flex-col gap-2">
      <Label>Concurso do catálogo</Label>
      <Select items={items} value={current} onValueChange={(id) => onChange(id)}>
        <SelectTrigger
          className="w-full **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate"
          aria-label="Concurso do catálogo"
        >
          <SelectValue placeholder="Nenhum" />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value ?? 'none'} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <span className="text-xs text-muted-foreground">
        Ligue ao concurso do catálogo que você está estudando para entrar no ranking de quem estuda o mesmo concurso.
      </span>
    </div>
  );
}
