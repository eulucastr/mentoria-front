import { useSessionReports } from '@/lib/session-reports';
import { useSessions } from '@/lib/sessions';
import type { SessionMode } from '@/types/timer-session';
import { questionsAnswered } from '@/lib/study-stats';
import { formatDuration } from '@/utils/formatDuration';
import { useStudyData } from '@/lib/study-store';
import { Badge } from '@/components/atoms/badge';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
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

export function SessionsPage() {
  const sessions = [...useSessions()].sort((a, b) => b.started_at.localeCompare(a.started_at));
  const reports = [...useSessionReports()].sort((a, b) => b.ended_at.localeCompare(a.ended_at));
  const studyData = useStudyData();

  /** Name for a stored id: '—' when none was selected, 'Excluída' when it no longer exists. */
  const nameOf = (items: { id: string; name: string }[], id?: string | null, deleted = 'Excluída') =>
    id ? (items.find((item) => item.id === id)?.name ?? deleted) : '—';

  const topicsCompleted = reports.reduce((total, report) => total + report.completed_topic_ids.length, 0);

  return (
    <div className="flex flex-col gap-4 p-4 lg:p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardDescription>Questões respondidas</CardDescription>
            <CardTitle className="text-3xl font-semibold tabular-nums">{questionsAnswered(reports)}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Tópicos concluídos</CardDescription>
            <CardTitle className="text-3xl font-semibold tabular-nums">{topicsCompleted}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <h2 className="text-xl font-medium">Sessões encerradas</h2>

      {reports.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhuma sessão encerrada ainda. Use o botão de parar do timer para registrar o que você fez.
        </p>
      ) : (
        <div className="overflow-hidden rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Encerrada em</TableHead>
                <TableHead>Concurso</TableHead>
                <TableHead>Disciplina</TableHead>
                <TableHead>Tópicos concluídos</TableHead>
                <TableHead>Questões respondidas</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reports.map((report) => (
                <TableRow key={report.id}>
                  <TableCell>{formatDate(report.ended_at)}</TableCell>
                  <TableCell>{nameOf(studyData.exams, report.exam_id, 'Excluído')}</TableCell>
                  <TableCell>{nameOf(studyData.disciplines, report.discipline_id)}</TableCell>
                  <TableCell
                    className="tabular-nums"
                    title={report.completed_topic_ids.map((id) => nameOf(studyData.topics, id, 'Excluído')).join(', ')}
                  >
                    {report.completed_topic_ids.length}
                  </TableCell>
                  <TableCell className="tabular-nums">{report.questions_answered}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <h2 className="text-xl font-medium">Histórico do timer</h2>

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
                  <TableCell>{nameOf(studyData.disciplines, session.discipline_id)}</TableCell>
                  <TableCell>{nameOf(studyData.topics, session.topic_id)}</TableCell>
                  <TableCell className="font-mono">{formatDuration(session.duration_seconds)}</TableCell>
                  <TableCell>{formatDate(session.started_at)}</TableCell>
                  <TableCell>{formatDate(session.ended_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
