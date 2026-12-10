import { useState } from 'react';
import { LibraryBig } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { CatalogTemplatesSheet } from '@/components/molecules/catalog-templates-sheet';
import { DisciplineCard } from '@/components/molecules/discipline-card';
import { DisciplineSheet } from '@/components/molecules/discipline-sheet';
import { AddNameForm } from '@/components/molecules/add-name-form';
import { createDiscipline, sortByName, useStudyData } from '@/lib/study-store';

export function DisciplinesPage() {
  const data = useStudyData();
  const disciplines = sortByName(data.disciplines);
  const [openId, setOpenId] = useState<string | null>(null);
  const [usingTemplate, setUsingTemplate] = useState(false);

  return (
    <div className="flex flex-col gap-4 p-4 lg:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-xl font-medium">Disciplinas</h2>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Button variant="outline" onClick={() => setUsingTemplate(true)}>
            <LibraryBig /> Usar um modelo
          </Button>
          <div className="w-full sm:w-72">
            <AddNameForm placeholder="Nova disciplina" onAdd={createDiscipline} />
          </div>
        </div>
      </div>

      {disciplines.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhuma disciplina cadastrada ainda. Digite um nome acima para criar a primeira.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {disciplines.map((discipline) => (
            <DisciplineCard key={discipline.id} discipline={discipline} onOpen={() => setOpenId(discipline.id)} />
          ))}
        </div>
      )}

      <DisciplineSheet disciplineId={openId} onClose={() => setOpenId(null)} />
      <CatalogTemplatesSheet
        kind="discipline"
        open={usingTemplate}
        onOpenChange={setUsingTemplate}
        onCopied={setOpenId}
      />
    </div>
  );
}
