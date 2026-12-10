import { useSyncExternalStore } from 'react';
import { disciplineColors } from '@/lib/discipline-colors';
import { enqueueWrite, saveUserFields } from '@/lib/remote';
import { buildCycle, type Cycle } from '@/lib/study-cycle';
import { availableMinutes, buildWeeklyPlan, type TimeBlock } from '@/lib/weekly-plan';
import { supabase } from '@/lib/supabase';
import type { StudyData } from '@/types/study-data';
import { formatHoursMinutes } from '@/utils/formatDuration';
import type {
  Importance,
  PlanKind,
  StudyPlan,
  StudyPlanDiscipline,
  StudyPlanSlot,
  StudyPlansData,
} from '@/types/study-plan';

/**
 * Study plans of the signed-in user, kept in memory and saved to Supabase
 * (study_plans, study_plan_disciplines, study_plan_slots, users.active_plan_id).
 */

export const EMPTY_STUDY_PLANS: StudyPlansData = {
  plans: [],
  planDisciplines: [],
  slots: [],
  availability: [],
  active_plan_id: null,
};

let data: StudyPlansData = EMPTY_STUDY_PLANS;
const listeners = new Set<() => void>();

function commit(next: StudyPlansData) {
  data = next;
  listeners.forEach((listener) => listener());
}

/** Replaces everything at once, e.g. with what was loaded from Supabase. Saves nothing. */
export const replaceStudyPlans = commit;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useStudyPlans(): StudyPlansData {
  return useSyncExternalStore(subscribe, () => data);
}

// ---------- Queries ----------

