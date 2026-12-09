import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Checkbox } from '@/components/atoms/checkbox';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/atoms/sheet';
import { AddNameForm } from '@/components/molecules/add-name-form';
import { EditableName } from '@/components/molecules/editable-name';
import {
  createTopic,
  deleteDiscipline,
  deleteTopic,
  getDisciplineExams,
  getDisciplineTopics,
  setTopicStudied,
  updateDiscipline,
  updateTopic,
  useStudyData,
} from '@/lib/study-store';

/** Right-side panel to manage a discipline's topics. Open while `disciplineId` is set. */
export function DisciplineSheet({
  disciplineId,
  onClose,
}: {
  disciplineId: string | null;
  onClose: () => void;
}) {
  const data = useStudyData();
  const discipline = data.disciplines.find((d) => d.id === disciplineId);

  return (
    <Sheet open={!!discipline} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="overflow-y-auto">
        {discipline && (
          <DisciplineDetails key={discipline.id} disciplineId={discipline.id} onDeleted={onClose} />
        )}
      </SheetContent>
    </Sheet>
  );
}

function DisciplineDetails({ disciplineId, onDeleted }: { disciplineId: string; onDeleted: () => void }) {
  const data = useStudyData();
  const discipline = data.disciplines.find((d) => d.id === disciplineId);
  if (!discipline) return null;

  const exams = getDisciplineExams(data, discipline.id);
  const topics = getDisciplineTopics(data, discipline.id);
  const studiedCount = topics.filter((t) => t.studied).length;

  const remove = () => {
    const message =
      `Excluir a disciplina "${discipline.name}"?` +
      (topics.length ? ` Os ${topics.length} tópicos dela também serão excluídos.` : '') +
      (exams.length ? ` Ela será removida de ${exams.length} concurso(s).` : '');
    if (!window.confirm(message)) return;
    deleteDiscipline(discipline.id);
    onDeleted();
  };

  return (
    <>
      <SheetHeader className="pr-12">
        <SheetTitle>
          <EditableName value={discipline.name} onSave={(name) => updateDiscipline(discipline.id, name)} />
        </SheetTitle>
        <SheetDescription>Gerencie os tópicos desta disciplina.</SheetDescription>
      </SheetHeader>

      <div className="flex flex-col gap-6 px-4">
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-muted-foreground uppercase">Tópicos ({studiedCount}/{topics.length} estudados)</span>
          <AddNameForm placeholder="Novo tópico" onAdd={(name) => createTopic(discipline.id, name)} />
          {topics.length === 0 ? (
            <p className="text-muted-foreground">Nenhum tópico ainda.</p>
          ) : (
            <ul className="flex flex-col">
              {topics.map((topic) => (
                <li key={topic.id} className="flex items-center justify-between gap-2 border-b py-1 last:border-b-0">
                  <div className="flex min-w-0 items-center gap-2">
                    <Checkbox
                      checked={!!topic.studied}
                      onCheckedChange={(checked) => setTopicStudied(topic.id, checked)}
                      title={topic.studied ? 'Marcar como não estudado' : 'Marcar como estudado'}
                    />
                    <EditableName
                      value={topic.name}
                      onSave={(name) => updateTopic(topic.id, name)}
                      className={topic.studied ? 'text-muted-foreground line-through' : undefined}
                    />
                  </div>
                  <Button size="icon-xs" variant="ghost" title="Excluir tópico" onClick={() => deleteTopic(topic.id)}>
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {exams.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-muted-foreground uppercase">Concursos</span>
            <div className="flex flex-wrap gap-1">
              {exams.map((exam) => (
                <Badge key={exam.id} variant="secondary" render={<Link to={`/concursos/${exam.id}`} />}>
                  {exam.name}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </div>

      <SheetFooter className="mt-auto">
        <Button variant="destructive" onClick={remove}>
          <Trash2 /> Excluir disciplina
        </Button>
      </SheetFooter>
    </>
  );
}
