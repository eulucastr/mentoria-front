import { useSyncExternalStore } from 'react';

/**
 * What the user registered when ending a study session with the stop button.
 * Kept apart from TimerSession: those split on every pause and turn, so one
 * study session can span many of them.
 */
export interface SessionReport {
  id: string;
  /** ISO date string */
  endedAt: string;
  /** Discipline selected in the timer when the session ended. */
  disciplineId: string | null;
  /** Exam that was set as current when the session ended. */
  examId: string | null;
  completedTopicIds: string[];
  questionsAnswered: number;
}

const STORAGE_KEY = 'mentoria:session-reports';

function load(): SessionReport[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

let reports: SessionReport[] = load();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSessionReports(): SessionReport[] {
  return reports;
}

export function useSessionReports(): SessionReport[] {
  return useSyncExternalStore(subscribe, getSessionReports);
}

export function saveSessionReport(report: SessionReport): void {
  reports = [...reports, report];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
  listeners.forEach((listener) => listener());
}
