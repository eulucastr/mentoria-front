import { useSyncExternalStore } from 'react';
import { enqueueWrite } from '@/lib/remote';
import { dayKey } from '@/lib/study-stats';
import { supabase } from '@/lib/supabase';
import type { Review } from '@/types/review';

/** Reviews of the signed-in user, kept in memory and saved to Supabase (reviews). */

let reviews: Review[] = [];
const listeners = new Set<() => void>();

function commit(next: Review[]) {
  reviews = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useReviews(): Review[] {
  return useSyncExternalStore(subscribe, () => reviews);
}

/** Replaces everything at once, e.g. with what was loaded from Supabase. Saves nothing. */
export const replaceReviews = commit;

/** Schedules a review of each topic on the day given (YYYY-MM-DD). */
export function scheduleReviews(items: { topicId: string; dueDate: string }[]) {
  if (items.length === 0) return;
  const created = new Date().toISOString();
  const added: Review[] = items.map((item) => ({
    id: crypto.randomUUID(),
    topic_id: item.topicId,
    due_date: item.dueDate,
    completed_at: null,
    created_at: created,
  }));
  commit([...reviews, ...added]);
  enqueueWrite(() => supabase.from('reviews').insert(added));
}

export function completeReview(id: string, completed = true) {
  const completed_at = completed ? new Date().toISOString() : null;
  commit(reviews.map((r) => (r.id === id ? { ...r, completed_at } : r)));
  enqueueWrite(() => supabase.from('reviews').update({ completed_at }).eq('id', id));
}

export function rescheduleReview(id: string, dueDate: string) {
  commit(reviews.map((r) => (r.id === id ? { ...r, due_date: dueDate } : r)));
  enqueueWrite(() => supabase.from('reviews').update({ due_date: dueDate }).eq('id', id));
}

export function deleteReview(id: string) {
  commit(reviews.filter((r) => r.id !== id));
  enqueueWrite(() => supabase.from('reviews').delete().eq('id', id));
}

// ---------- Dates and grouping (pure, tested) ----------

/** The day `days` after today, as YYYY-MM-DD. */
export const daysFromNow = (days: number, now = new Date()) =>
  dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days));

/** Whole days from today to the YYYY-MM-DD date: negative when past, 0 today. */
export function daysUntil(dueDate: string, now = new Date()): number {
  const [y, m, d] = dueDate.split('-').map(Number);
  const due = Date.UTC(y, m - 1, d);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((due - today) / 86_400_000);
}

export interface ReviewGroups {
  overdue: Review[];
  today: Review[];
  upcoming: Review[];
  /** Most recently completed first. */
  done: Review[];
}

/** Pending reviews by when they are due (each list soonest first), and the completed ones. */
export function groupReviews(list: Review[], now = new Date()): ReviewGroups {
  const today = dayKey(now);
  const byDue = (a: Review, b: Review) =>
    a.due_date.localeCompare(b.due_date) || a.created_at.localeCompare(b.created_at);
  const pending = list.filter((r) => !r.completed_at).sort(byDue);
  return {
    overdue: pending.filter((r) => r.due_date < today),
    today: pending.filter((r) => r.due_date === today),
    upcoming: pending.filter((r) => r.due_date > today),
    done: list.filter((r) => r.completed_at).sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? '')),
  };
}

/** How many pending reviews are due today or earlier. */
export const dueCount = (list: Review[], now = new Date()) => {
  const today = dayKey(now);
  return list.filter((r) => !r.completed_at && r.due_date <= today).length;
};
