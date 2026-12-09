import { useSyncExternalStore } from 'react';

export type SessionMode = 'focus' | 'shortBreak' | 'longBreak';

export interface TimerSession {
  id: string;
  mode: SessionMode;
  /** ISO date string */
  startedAt: string;
  /** ISO date string */
  endedAt: string;
  durationSeconds: number;
  /** Discipline being studied, if one was selected. Missing in sessions saved before this field existed. */
  disciplineId?: string | null;
  /** Topic being studied, if one was selected. */
  topicId?: string | null;
  /** Exam that was set as current while this session ran. */
  examId?: string | null;
}

const STORAGE_KEY = 'mentoria:timer-sessions';

function load(): TimerSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

let sessions: TimerSession[] = load();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSessions(): TimerSession[] {
  return sessions;
}

/** Re-renders the component whenever a session is saved (every second while the timer runs). */
export function useSessions(): TimerSession[] {
  return useSyncExternalStore(subscribe, getSessions);
}

/** Inserts the session, or replaces the stored one with the same id. */
export function saveSession(session: TimerSession): void {
  const index = sessions.findIndex((s) => s.id === session.id);
  sessions = index === -1 ? [...sessions, session] : sessions.map((s, i) => (i === index ? session : s));

  localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
  listeners.forEach((listener) => listener());
}
