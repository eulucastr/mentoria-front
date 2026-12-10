/**
 * What the user registered when ending a study session with the stop button.
 * Kept apart from TimerSession: those split on every pause and turn, so one
 * study session can span many of them.
 */
export interface SessionReport {
  id: string;
  /** ISO date string */
  ended_at: string;
  /** Discipline selected in the timer when the session ended. */
  discipline_id: string | null;
  /** Exam that was set as current when the session ended. */
  exam_id: string | null;
  completed_topic_ids: string[];
  questions_answered: number;
}