/** Plans whose exam still exists, newest first. */
export function getPlans(plans: StudyPlansData, study: StudyData): StudyPlan[] {
  const examIds = new Set(study.exams.map((e) => e.id));
  return plans.plans.filter((p) => examIds.has(p.exam_id)).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function getActivePlan(plans: StudyPlansData, study: StudyData): StudyPlan | null {
  return getPlans(plans, study).find((p) => p.id === plans.active_plan_id) ?? null;
}

/** The plan's sessions in cycle order, leaving out disciplines deleted since it was created. */
export function getPlanSlots(plans: StudyPlansData, study: StudyData, planId: string): StudyPlanSlot[] {
  const disciplineIds = new Set(study.disciplines.map((d) => d.id));
  return plans.slots
    .filter((s) => s.plan_id === planId && disciplineIds.has(s.discipline_id))
    .sort((a, b) => a.position - b.position);
}

/** The plan's disciplines, most important first. */
export function getPlanDisciplines(plans: StudyPlansData, planId: string): StudyPlanDiscipline[] {
  return plans.planDisciplines.filter((d) => d.plan_id === planId).sort((a, b) => b.importance - a.importance);
}

/** Index of the next session in getPlanSlots, kept inside the cycle if sessions were removed. */
export const currentIndex = (plan: StudyPlan, slotCount: number) =>
  slotCount ? Math.min(plan.current_position, slotCount - 1) : 0;

/** Everything a plan's views need: its sessions in order, names, colors, weekly shares and progress. */
export function describePlan(plans: StudyPlansData, study: StudyData, plan: StudyPlan) {
  const slots = getPlanSlots(plans, study, plan.id);
  const disciplines = getPlanDisciplines(plans, plan.id).filter((d) =>
    study.disciplines.some((sd) => sd.id === d.discipline_id),
  );
  const order = slots.map((s) => s.discipline_id);
  // Shares come from the saved sessions, so they match the plan the user follows.
  const counts = new Map<string, number>();
  const minutes = new Map<string, number>();
  slots.forEach((s) => {
    counts.set(s.discipline_id, (counts.get(s.discipline_id) ?? 0) + 1);
    minutes.set(s.discipline_id, (minutes.get(s.discipline_id) ?? 0) + s.minutes);
  });
  const totalMinutes = slots.reduce((sum, s) => sum + s.minutes, 0);
  const shares: Cycle = {
    sessionCount: slots.length,
    leftoverMinutes: 0,
    order,
    allocation: disciplines.map((d) => {
      const disciplineMinutes = minutes.get(d.discipline_id) ?? 0;
      return {
        id: d.discipline_id,
        importance: d.importance,
        sessions: counts.get(d.discipline_id) ?? 0,
        minutes: disciplineMinutes,
        share: totalMinutes ? disciplineMinutes / totalMinutes : 0,
      };
    }),
  };
  return {
    slots,
    order,
    names: new Map(study.disciplines.map((d) => [d.id, d.name])),
    colors: disciplineColors(disciplines.map((d) => d.discipline_id)),
    shares,
    totalMinutes,
    exam: study.exams.find((e) => e.id === plan.exam_id),
    current: currentIndex(plan, slots.length),
  };
}

/** "24 sessões de 50 min · 20h 00min por ciclo", or "20 sessões · 15h 00min por semana" for weekly plans. */
export function planSummary(plan: StudyPlan, sessions: number, totalMinutes: number) {
  return plan.kind === 'weekly'
    ? `${sessions} sessões · ${formatHoursMinutes(totalMinutes * 60)} por semana`
    : `${sessions} sessões de ${plan.session_minutes} min · ${formatHoursMinutes(totalMinutes * 60)} por ciclo`;
}

/** The plan's available time, by day and start, for weekly plans. */
export function getPlanAvailability(plans: StudyPlansData, planId: string) {
  return plans.availability
    .filter((a) => a.plan_id === planId)
    .sort((a, b) => a.weekday - b.weekday || a.start_minute - b.start_minute);
}

// ---------- Changes ----------

export interface PlanInput {
  kind: PlanKind;
  exam_id: string;
  name: string;
  weekly_minutes: number;
  session_minutes: number;
  disciplines: { discipline_id: string; importance: Importance }[];
  /** Weekly plans: the time the user marked as available. */
  availability?: TimeBlock[];
}

/** Builds the cycle or the week and saves the plan; the first plan becomes the active one. */
export function createPlan(input: PlanInput): StudyPlan {
  const { disciplines, availability: blocks = [], ...fields } = input;
  const weekly = fields.kind === 'weekly';
  const plan: StudyPlan = {
    id: crypto.randomUUID(),
    ...fields,
    weekly_minutes: weekly ? availableMinutes(blocks) : fields.weekly_minutes,
    current_position: 0,
    completed_cycles: 0,
    created_at: new Date().toISOString(),
  };
  const planDisciplines = disciplines.map((d) => ({ plan_id: plan.id, ...d }));
  const ranked = disciplines.map((d) => ({ id: d.discipline_id, importance: d.importance }));
  const slots: StudyPlanSlot[] = weekly
    ? buildWeeklyPlan(blocks, plan.session_minutes, ranked).sessions.map((s, position) => ({
        plan_id: plan.id,
        position,
        ...s,
      }))
    : buildCycle(plan.weekly_minutes, plan.session_minutes, ranked).order.map((disciplineId, position) => ({
        plan_id: plan.id,
        position,
        discipline_id: disciplineId,
        minutes: plan.session_minutes,
        weekday: null,
        start_minute: null,
      }));
  const availability = weekly ? blocks.map((b) => ({ plan_id: plan.id, ...b })) : [];
  const activate = !data.plans.some((p) => p.id === data.active_plan_id);

  commit({
    plans: [...data.plans, plan],
    planDisciplines: [...data.planDisciplines, ...planDisciplines],
    slots: [...data.slots, ...slots],
    availability: [...data.availability, ...availability],
    active_plan_id: activate ? plan.id : data.active_plan_id,
  });

  enqueueWrite(() => supabase.from('study_plans').insert(plan));
  if (planDisciplines.length) enqueueWrite(() => supabase.from('study_plan_disciplines').insert(planDisciplines));
  if (slots.length) enqueueWrite(() => supabase.from('study_plan_slots').insert(slots));
  if (availability.length) enqueueWrite(() => supabase.from('study_plan_availability').insert(availability));
  if (activate) saveUserFields({ active_plan_id: plan.id });
  return plan;
}

export function setActivePlan(planId: string | null) {
  commit({ ...data, active_plan_id: planId });
  saveUserFields({ active_plan_id: planId });
}

function updatePlan(id: string, fields: Partial<Pick<StudyPlan, 'current_position' | 'completed_cycles'>>) {
  commit({ ...data, plans: data.plans.map((p) => (p.id === id ? { ...p, ...fields } : p)) });
  enqueueWrite(() => supabase.from('study_plans').update(fields).eq('id', id));
}

/** Moves to the next session; after the last one, the cycle starts over. */
export function completeSession(plan: StudyPlan, slotCount: number) {
  if (!slotCount) return;
  const next = currentIndex(plan, slotCount) + 1;
  if (next < slotCount) updatePlan(plan.id, { current_position: next });
  else updatePlan(plan.id, { current_position: 0, completed_cycles: plan.completed_cycles + 1 });
}

/** Starts the cycle again from its first session. */
export function restartCycle(plan: StudyPlan) {
  updatePlan(plan.id, { current_position: 0 });
}

/** Deletes the plan; the database removes its disciplines and sessions and clears users.active_plan_id. */
export function deletePlan(id: string) {
  commit({
    plans: data.plans.filter((p) => p.id !== id),
    planDisciplines: data.planDisciplines.filter((d) => d.plan_id !== id),
    slots: data.slots.filter((s) => s.plan_id !== id),
    availability: data.availability.filter((a) => a.plan_id !== id),
    active_plan_id: data.active_plan_id === id ? null : data.active_plan_id,
  });
  enqueueWrite(() => supabase.from('study_plans').delete().eq('id', id));
}

/** Asks before deleting, since the cycle's progress is lost. */
export function confirmDeletePlan(plan: StudyPlan) {
  if (window.confirm(`Excluir o plano "${plan.name}"? O progresso do ciclo será perdido.`)) deletePlan(plan.id);
}
