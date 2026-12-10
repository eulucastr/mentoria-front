/**
 * Builds a study cycle: the week's study time cut into sessions, shared among the
 * disciplines in proportion to their importance, and ordered so they alternate.
 */

export interface CycleDiscipline {
  id: string;
  importance: number;
}

export interface CycleAllocation extends CycleDiscipline {
  sessions: number;
  minutes: number;
  /** 0–1 of the week's sessions. */
  share: number;
}

export interface Cycle {
  sessionCount: number;
  /** Weekly minutes that don't fill a whole session. */
  leftoverMinutes: number;
  /** One entry per discipline, in the order given; disciplines left out have 0 sessions. */
  allocation: CycleAllocation[];
  /** Discipline id of each session, in the order to study them. */
  order: string[];
}

/**
 * Sessions per discipline, proportional to importance (largest remainder), with at least one each
 * when there are enough sessions. With fewer sessions than disciplines, the most important get one.
 */
function allocate(disciplines: CycleDiscipline[], sessionCount: number): number[] {
  const counts = disciplines.map(() => 0);
  if (!disciplines.length || sessionCount <= 0) return counts;

  if (sessionCount < disciplines.length) {
    disciplines
      .map((d, index) => ({ index, importance: d.importance }))
      .sort((a, b) => b.importance - a.importance || a.index - b.index)
      .slice(0, sessionCount)
      .forEach(({ index }) => (counts[index] = 1));
    return counts;
  }

  const totalImportance = disciplines.reduce((sum, d) => sum + d.importance, 0);
  const quotas = disciplines.map((d) => (sessionCount * d.importance) / totalImportance);
  quotas.forEach((quota, i) => (counts[i] = Math.max(1, Math.floor(quota))));

  let total = counts.reduce((a, b) => a + b, 0);
  // Hand out what is missing to the largest remainders.
  while (total < sessionCount) {
    let best = 0;
    quotas.forEach((quota, i) => {
      if (quota - counts[i] > quotas[best] - counts[best]) best = i;
    });
    counts[best]++;
    total++;
  }
  // The minimum of one session can overshoot; take back from whoever got the most over its quota.
  while (total > sessionCount) {
    let worst = -1;
    quotas.forEach((quota, i) => {
      if (counts[i] > 1 && (worst === -1 || counts[i] - quota > counts[worst] - quotas[worst])) worst = i;
    });
    counts[worst]--;
    total--;
  }
  return counts;
}

/**
 * Smooth weighted round-robin: each discipline shows up as evenly spread as its share allows.
 *
 * When the counts allow it, the same discipline never comes twice in a row: a discipline holding
 * more than half of the remaining sessions goes next, so the end of the cycle isn't left with only
 * that one. When one discipline has more sessions than all the others plus one, repeats can't be
 * avoided, and the plain round-robin spreads them out instead.
 */
function interleave(ids: string[], counts: number[]): string[] {
  const total = counts.reduce((a, b) => a + b, 0);
  const remaining = [...counts];
  const current = counts.map(() => 0);
  const order: string[] = [];
  const strict = Math.max(...counts) * 2 <= total + 1;
  let last = -1;
  for (let left = total; left > 0; left--) {
    counts.forEach((count, i) => {
      if (remaining[i]) current[i] += count;
    });
    const available = ids.map((_, i) => i).filter((i) => remaining[i] > 0);
    const others = available.filter((i) => i !== last);
    const candidates = strict && others.length ? others : available;
    const forced = strict ? candidates.find((i) => remaining[i] * 2 > left) : undefined;
    const pick = forced ?? candidates.reduce((best, i) => (current[i] > current[best] ? i : best));
    current[pick] -= total;
    remaining[pick]--;
    last = pick;
    order.push(ids[pick]);
  }
  return order;
}

export function buildCycle(weeklyMinutes: number, sessionMinutes: number, disciplines: CycleDiscipline[]): Cycle {
  const valid = weeklyMinutes > 0 && sessionMinutes > 0;
  const sessionCount = valid ? Math.floor(weeklyMinutes / sessionMinutes) : 0;
  const counts = allocate(disciplines, sessionCount);
  return {
    sessionCount,
    leftoverMinutes: valid ? weeklyMinutes - sessionCount * sessionMinutes : 0,
    allocation: disciplines.map((d, i) => ({
      ...d,
      sessions: counts[i],
      minutes: counts[i] * sessionMinutes,
      share: sessionCount ? counts[i] / sessionCount : 0,
    })),
    order: interleave(
      disciplines.map((d) => d.id),
      counts,
    ),
  };
}
