export type RankingMetric = 'questions' | 'hours';

/** A row returned by the get_ranking database function. */
export interface RankingEntry {
  /** Ties share a position. */
  rank_position: number;
  display_name: string;
  avatar_url: string | null;
  /** Questions, or seconds of focus time for the hours ranking. */
  total: number;
  is_me: boolean;
}
