import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Pencil, Trash2 } from 'lucide-react';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/atoms/card';
import { ExamFormSheet } from '@/components/molecules/exam-form-sheet';
import { deleteExam, getDisciplineTopics, getExamDisciplines, useStudyData } from '@/lib/study-store';
import { formatDateOnly } from '@/utils/formatDate';

export function ExamDetailsPage() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const data = useStudyData();
  const [editing, setEditing] = useState(false);
  const exam = data.exams.find((e) => e.id === examId);

  if (!exam) {
    return (
      <div className="flex flex-col items-start gap-4 p-4 lg:p-6">
        <p className="text-muted-foreground">Concurso não encontrado.</p>
        <Button variant="outline" render={<Link to="/concursos" />}>
          <ArrowLeft /> Voltar para concursos
        </Button>
      </div>
    );
  }

  const disciplines = getExamDisciplines(data, exam.id);

  const remove = () => {
    if (!window.confirm(`Excluir o concurso "${exam.name}"? As disciplinas continuam cadastradas.`)) return;
    deleteExam(exam.id);
    navigate('/concursos');
  };

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Link to="/concursos" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> Concursos
          </Link>
          <h2 className="text-xl font-medium">{exam.name}</h2>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {exam.board && <Badge variant="secondary">{exam.board}</Badge>}
            {exam.examDate && (
              <span className="flex items-center gap-1">
                <CalendarDays className="size-3.5" /> {formatDateOnly(exam.examDate)}
              </span>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setEditing(true)}>
            <Pencil /> Editar
          </Button>
          <Button variant="destructive" onClick={remove}>
            <Trash2 /> Excluir
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <h3 className="font-medium">Disciplinas</h3>
        {disciplines.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhuma disciplina vinculada. Use "Editar" para escolher as disciplinas deste concurso.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {disciplines.map((discipline) => {
              const topics = getDisciplineTopics(data, discipline.id);
              return (
                <Card key={discipline.id} size="sm">
                  <CardHeader>
                    <CardTitle>{discipline.name}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {topics.length === 0 ? (
                      <p className="text-muted-foreground">Nenhum tópico.</p>
                    ) : (
                      <ul className="list-disc pl-4">
                        {topics.map((topic) => (
                          <li key={topic.id}>{topic.name}</li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
        <p className="text-sm text-muted-foreground">
          Os tópicos são gerenciados na página{' '}
          <Link to="/disciplinas" className="underline underline-offset-4">
            Disciplinas
          </Link>
          .
        </p>
      </div>

      <ExamFormSheet open={editing} onOpenChange={setEditing} exam={exam} />
    </div>
  );
}
