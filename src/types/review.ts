/** A review of a topic the user scheduled for a given day. */
export interface Review {
  id: string;
  topic_id: string;
  /** The day it is due, YYYY-MM-DD in the user's own calendar. */
  due_date: string;
  /** ISO date string of when it was marked done; null while pending. */
  completed_at: string | null;
  /** ISO date string */
  created_at: string;
}
