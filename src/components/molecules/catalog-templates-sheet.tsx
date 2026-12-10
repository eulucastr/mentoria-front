import { useEffect, useState } from 'react';
import { CalendarDays, Check, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';
import { BoardLogo } from '@/components/molecules/board-logo';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/atoms/sheet';
import {
  getCatalogBoard,
  getCatalogExamDisciplines,
  getCatalogExamTopics,
  getCatalogTopics,
  loadCatalog,
  useCatalog,
} from '@/lib/catalog';
import { planDisciplineImport, planExamImport, sameName } from '@/lib/catalog-import';
import { applyCatalogImport, useStudyData } from '@/lib/study-store';
import { formatDateOnly } from '@/utils/formatDate';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const matches = (text: string, query: string) =>
  text.toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR'));

/**
 * Lists what admins published and copies the chosen item into the user's account.
 * kind "exam": a whole exam with its disciplines and topics; "discipline": one discipline with its topics.
 */
export function CatalogTemplatesSheet({
  kind,
  open,
  onOpenChange,
  onCopied,
}: {
  kind: 'exam' | 'discipline';
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called with the id of the user's new exam, or of the (new or reused) discipline. */
  onCopied?: (id: string) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        {open && (
          <Templates
            kind={kind}
            onCopied={(id) => {
              onOpenChange(false);
              onCopied?.(id);
            }}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function Templates({ kind, onCopied }: { kind: 'exam' | 'discipline'; onCopied: (id: string) => void }) {
  const { data: catalog, status } = useCatalog();
  const study = useStudyData();
  const [query, setQuery] = useState('');

  useEffect(() => {
    // Always fresh when opened, so admins' latest changes show.
    void loadCatalog(true);
  }, []);

  const copyExam = (catalogExamId: string) => {
    const plan = planExamImport(study, catalog, catalogExamId, new Date());
    if (!plan) return;
    applyCatalogImport(plan);
    toast.success(`Concurso "${plan.exam.name}" adicionado. Agora é seu: edite como quiser.`);
    onCopied(plan.exam.id);
  };

  const copyDiscipline = (catalogDisciplineId: string) => {
    const plan = planDisciplineImport(study, catalog, [catalogDisciplineId], new Date());
    const copy = plan.copies.get(catalogDisciplineId);
    if (!copy) return;
    applyCatalogImport(plan);
    const name = catalog.disciplines.find((d) => d.id === catalogDisciplineId)?.name ?? '';
    toast.success(
      plan.disciplines.length
        ? `Disciplina "${name}" adicionada com ${plural(plan.topics.length, 'tópico', 'tópicos')}.`
        : plan.topics.length
          ? `Você já tinha "${name}": ${plural(plan.topics.length, 'tópico novo adicionado', 'tópicos novos adicionados')}.`
          : `Você já tem "${name}" com todos os tópicos do modelo.`,
    );
    onCopied(copy.disciplineId);
  };

  const boardOf = (boardId: string | null) => getCatalogBoard(catalog, boardId);
  const exams = catalog.exams.filter((e) => matches(`${e.name} ${boardOf(e.board_id)?.name ?? ''}`, query));
  const disciplines = catalog.disciplines.filter((d) => matches(d.name, query));
  const empty = kind === 'exam' ? catalog.exams.length === 0 : catalog.disciplines.length === 0;

  return (
    <div className="flex flex-col">
      <SheetHeader>
        <SheetTitle>{kind === 'exam' ? 'Usar um modelo de concurso' : 'Usar um modelo de disciplina'}</SheetTitle>
        <SheetDescription>
          {kind === 'exam'
            ? 'Copia o concurso, suas disciplinas e tópicos para a sua conta. Depois é só editar como quiser.'
            : 'Copia a disciplina e seus tópicos para a sua conta. Se você já tem uma com o mesmo nome, só os tópicos que faltam são adicionados.'}
        </SheetDescription>
      </SheetHeader>

      <div className="flex flex-col gap-3 px-4 pb-4">
        {status !== 'ready' && catalog.exams.length + catalog.disciplines.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {status === 'error' ? 'Não foi possível carregar os modelos. Tente novamente mais tarde.' : 'Carregando...'}
          </p>
        ) : empty ? (
          <p className="text-sm text-muted-foreground">Ainda não há modelos disponíveis.</p>
        ) : (
          <>
            <div className="relative">
              <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={kind === 'exam' ? 'Buscar por nome ou banca' : 'Buscar disciplina'}
                className="pl-8"
                aria-label="Buscar"
              />
            </div>

            {kind === 'exam' ? (
              <ul className="flex flex-col gap-2">
                {exams.map((exam) => {
                  const examDisciplines = getCatalogExamDisciplines(catalog, exam.id);
                  const topics = examDisciplines.reduce(
                    (sum, d) => sum + getCatalogExamTopics(catalog, exam.id, d.id).length,
                    0,
                  );
                  const alreadyHas = study.exams.some((e) => sameName(e.name, exam.name));
                  const board = boardOf(exam.board_id);
                  return (
                    <li key={exam.id} className="flex flex-col gap-2 rounded-lg border p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 flex-col gap-1">
                          <span className="font-medium">{exam.name}</span>
                          <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            {board && (
                              <span className="flex items-center gap-1.5">
                                <BoardLogo name={board.name} logoUrl={board.logo_url} className="size-5" />
                                <Badge variant="secondary">{board.name}</Badge>
                              </span>
                            )}
                            {exam.exam_date && (
                              <span className="flex items-center gap-1">
                                <CalendarDays className="size-3" /> {formatDateOnly(exam.exam_date)}
                              </span>
                            )}
                            {plural(examDisciplines.length, 'disciplina', 'disciplinas')} ·{' '}
                            {plural(topics, 'tópico', 'tópicos')}
                          </span>
                        </div>
                        <Button
                          size="sm"
                          variant={alreadyHas ? 'outline' : 'default'}
                          onClick={() => copyExam(exam.id)}
                        >
                          {alreadyHas ? 'Usar de novo' : 'Usar'}
                        </Button>
                      </div>
                      {examDisciplines.length > 0 && (
                        <p className="text-xs text-muted-foreground">
                          {examDisciplines.map((d) => d.name).join(' · ')}
                        </p>
                      )}
                      {alreadyHas && (
                        <p className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Check className="size-3" /> Você já tem um concurso com este nome.
                        </p>
                      )}
                    </li>
                  );
                })}
                {exams.length === 0 && <p className="text-sm text-muted-foreground">Nenhum concurso encontrado.</p>}
              </ul>
            ) : (
              <ul className="flex flex-col gap-2">
                {disciplines.map((discipline) => {
                  const topics = getCatalogTopics(catalog, discipline.id);
                  const alreadyHas = study.disciplines.some((d) => sameName(d.name, discipline.name));
                  return (
                    <li key={discipline.id} className="flex flex-col gap-2 rounded-lg border p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 flex-col gap-1">
                          <span className="font-medium">{discipline.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {plural(topics.length, 'tópico', 'tópicos')}
                            {alreadyHas && ' · você já tem esta disciplina'}
                          </span>
                        </div>
                        <Button
                          size="sm"
                          variant={alreadyHas ? 'outline' : 'default'}
                          onClick={() => copyDiscipline(discipline.id)}
                        >
                          {alreadyHas ? 'Completar tópicos' : 'Usar'}
                        </Button>
                      </div>
                      {topics.length > 0 && (
                        <p className="line-clamp-2 text-xs text-muted-foreground">
                          {topics.map((t) => t.name).join(' · ')}
                        </p>
                      )}
                    </li>
                  );
                })}
                {disciplines.length === 0 && (
                  <p className="text-sm text-muted-foreground">Nenhuma disciplina encontrada.</p>
                )}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
