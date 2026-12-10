import { useEffect, useRef, type RefObject } from 'react';
import { saveSession } from '@/lib/sessions';
import type { SessionMode } from '@/types/timer-session';

/** What is being timed. A change to any of these while running starts a new session. */
export interface SessionSubject {
  mode: SessionMode;
  disciplineId: string | null;
  topicId: string | null;
  examId: string | null;
}

interface ActiveSession extends SessionSubject {
  id: string;
  startedAt: Date;
}

const sameSubject = (a: SessionSubject, b: SessionSubject) =>
  a.mode === b.mode && a.disciplineId === b.disciplineId && a.topicId === b.topicId && a.examId === b.examId;

type ActiveRef = RefObject<ActiveSession | null>;

function persist(activeRef: ActiveRef, final = false) {
  const active = activeRef.current;
  if (!active) return;

  const endedAt = new Date();
  const durationSeconds = Math.round((endedAt.getTime() - active.startedAt.getTime()) / 1000);
  if (durationSeconds < 1) return;

  saveSession({
    id: active.id,
    mode: active.mode,
    discipline_id: active.disciplineId,
    topic_id: active.topicId,
    exam_id: active.examId,
    started_at: active.startedAt.toISOString(),
    ended_at: endedAt.toISOString(),
    duration_seconds: durationSeconds,
  }, final);
}

function finish(activeRef: ActiveRef) {
  persist(activeRef, true);
  activeRef.current = null;
}

/**
 * Records every continuous run of the timer as one session.
 * A session starts when the timer starts running and ends when it stops
 * (pause, turn end, reset or leaving the page). Changing the mode, discipline,
 * topic or current exam while running closes the session and starts a new one, so each session's
 * time belongs to a single subject. While running, the session
 * is saved again on every tick (sent to Supabase every 30 seconds, and kept in
 * localStorage in between), so closing the tab loses at most ~1 second.
 */
export function useSessionRecorder(
  isRunning: boolean,
  { mode, disciplineId, topicId, examId }: SessionSubject,
  totalSeconds: number,
) {
  const activeRef = useRef<ActiveSession | null>(null);

  // Start / stop sessions, splitting them when the subject changes while running.
  useEffect(() => {
    const subject = { mode, disciplineId, topicId, examId };
    const active = activeRef.current;

    if (active && (!isRunning || !sameSubject(active, subject))) finish(activeRef);

    if (isRunning && !activeRef.current) {
      activeRef.current = { id: crypto.randomUUID(), startedAt: new Date(), ...subject };
    }
  }, [isRunning, mode, disciplineId, topicId, examId]);

  // Checkpoint on every tick.
  useEffect(() => {
    if (isRunning) persist(activeRef);
  }, [totalSeconds, isRunning]);

  // Close the session if the page unmounts while running.
  useEffect(() => () => finish(activeRef), []);
}
