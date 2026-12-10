import { useEffect } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/auth-context';
import { useAchievements } from '@/hooks/use-achievements';
import { startNotifications } from '@/lib/notifications';

/** At most this many toasts at once; the rest are summed up in one more. */
const MAX_TOASTS = 3;
const storageKey = (userId: string) => `mentoria:seen-achievements:${userId}`;

function readSeen(userId: string): Set<string> | null {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    return raw ? new Set(JSON.parse(raw) as string[]) : null;
  } catch {
    return null;
  }
}

/**
 * Shows a toast when an achievement is unlocked; it also stays in Notificações until read. What was already shown is remembered in this browser;
 * the first time, the current achievements are recorded silently so old ones don't all pop up at once.
 */
export function AchievementNotifier() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const unlockedKey = useAchievements()
    .filter((a) => a.unlocked)
    .map((a) => `${a.id}\t${a.name}`)
    .join('\n');

  useEffect(() => {
    if (!userId) return;
    const unlocked = unlockedKey ? unlockedKey.split('\n').map((line) => line.split('\t')) : [];
    startNotifications(
      userId,
      unlocked.map(([id]) => id),
    );
    const seen = readSeen(userId);
    const fresh = seen ? unlocked.filter(([id]) => !seen.has(id)) : [];
    localStorage.setItem(storageKey(userId), JSON.stringify(unlocked.map(([id]) => id)));

    fresh.slice(0, MAX_TOASTS).forEach(([, name]) =>
      toast.success(`Conquista desbloqueada: ${name}`, {
        description: 'Veja em Notificações ou em Conquistas.',
      }),
    );
    if (fresh.length > MAX_TOASTS) {
      toast.success(`E mais ${fresh.length - MAX_TOASTS} conquistas desbloqueadas.`);
    }
  }, [userId, unlockedKey]);

  return null;
}
