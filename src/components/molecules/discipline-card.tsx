import { Card, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { getDisciplineTopics, useStudyData } from '@/lib/study-store';
import type { Discipline } from '@/types/discipline';

/** Compact discipline card: name and topic count. Clicking it opens the discipline panel. */
export function DisciplineCard({ discipline, onOpen }: { discipline: Discipline; onOpen: () => void }) {
  const data = useStudyData();
  const topicCount = getDisciplineTopics(data, discipline.id).length;

  return (
    <button type="button" onClick={onOpen} className="rounded-xl text-left transition-colors hover:bg-muted/40">
      <Card className="h-full bg-transparent">
        <CardHeader>
          <CardTitle>{discipline.name}</CardTitle>
          <CardDescription>
            {topicCount} {topicCount === 1 ? 'tópico' : 'tópicos'}
          </CardDescription>
        </CardHeader>
      </Card>
    </button>
  );
}
