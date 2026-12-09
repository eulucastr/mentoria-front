import { BookOpen, ListChecks } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/atoms/select';
import { useTimerContext } from '@/contexts/timer-context';
import { getDisciplineTopics, sortByName, useStudyData } from '@/lib/study-store';

const NONE = { label: 'Nenhuma', value: null };

/**
 * Optional discipline and topic selection for the timer.
 * Can be changed while the timer runs; the recorder starts a new session on change.
 */
export function StudySubjectPicker() {
  const data = useStudyData();
  const { disciplineId, topicId, selectDiscipline, selectTopic } = useTimerContext();

  const disciplines = sortByName(data.disciplines);
  const topics = disciplineId ? getDisciplineTopics(data, disciplineId) : [];

  const disciplineItems = [NONE, ...disciplines.map((d) => ({ label: d.name, value: d.id }))];
  const topicItems = [{ ...NONE, label: 'Nenhum' }, ...topics.map((t) => ({ label: t.name, value: t.id }))];

  return (
    <div className="flex flex-col items-center gap-2">
      <Select items={disciplineItems} value={disciplineId} onValueChange={(value) => selectDiscipline(value)}>
        <SelectTrigger
          className="w-64 bg-background/30 **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate"
          aria-label="Disciplina"
        >
          <BookOpen className="size-4 text-muted-foreground" />
          <SelectValue placeholder="Disciplina (opcional)" />
        </SelectTrigger>
        <SelectContent>
          {disciplineItems.map((item) => (
            <SelectItem key={item.value ?? 'none'} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {disciplineId && (
        <Select
          items={topicItems}
          value={topicId}
          onValueChange={(value) => selectTopic(value)}
          disabled={topics.length === 0}
        >
          <SelectTrigger
            className="w-64 bg-background/30 **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate"
            aria-label="Tópico"
          >
            <ListChecks className="size-4 text-muted-foreground" />
            <SelectValue placeholder={topics.length === 0 ? 'Sem tópicos' : 'Tópico (opcional)'} />
          </SelectTrigger>
          <SelectContent>
            {topicItems.map((item) => (
              <SelectItem key={item.value ?? 'none'} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
