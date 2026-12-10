import { useState, type FormEvent } from 'react';
import { CalendarDays, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { Checkbox } from '@/components/atoms/checkbox';
import { Input } from '@/components/atoms/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/atoms/select';
import { BoardLogo } from '@/components/molecules/board-logo';
import { Label } from '@/components/atoms/label';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/atoms/sheet';
import {
  createCatalogExam,
  getCatalogBoard,
  deleteCatalogExam,
  getCatalogExamDisciplines,
  getCatalogExamTopics,
  getCatalogTopics,
  updateCatalogExam,
  useCatalog,
} from '@/lib/catalog';
import type { CatalogExam } from '@/types/catalog';
import { formatDateOnly } from '@/utils/formatDate';

/** Admin: the catalog's exams and the disciplines each one includes. */
export function AdminExamsPage() {
  const { data, status } = useCatalog();
  // null: closed; 'new': creating; an exam: editing it.
  const [editing, setEditing] = useState<CatalogExam | 'new' | null>(null);

  const remove = (exam: CatalogExam) => {
    if (!window.confirm(`Excluir o modelo "${exam.name}" do catálogo? Quem já usou continua com a sua cópia.`)) return;
    void deleteCatalogExam(exam.id);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-medium">Concursos do catálogo</h1>
          <p className="text-sm text-muted-foreground">
            Todos os usuários veem estes concursos em "Usar um modelo" e podem copiá-los para a própria conta.
          </p>
        </div>
        <Button onClick={() => setEditing('new')}>
          <Plus /> Novo concurso
        </Button>
      </div>

      {status === 'loading' || status === 'idle' ? (
        <p className="text-sm text-muted-foreground">Carregando...</p>
      ) : status === 'error' ? (
        <p className="text-sm text-destructive">Não foi possível carregar o catálogo.</p>
      ) : data.exams.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum concurso no catálogo ainda.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.exams.map((exam) => {
            const disciplines = getCatalogExamDisciplines(data, exam.id);
            const topics = disciplines.reduce((sum, d) => sum + getCatalogExamTopics(data, exam.id, d.id).length, 0);
            const board = getCatalogBoard(data, exam.board_id);
            return (
              <Card key={exam.id}>
                <CardHeader>
                  <CardTitle>{exam.name}</CardTitle>
                  <CardDescription className="flex flex-wrap items-center gap-2">
                    {board && (
                      <span className="flex items-center gap-1.5">
                        <BoardLogo name={board.name} logoUrl={board.logo_url} className="size-5" />
                        {board.name}
                      </span>
                    )}
                    {exam.exam_date && (
                      <span className="flex items-center gap-1">
                        <CalendarDays className="size-3.5" /> {formatDateOnly(exam.exam_date)}
                      </span>
                    )}
                    <span>
                      {disciplines.length} {disciplines.length === 1 ? 'disciplina' : 'disciplinas'} · {topics}{' '}
                      {topics === 1 ? 'tópico' : 'tópicos'}
                    </span>
                  </CardDescription>
                  <CardAction className="flex gap-1">
                    <Button variant="ghost" size="icon-sm" title="Editar" onClick={() => setEditing(exam)}>
                      <Pencil />
                    </Button>
                    <Button variant="ghost" size="icon-sm" title="Excluir" onClick={() => remove(exam)}>
                      <Trash2 />
                    </Button>
                  </CardAction>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      )}

      <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
          {editing !== null && (
            <ExamForm exam={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function ExamForm({ exam, onDone }: { exam?: CatalogExam; onDone: () => void }) {
  const { data } = useCatalog();
  const [name, setName] = useState(exam?.name ?? '');
  const [boardId, setBoardId] = useState<string | null>(exam?.board_id ?? null);
  const [examDate, setExamDate] = useState(exam?.exam_date ?? '');
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(exam ? getCatalogExamDisciplines(data, exam.id).map((d) => d.id) : []),
  );

  const boardItems = [
    { label: 'Sem banca', value: null as string | null },
    ...data.boards.map((b) => ({ label: b.name, value: b.id as string | null })),
  ];

  // Left-out topics; every other topic of a checked discipline is included.
  const [excluded, setExcluded] = useState<Set<string>>(
    () => new Set(exam ? data.examExcludedTopics.filter((e) => e.exam_id === exam.id).map((e) => e.topic_id) : []),
  );

  const setIncluded = (topicIds: string[], included: boolean) =>
    setExcluded((prev) => {
      const next = new Set(prev);
      for (const id of topicIds) {
        if (included) next.delete(id);
        else next.add(id);
      }
      return next;
    });

  const toggle = (id: string, checked: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const input = { name: name.trim(), board_id: boardId, exam_date: examDate };
    if (!input.name) return;
    const disciplineIds = [...selected];
    const excludedTopicIds = [...excluded];
    void (exam
      ? updateCatalogExam(exam.id, input, disciplineIds, excludedTopicIds)
      : createCatalogExam(input, disciplineIds, excludedTopicIds));
    onDone();
  };

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col">
      <SheetHeader>
        <SheetTitle>{exam ? 'Editar concurso do catálogo' : 'Novo concurso do catálogo'}</SheetTitle>
        <SheetDescription>
          Escolha as disciplinas e, em cada uma, os tópicos que o concurso cobra. Para criar ou ordenar tópicos, use
          Disciplinas. Mudanças valem para quem usar o modelo daqui em diante.
        </SheetDescription>
      </SheetHeader>

      <div className="flex flex-col gap-4 px-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="catalog-exam-name">Nome</Label>
          <Input
            id="catalog-exam-name"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Analista Judiciário - TRF 1"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label>Banca</Label>
          <Select items={boardItems} value={boardId} onValueChange={(id) => setBoardId(id)}>
            <SelectTrigger className="w-full" aria-label="Banca">
              <SelectValue placeholder="Sem banca" />
            </SelectTrigger>
            <SelectContent>
              {boardItems.map((item) => (
                <SelectItem key={item.value ?? 'none'} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {data.boards.length === 0 && (
            <span className="text-xs text-muted-foreground">Nenhuma banca cadastrada. Crie as bancas em Bancas.</span>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="catalog-exam-date">Data da prova</Label>
          <Input id="catalog-exam-date" type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} />
        </div>
        <div className="flex flex-col gap-2">
          <Label>Disciplinas</Label>
          {data.disciplines.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma disciplina no catálogo ainda. Crie as disciplinas em Disciplinas.
            </p>
          ) : (
            <div className="flex flex-col gap-2 rounded-lg border p-3">
              {data.disciplines.map((discipline) => {
                const topics = getCatalogTopics(data, discipline.id);
                const isSelected = selected.has(discipline.id);
                const included = topics.filter((t) => !excluded.has(t.id)).length;
                const ids = topics.map((t) => t.id);
                return (
                  <div key={discipline.id} className="flex flex-col gap-1.5">
                    <label className="flex items-center gap-2">
                      <Checkbox checked={isSelected} onCheckedChange={(checked) => toggle(discipline.id, checked)} />
                      <span className="font-medium">{discipline.name}</span>
                      <span className="text-sm text-muted-foreground tabular-nums">
                        {isSelected
                          ? `${included} de ${topics.length} ${topics.length === 1 ? 'tópico' : 'tópicos'}`
                          : `${topics.length} ${topics.length === 1 ? 'tópico' : 'tópicos'}`}
                      </span>
                    </label>
                    {isSelected && topics.length > 0 && (
                      <div className="ml-6 flex flex-col gap-1.5 border-l pl-3">
                        <div className="flex gap-3 text-xs">
                          <button
                            type="button"
                            className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-50"
                            disabled={included === topics.length}
                            onClick={() => setIncluded(ids, true)}
                          >
                            Marcar todos
                          </button>
                          <button
                            type="button"
                            className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-50"
                            disabled={included === 0}
                            onClick={() => setIncluded(ids, false)}
                          >
                            Desmarcar todos
                          </button>
                        </div>
                        {topics.map((topic) => (
                          <label key={topic.id} className="flex items-start gap-2 text-sm">
                            <Checkbox
                              className="mt-0.5"
                              checked={!excluded.has(topic.id)}
                              onCheckedChange={(checked) => setIncluded([topic.id], checked)}
                            />
                            <span className={excluded.has(topic.id) ? 'text-muted-foreground line-through' : undefined}>
                              {topic.name}
                            </span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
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
