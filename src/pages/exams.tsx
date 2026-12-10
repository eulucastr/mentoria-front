import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarDays, LibraryBig, Plus } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { BoardBadge } from '@/components/molecules/board-logo';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { CatalogTemplatesSheet } from '@/components/molecules/catalog-templates-sheet';
import { ExamFormSheet } from '@/components/molecules/exam-form-sheet';
import { getExamDisciplines, useStudyData } from '@/lib/study-store';
import type { Exam } from '@/types/exam';
import { formatDateOnly } from '@/utils/formatDate';

/** Exams with a date come first (soonest first), then the rest by name. */
const compareExams = (a: Exam, b: Exam) => {
  if (a.exam_date && b.exam_date) return a.exam_date.localeCompare(b.exam_date);
  if (a.exam_date || b.exam_date) return a.exam_date ? -1 : 1;
  return a.name.localeCompare(b.name, 'pt-BR');
};

export function ExamsPage() {
  const data = useStudyData();
  const [creating, setCreating] = useState(false);
  const [usingTemplate, setUsingTemplate] = useState(false);
  const navigate = useNavigate();
  const exams = [...data.exams].sort(compareExams);

  return (
    <div className="flex flex-col gap-4 p-4 lg:p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-medium">Concursos</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setUsingTemplate(true)}>
            <LibraryBig /> Usar um modelo
          </Button>
          <Button onClick={() => setCreating(true)}>
            <Plus /> Novo concurso
          </Button>
        </div>
      </div>

      {exams.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhum concurso cadastrado ainda. Use um modelo pronto ou clique em "Novo concurso" para começar do zero.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {exams.map((exam) => {
            const disciplineCount = getExamDisciplines(data, exam.id).length;
            return (
              <Link key={exam.id} to={`/concursos/${exam.id}`} className="rounded-xl transition-colors hover:bg-muted/40">
                <Card className="h-full bg-transparent">
                  <CardHeader>
                    <CardTitle>{exam.name}</CardTitle>
                    <CardDescription className="flex flex-wrap items-center gap-2">
                      <BoardBadge name={exam.board} />
                      {exam.exam_date && (
                        <span className="flex items-center gap-1">
                          <CalendarDays className="size-3.5" /> {formatDateOnly(exam.exam_date)}
                        </span>
                      )}
                      <span>
                        {disciplineCount} {disciplineCount === 1 ? 'disciplina' : 'disciplinas'}
                      </span>
                    </CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      <ExamFormSheet open={creating} onOpenChange={setCreating} />
      <CatalogTemplatesSheet
        kind="exam"
        open={usingTemplate}
        onOpenChange={setUsingTemplate}
        onCopied={(examId) => navigate(`/concursos/${examId}`)}
      />
    </div>
  );
}
