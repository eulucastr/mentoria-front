import { useState } from 'react';
import { ArrowDown, ArrowUp, Check, Pencil, Trash2, X } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { Input } from '@/components/atoms/input';
import { AddNameForm } from '@/components/molecules/add-name-form';
import {
  createCatalogDiscipline,
  createCatalogTopic,
  deleteCatalogDiscipline,
  deleteCatalogTopic,
  getCatalogTopics,
  moveCatalogTopic,
  updateCatalogDiscipline,
  updateCatalogTopic,
  useCatalog,
} from '@/lib/catalog';
import { cn } from '@/lib/utils';

/** Admin: the catalog's disciplines and the ordered topics of each. */
export function AdminDisciplinesPage() {
  const { data, status } = useCatalog();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = data.disciplines.find((d) => d.id === selectedId) ?? data.disciplines[0] ?? null;
  const topics = selected ? getCatalogTopics(data, selected.id) : [];

  const removeDiscipline = (id: string, name: string) => {
    const exams = data.examDisciplines.filter((l) => l.discipline_id === id).length;
    const message =
      `Excluir a disciplina "${name}" e seus tópicos do catálogo?` +
      (exams ? ` Ela sai de ${exams} ${exams === 1 ? 'concurso' : 'concursos'} do catálogo.` : '') +
      ' Quem já usou continua com a sua cópia.';
    if (window.confirm(message)) void deleteCatalogDiscipline(id);
  };

  if (status !== 'ready') {
    return (
      <p className={cn('text-sm', status === 'error' ? 'text-destructive' : 'text-muted-foreground')}>
        {status === 'error' ? 'Não foi possível carregar o catálogo.' : 'Carregando...'}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-medium">Disciplinas do catálogo</h1>
        <p className="text-sm text-muted-foreground">
          Os tópicos seguem a ordem desta lista quando um usuário copia a disciplina ou um concurso que a inclui.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Disciplinas</CardTitle>
            <CardDescription>{data.disciplines.length} no catálogo</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <AddNameForm
              placeholder="Nova disciplina"
              onAdd={(name) => void createCatalogDiscipline(name).then((d) => setSelectedId(d.id))}
            />
            <ul className="flex flex-col gap-1">
              {data.disciplines.map((d) => {
                const count = getCatalogTopics(data, d.id).length;
                return (
                  <li key={d.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(d.id)}
                      className={cn(
                        'flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-muted',
                        selected?.id === d.id && 'bg-muted font-medium',
                      )}
                    >
                      <span className="truncate">{d.name}</span>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{count}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>

        {selected ? (
          <Card>
            <CardHeader>
              <EditableName
                key={selected.id}
                value={selected.name}
                className="text-base font-medium"
                onSave={(name) => void updateCatalogDiscipline(selected.id, name)}
                onDelete={() => removeDiscipline(selected.id, selected.name)}
                deleteLabel="Excluir disciplina"
              />
              <CardDescription>
                {topics.length} {topics.length === 1 ? 'tópico' : 'tópicos'}, na ordem em que serão estudados
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <AddNameForm placeholder="Novo tópico" onAdd={(name) => void createCatalogTopic(selected.id, name)} />
              {topics.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum tópico ainda.</p>
              ) : (
                <ol className="flex flex-col divide-y rounded-lg border">
                  {topics.map((topic, index) => (
                    <li key={topic.id} className="flex items-center gap-2 px-3 py-1.5">
                      <span className="w-6 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                        {index + 1}.
                      </span>
                      <div className="min-w-0 flex-1">
                        <EditableName
                          value={topic.name}
                          className="text-sm"
                          onSave={(name) => void updateCatalogTopic(topic.id, name)}
                          onDelete={() => void deleteCatalogTopic(topic.id)}
                          deleteLabel="Excluir tópico"
                        />
                      </div>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Mover para cima"
                        disabled={index === 0}
                        onClick={() => void moveCatalogTopic(topic.id, -1)}
                      >
                        <ArrowUp />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Mover para baixo"
                        disabled={index === topics.length - 1}
                        onClick={() => void moveCatalogTopic(topic.id, 1)}
                      >
                        <ArrowDown />
                      </Button>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Crie a primeira disciplina do catálogo ao lado.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

/** A name with rename and delete buttons; renaming happens in place. */
function EditableName({
  value,
  className,
  onSave,
  onDelete,
  deleteLabel,
}: {
  value: string;
  className?: string;
  onSave: (name: string) => void;
  onDelete: () => void;
  deleteLabel: string;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(value);

  const save = () => {
    const trimmed = name.trim();
    if (trimmed && trimmed !== value) onSave(trimmed);
    setEditing(false);
  };

  if (editing) {
    return (
      <div className="flex items-center gap-1">
        <Input
          value={name}
          autoFocus
          className="h-8"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') save();
            if (e.key === 'Escape') setEditing(false);
          }}
        />
        <Button variant="ghost" size="icon-sm" title="Salvar" onClick={save} disabled={!name.trim()}>
          <Check />
        </Button>
        <Button variant="ghost" size="icon-sm" title="Cancelar" onClick={() => setEditing(false)}>
          <X />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <span className={cn('min-w-0 flex-1 truncate', className)}>{value}</span>
      <Button
        variant="ghost"
        size="icon-sm"
        title="Renomear"
        onClick={() => {
          setName(value);
          setEditing(true);
        }}
      >
        <Pencil />
      </Button>
      <Button variant="ghost" size="icon-sm" title={deleteLabel} onClick={onDelete}>
        <Trash2 />
      </Button>
    </div>
  );
}
