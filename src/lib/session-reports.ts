import { useSyncExternalStore } from 'react';
import { enqueueWrite } from '@/lib/remote';
import { supabase } from '@/lib/supabase';
import type { SessionReport } from '@/types/session-report';

/** Session reports of the signed-in user, kept in memory and saved to Supabase (session_reports). */

let reports: SessionReport[] = [];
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

/** Replaces everything at once, e.g. with what was loaded from Supabase. Saves nothing. */
export function replaceSessionReports(next: SessionReport[]) {
  reports = next;
  listeners.forEach((listener) => listener());
}

export function saveSessionReport(report: SessionReport): void {
  reports = [...reports, report];
  listeners.forEach((listener) => listener());
  enqueueWrite(() => supabase.from('session_reports').insert(report));
}
