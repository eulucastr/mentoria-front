import { useSessions, type SessionMode } from '@/lib/sessions';
import { formatDuration } from '@/utils/formatDuration';
import { useStudyData } from '@/lib/study-store';
import { Badge } from '@/components/atoms/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/atoms/table';

const MODE_LABEL: Record<SessionMode, string> = {
  focus: 'Foco',
  shortBreak: 'Pausa curta',
  longBreak: 'Pausa longa',
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' });

export function StatisticsPage() {
  const sessions = [...useSessions()].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const studyData = useStudyData();

  /** Name for a stored id: '—' when none was selected, 'Excluída' when it no longer exists. */
  const nameOf = (items: { id: string; name: string }[], id?: string | null) =>
    id ? (items.find((item) => item.id === id)?.name ?? 'Excluída') : '—';

  return (
    <div className="flex flex-col gap-4 p-4 lg:p-6">
      <h2 className="text-xl font-medium">Sessões registradas</h2>

      {sessions.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhuma sessão registrada ainda. Inicie o timer para começar.
        </p>
      ) : (
        <div className="overflow-hidden rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tipo</TableHead>
                <TableHead>Disciplina</TableHead>
                <TableHead>Tópico</TableHead>
                <TableHead>Tempo decorrido</TableHead>
                <TableHead>Início</TableHead>
                <TableHead>Fim</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions.map((session) => (
                <TableRow key={session.id}>
                  <TableCell>
                    <Badge variant={session.mode === 'focus' ? 'default' : 'secondary'}>
                      {MODE_LABEL[session.mode]}
                    </Badge>
                  </TableCell>
                  <TableCell>{nameOf(studyData.disciplines, session.disciplineId)}</TableCell>
                  <TableCell>{nameOf(studyData.topics, session.topicId)}</TableCell>
                  <TableCell className="font-mono">{formatDuration(session.durationSeconds)}</TableCell>
                  <TableCell>{formatDate(session.startedAt)}</TableCell>
                  <TableCell>{formatDate(session.endedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
