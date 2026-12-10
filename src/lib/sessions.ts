import { useSyncExternalStore } from 'react';
import { enqueueWrite, getRemoteUserId } from '@/lib/remote';
import { supabase } from '@/lib/supabase';
import type { TimerSession } from '@/types/timer-session';

/**
 * Timer sessions of the signed-in user, kept in memory and saved to Supabase (timer_sessions).
 *
 * The recorder updates the running session every second. Sending each update would mean a
 * request per second, so a running session is sent at most every SEND_EVERY_MS, and right away
 * when it ends. Its latest state is also kept in localStorage, so a tab closed between two
 * sends still gets that session uploaded the next time the app loads.
 */

const PENDING_KEY = 'mentoria:pending-session';
const SEND_EVERY_MS = 30_000;

interface PendingSession {
  userId: string;
  session: TimerSession;
}

let sessions: TimerSession[] = [];
const lastSentAt = new Map<string, number>();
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

/** Replaces everything at once, e.g. with what was loaded from Supabase. Saves nothing. */
export function replaceSessions(next: TimerSession[]) {
  sessions = next;
  lastSentAt.clear();
  listeners.forEach((listener) => listener());
}

function readPending(): PendingSession | null {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    return raw ? (JSON.parse(raw) as PendingSession) : null;
  } catch {
    return null;
  }
}

/** Forgets the localStorage copy once that exact state of the session is in Supabase. */
function clearPending(session: TimerSession) {
  const pending = readPending()?.session;
  if (pending?.id === session.id && pending.ended_at === session.ended_at) localStorage.removeItem(PENDING_KEY);
}

/**
 * Inserts the session, or replaces the stored one with the same id.
 * Pass `final` when the session has ended, so it is sent at once.
 */
export function saveSession(session: TimerSession, final = false): void {
  const index = sessions.findIndex((s) => s.id === session.id);
  sessions = index === -1 ? [...sessions, session] : sessions.map((s, i) => (i === index ? session : s));
  listeners.forEach((listener) => listener());

  const userId = getRemoteUserId();
  if (!userId) return;
  localStorage.setItem(PENDING_KEY, JSON.stringify({ userId, session } satisfies PendingSession));

  const last = lastSentAt.get(session.id);
  if (!final && last !== undefined && Date.now() - last < SEND_EVERY_MS) return;
  if (final) lastSentAt.delete(session.id);
  else lastSentAt.set(session.id, Date.now());

  enqueueWrite(
    () => supabase.from('timer_sessions').upsert(session),
    () => clearPending(session),
  );
}

/**
 * Uploads a session left in localStorage by a tab that closed before sending it.
 * Ids of disciplines, topics or exams deleted in the meantime are dropped, like the database does.
 */
export async function uploadPendingSession(userId: string, exists: (table: 'disciplines' | 'topics' | 'exams', id: string) => boolean) {
  const pending = readPending();
  if (!pending) return false;
  if (pending.userId !== userId) return false;

  const { session } = pending;
  const keep = (table: 'disciplines' | 'topics' | 'exams', id: string | null | undefined) =>
    id && exists(table, id) ? id : null;
  const { error } = await supabase.from('timer_sessions').upsert({
    ...session,
    discipline_id: keep('disciplines', session.discipline_id),
    topic_id: keep('topics', session.topic_id),
    exam_id: keep('exams', session.exam_id),
  });
  if (error) throw error;
  clearPending(session);
  return true;
}
