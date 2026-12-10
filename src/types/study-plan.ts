/** How much a discipline matters in a study plan, from 1 (least) to 5 (most). */
export type Importance = 1 | 2 | 3 | 4 | 5;

/**
 * "cycle": sessions studied in a fixed order, whatever the day.
 * "weekly": sessions placed on days and times of the week.
 */
export type PlanKind = 'cycle' | 'weekly';

/** Day of the week, Monday first: 0 = Monday … 6 = Sunday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** A study plan built for one exam. */
export interface StudyPlan {
  id: string;
  kind: PlanKind;
  exam_id: string;
  name: string;
  /** Cycle: the time the user has per week. Weekly: the total of the available time. */
  weekly_minutes: number;
  /** Cycle: each session's length. Weekly: the approximate length the sessions are cut to. */
  session_minutes: number;
  /** Cycle plans: index, in the cycle's order, of the next session to study. */
  current_position: number;
  /** Cycle plans: how many times the user went through the whole cycle. */
  completed_cycles: number;
  created_at: string;
}

/** The importance the user gave a discipline in a plan. */
export interface StudyPlanDiscipline {
  plan_id: string;
  discipline_id: string;
  importance: Importance;
}

/**
 * One study session of the plan, saved when the plan is created, so later changes to the
 * algorithm don't move the user's progress. Positions follow the cycle's order, or the week's
 * time order for weekly plans.
 */
export interface StudyPlanSlot {
  plan_id: string;
  position: number;
  discipline_id: string;
  minutes: number;
  /** Weekly plans only. */
  weekday: Weekday | null;
  /** Weekly plans only: minutes after midnight. */
  start_minute: number | null;
}

/** A block of time the user marked as available, in a weekly plan. Minutes after midnight. */
export interface StudyPlanAvailability {
  plan_id: string;
  weekday: Weekday;
  start_minute: number;
  end_minute: number;
}

export interface StudyPlansData {
  plans: StudyPlan[];
  planDisciplines: StudyPlanDiscipline[];
  slots: StudyPlanSlot[];
  availability: StudyPlanAvailability[];
  /** The plan the user is following; kept on the user's row of public.users. */
  active_plan_id: string | null;
}
