import { useSyncExternalStore } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useAchievements } from '@/hooks/use-achievements';
import type { Achievement } from '@/types/achievement';

/**
 * Notifications are the unlocked achievements, newest first. Which ones were read is kept per user
 * in this browser; the first time, everything already unlocked counts as read.
 */

const storageKey = (userId: string) => `mentoria:read-notifications:${userId}`;
const cache = new Map<string, Set<string> | null>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function load(userId: string): Set<string> | null {
  if (!cache.has(userId)) {
    let read: Set<string> | null;
    try {
      const raw = localStorage.getItem(storageKey(userId));
      read = raw ? new Set(JSON.parse(raw) as string[]) : null;
    } catch {
      read = null;
    }
    cache.set(userId, read);
  }
  return cache.get(userId) ?? null;
}

function save(userId: string, read: Set<string>) {
  cache.set(userId, read);
  localStorage.setItem(storageKey(userId), JSON.stringify([...read]));
  listeners.forEach((listener) => listener());
}

/** Marks these achievements' notifications as read. */
export function markNotificationsRead(userId: string, achievementIds: string[]) {
  const read = load(userId) ?? new Set<string>();
  if (achievementIds.every((id) => read.has(id))) return;
  save(userId, new Set([...read, ...achievementIds]));
}

/** The first time for this user and browser: everything unlocked so far counts as read. */
export function startNotifications(userId: string, unlockedIds: string[]) {
  if (load(userId) === null) save(userId, new Set(unlockedIds));
}

export interface AppNotification {
  achievement: Achievement;
  read: boolean;
}

/** Notifications for the signed-in user, newest first; ones without a date go last. */
export function useNotifications(): { notifications: AppNotification[]; unread: number } {
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const read = useSyncExternalStore(subscribe, () => (userId ? load(userId) : null));
  const notifications = useAchievements()
    .filter((a) => a.unlocked)
    .sort((a, b) => (b.unlocked_at ?? '').localeCompare(a.unlocked_at ?? ''))
    // Before the first save nothing is unread, so old achievements never show as new.
    .map((achievement) => ({ achievement, read: read === null || read.has(achievement.id) }));
  return { notifications, unread: notifications.filter((n) => !n.read).length };
}
