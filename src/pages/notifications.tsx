import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { Card, CardContent } from '@/components/atoms/card';
import { AchievementIcon } from '@/components/molecules/achievement-icon';
import { useAuth } from '@/contexts/auth-context';
import { markNotificationsRead, useNotifications } from '@/lib/notifications';
import { cn } from '@/lib/utils';

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');

export function NotificationsPage() {
  const { user } = useAuth();
  const { notifications } = useNotifications();
  // What was unread when the page opened stays highlighted during this visit, though it's marked read at once.
  const [highlighted] = useState(() => new Set(notifications.filter((n) => !n.read).map((n) => n.achievement.id)));
  const idsKey = notifications.map((n) => n.achievement.id).join(',');

  useEffect(() => {
    if (user && idsKey) markNotificationsRead(user.id, idsKey.split(','));
  }, [user, idsKey]);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 lg:p-6">
      <div>
        <h2 className="text-xl font-medium">Notificações</h2>
        <p className="text-sm text-muted-foreground">
          {highlighted.size
            ? `${highlighted.size} ${highlighted.size === 1 ? 'nova' : 'novas'} desde a sua última visita.`
            : 'Suas conquistas desbloqueadas aparecem aqui.'}
        </p>
      </div>

      {notifications.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
            <Bell className="size-5" />
            Nenhuma notificação ainda. Desbloqueie conquistas estudando com o timer.
          </CardContent>
        </Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {notifications.map(({ achievement: a }) => {
            const isNew = highlighted.has(a.id);
            return (
              <li key={a.id}>
                <Link
                  to="/conquistas"
                  className={cn(
                    'flex items-start gap-3 rounded-xl px-4 py-3 ring-1 ring-foreground/10 transition-colors hover:bg-muted/50',
                    isNew ? 'bg-amber-400/5 ring-amber-400/40' : 'bg-card',
                  )}
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-400/15 text-amber-400">
                    <AchievementIcon achievement={a} className="size-4" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm">
                    <span className="font-medium">Conquista desbloqueada: {a.name}</span>
                    <span className="text-muted-foreground">{a.description}</span>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1 text-xs text-muted-foreground">
                    {a.unlocked_at && <span>{formatDate(a.unlocked_at)}</span>}
                    {isNew && <span className="rounded-full bg-amber-400 px-1.5 font-medium text-black">Nova</span>}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
