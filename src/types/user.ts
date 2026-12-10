export type { User } from '@supabase/supabase-js';
import type { TimerType } from '@/types/timer-settings';

/** What the interface shows about the signed-in user. */
export interface UserProfile {
  name: string;
  email: string;
  avatar: string;
}

/** A row of the public.users table: the profile plus the user's preferences. */
export interface UserRow {
  id: number;
  created_at: string;
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  timer_type: TimerType;
  focus_minutes: number;
  break_minutes: number;
  cycles: number;
  current_exam_id: string | null;
  active_plan_id: string | null;
  /** Name shown to other users in the ranking; when empty, the ranking uses first name + last initial. */
  display_name: string | null;
  /** Hides the user's photo from other users in the ranking. Off by default. */
  hide_ranking_avatar: boolean;
}
