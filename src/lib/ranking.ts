import type { Period } from '@/lib/question-stats';
import { whenSaved } from '@/lib/remote';
import { supabase } from '@/lib/supabase';
import type { RankingEntry, RankingMetric } from '@/types/ranking';

export const RANKING_SIZE = 50;

/**
 * The top of the ranking for a period, plus the user's own row when they are further down.
 * The get_ranking database function returns only totals, never other users' data.
 */
export async function fetchRanking(metric: RankingMetric, period: Period): Promise<RankingEntry[]> {
  // Wait for pending saves, so joining or renaming shows up in the result.
  await whenSaved();
  const { data, error } = await supabase.rpc('get_ranking', {
    p_metric: metric,
    p_start: period.start.toISOString(),
    p_end: period.end.toISOString(),
    p_limit: RANKING_SIZE,
  });
  if (error) throw error;
  return (data as RankingEntry[]).map((row) => ({
    ...row,
    rank_position: Number(row.rank_position),
    total: Number(row.total),
  }));
}

/**
 * The ranking of a catalog exam: users whose current exam is linked to it, counting only study for that exam.
 * The database answers only users who are in it themselves.
 */
export async function fetchExamRanking(
  catalogExamId: string,
  metric: RankingMetric,
  period: Period,
): Promise<RankingEntry[]> {
  await whenSaved();
  const { data, error } = await supabase.rpc('get_exam_ranking', {
    p_catalog_exam_id: catalogExamId,
    p_metric: metric,
    p_start: period.start.toISOString(),
    p_end: period.end.toISOString(),
    p_limit: RANKING_SIZE,
  });
  if (error) throw error;
  return (data as RankingEntry[]).map((row) => ({
    ...row,
    rank_position: Number(row.rank_position),
    total: Number(row.total),
  }));
}

/** How many users are studying the catalog exam now, the user included. */
export async function countExamStudents(catalogExamId: string): Promise<number> {
  await whenSaved();
  const { data, error } = await supabase.rpc('count_exam_students', { p_catalog_exam_id: catalogExamId });
  if (error) throw error;
  return Number(data);
}
