/**
 * Categorical hues for disciplines, assigned in this fixed order (dark-surface steps of the
 * reference palette). Past the eighth discipline they share a neutral gray; every mark also
 * carries the discipline's name, so color never identifies a discipline on its own.
 */
const DISCIPLINE_HUES = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];
const OVERFLOW_HUE = '#8a8a8a';

/** Color of each discipline, by its place in the plan's discipline list. */
export function disciplineColors(disciplineIds: string[]): Map<string, string> {
  return new Map(disciplineIds.map((id, i) => [id, DISCIPLINE_HUES[i] ?? OVERFLOW_HUE]));
}
