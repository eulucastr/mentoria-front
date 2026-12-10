import type { ReactNode } from 'react';
import {
  BookCheck,
  CalendarCheck,
  CalendarHeart,
  CalendarRange,
  Clock,
  Flame,
  Library,
  ListChecks,
  Mountain,
  Moon,
  Square,
  Sunrise,
  Trophy,
} from 'lucide-react';
import type { Achievement, AchievementCategory } from '@/types/achievement';

const CATEGORY_ICONS: Record<AchievementCategory, (className: string) => ReactNode> = {
  hours: (c) => <Clock className={c} />,
  questions: (c) => <ListChecks className={c} />,
  streak: (c) => <Flame className={c} />,
  days: (c) => <CalendarCheck className={c} />,
  topics: (c) => <BookCheck className={c} />,
  sessions: (c) => <Square className={c} />,
  special: (c) => <Trophy className={c} />,
};
const SPECIAL_ICONS: Record<string, (className: string) => ReactNode> = {
  'special-first-exam': (c) => <Library className={c} />,
  'special-first-plan': (c) => <CalendarRange className={c} />,
  'special-early-bird': (c) => <Sunrise className={c} />,
  'special-night-owl': (c) => <Moon className={c} />,
  'special-marathon': (c) => <Mountain className={c} />,
  'special-weekend': (c) => <CalendarHeart className={c} />,
};
/** The achievement's icon: its own for specials, its category's for the rest. */
export function AchievementIcon({ achievement, className }: { achievement: Achievement; className: string }) {
  const special = SPECIAL_ICONS[achievement.id];
  if (special) return special(className);
  return CATEGORY_ICONS[achievement.category](className);
}
