import { useSyncExternalStore } from 'react';
import { z } from 'zod';
import { saveUserFields } from '@/lib/remote';
import type { SessionMode } from '@/types/timer-session';
import type { TimerSettings } from '@/types/timer-settings';

export const MIN_MINUTES = 1;
export const MAX_MINUTES = 1440;
export const MIN_CYCLES = 2;
export const MAX_CYCLES = 20;

const minutesSchema = z
  .number()
  .int('Use um número inteiro de minutos.')
  .min(MIN_MINUTES, `O mínimo é ${MIN_MINUTES} minuto.`)
  .max(MAX_MINUTES, `O máximo é ${MAX_MINUTES} minutos.`);

export const timerSettingsSchema = z.object({
  timer_type: z.enum(['pomodoro', 'stopwatch']),
  focus_minutes: minutesSchema,
  break_minutes: minutesSchema,
  cycles: z
    .number()
    .int('Use um número inteiro de ciclos.')
    .min(MIN_CYCLES, `O mínimo é ${MIN_CYCLES} ciclos.`)
    .max(MAX_CYCLES, `O máximo é ${MAX_CYCLES} ciclos.`),
}) satisfies z.ZodType<TimerSettings>;

export const DEFAULT_TIMER_SETTINGS: TimerSettings = {
  timer_type: 'pomodoro',
  focus_minutes: 60,
  break_minutes: 15,
  cycles: 3,
};

/** Reads the settings from a row of public.users; anything invalid falls back to the defaults. */
export function parseTimerSettings(value: unknown): TimerSettings {
  const parsed = timerSettingsSchema.safeParse(value);
  return parsed.success ? parsed.data : DEFAULT_TIMER_SETTINGS;
}

let settings: TimerSettings = DEFAULT_TIMER_SETTINGS;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getTimerSettings(): TimerSettings {
  return settings;
}

export function useTimerSettings(): TimerSettings {
  return useSyncExternalStore(subscribe, getTimerSettings);
}

/** Replaces the settings, e.g. with what was loaded from Supabase. Saves nothing. */
export function replaceTimerSettings(next: TimerSettings): void {
  settings = next;
  listeners.forEach((listener) => listener());
}

/** Kept on the user's row of public.users. */
export function saveTimerSettings(next: TimerSettings): void {
  replaceTimerSettings(next);
  saveUserFields(next);
}

export const sameTimerSettings = (a: TimerSettings, b: TimerSettings) =>
  a.timer_type === b.timer_type &&
  a.focus_minutes === b.focus_minutes &&
  a.break_minutes === b.break_minutes &&
  a.cycles === b.cycles;

/** Length of a turn in minutes. The long break is always double the regular break. */
export function getModeMinutes(current: TimerSettings, mode: SessionMode): number {
  if (mode === 'focus') return current.focus_minutes;
  return mode === 'longBreak' ? current.break_minutes * 2 : current.break_minutes;
}
