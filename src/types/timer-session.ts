export type SessionMode = 'focus' | 'shortBreak' | 'longBreak';

export interface TimerSession {
  id: string;
  mode: SessionMode;
  /** ISO date string */
  started_at: string;
  /** ISO date string */
  ended_at: string;
  duration_seconds: number;
  /** Discipline being studied, if one was selected. Missing in sessions saved before this field existed. */
  discipline_id?: string | null;
  /** Topic being studied, if one was selected. */
  topic_id?: string | null;
  /** Exam that was set as current while this session ran. */
  exam_id?: string | null;
}
