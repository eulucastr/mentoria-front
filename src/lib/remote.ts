import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import type { UserRow } from '@/types/user';

/**
 * Sends the stores' changes to Supabase.
 *
 * The stores update the screen first and save in the background. Writes run one
 * after another, in the order they were made, so a row is always saved before the
 * rows that point to it. If any write fails, the user is told once the queue is empty
 * and the data is reloaded from Supabase, so the screen never keeps unsaved changes.
 */

type Write = () => PromiseLike<{ error: unknown }>;

let userId: string | null = null;
let queue: Promise<void> = Promise.resolve();
let pending = 0;
let failed = false;
let onFailure: (() => void) | null = null;

/** The signed-in user whose data the stores hold, or null when signed out. */
export const getRemoteUserId = () => userId;

export function setRemoteUser(id: string | null, reload: (() => void) | null) {
  userId = id;
  onFailure = reload;
}

export function enqueueWrite(write: Write, onSaved?: () => void) {
  if (!userId) return;
  pending++;
  queue = queue.then(async () => {
    try {
      const { error } = await write();
      if (error) throw error;
      onSaved?.();
    } catch (error) {
      console.error('Supabase write failed', error);
      failed = true;
    } finally {
      pending--;
      if (pending === 0 && failed) {
        failed = false;
        toast.error('Não foi possível salvar suas alterações. Os dados foram recarregados.');
        onFailure?.();
      }
    }
  });
}

/** Resolves once every write queued so far has finished (failed ones included). */
export const whenSaved = () => queue;

/** Saves preferences kept on the user's row of public.users. */
export function saveUserFields(fields: Partial<Pick<UserRow, 'timer_type' | 'focus_minutes' | 'break_minutes' | 'cycles' | 'current_exam_id' | 'active_plan_id' | 'display_name' | 'hide_ranking_avatar' | 'full_name' | 'avatar_url'>>) {
  const id = userId;
  enqueueWrite(() => supabase.from('users').upsert({ user_id: id, ...fields }, { onConflict: 'user_id' }));
}
