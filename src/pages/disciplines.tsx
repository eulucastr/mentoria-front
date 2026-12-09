import { useState } from 'react';
import { DisciplineCard } from '@/components/molecules/discipline-card';
import { DisciplineSheet } from '@/components/molecules/discipline-sheet';
import { AddNameForm } from '@/components/molecules/add-name-form';
import { createDiscipline, sortByName, useStudyData } from '@/lib/study-store';

export function DisciplinesPage() {
  const data = useStudyData();
  const disciplines = sortByName(data.disciplines);
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-4 p-4 lg:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-xl font-medium">Disciplinas</h2>
        <div className="w-full sm:w-72">
          <AddNameForm placeholder="Nova disciplina" onAdd={createDiscipline} />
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
    </div>
  );
}
