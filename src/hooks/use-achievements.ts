import { computeAchievements } from '@/lib/achievements';
import { useSessionReports } from '@/lib/session-reports';
import { useSessions } from '@/lib/sessions';
import { useStudyPlans } from '@/lib/study-plans';
import { useStudyData } from '@/lib/study-store';
import type { Achievement } from '@/types/achievement';

/** All achievements with the signed-in user's progress, updated as they study. */
export function useAchievements(): Achievement[] {
  const sessions = useSessions();
  const reports = useSessionReports();
  const study = useStudyData();
  const plans = useStudyPlans();
  return computeAchievements({ sessions, reports, study, plans });
}
