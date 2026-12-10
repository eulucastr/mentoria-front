export type AchievementCategory = 'hours' | 'questions' | 'streak' | 'days' | 'topics' | 'sessions' | 'special';

/** An achievement's progress, worked out from the user's study history. Nothing is stored. */
export interface Achievement {
  id: string;
  category: AchievementCategory;
  name: string;
  /** What it takes, e.g. "Estude 10 horas no total". */
  description: string;
  /** Progress so far, in the achievement's unit (hours, questions, days…). */
  current: number;
  target: number;
  unlocked: boolean;
  /** ISO date it was reached; null when unknown (e.g. topics marked studied by hand) or not reached. */
  unlocked_at: string | null;
}
