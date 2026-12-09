import { useSyncExternalStore } from 'react';
import { z } from 'zod';

export type TimerType = 'pomodoro' | 'stopwatch';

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
  timerType: z.enum(['pomodoro', 'stopwatch']),
  focusMinutes: minutesSchema,
  breakMinutes: minutesSchema,
  cycles: z
    .number()
    .int('Use um número inteiro de ciclos.')
    .min(MIN_CYCLES, `O mínimo é ${MIN_CYCLES} ciclos.`)
    .max(MAX_CYCLES, `O máximo é ${MAX_CYCLES} ciclos.`),
});

export type TimerSettings = z.infer<typeof timerSettingsSchema>;

export const DEFAULT_TIMER_SETTINGS: TimerSettings = {
  timerType: 'pomodoro',
  focusMinutes: 60,
  breakMinutes: 15,
  cycles: 3,
};

const STORAGE_KEY = 'mentoria:timer-settings';

function load(): TimerSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = timerSettingsSchema.safeParse(raw ? JSON.parse(raw) : null);
    return parsed.success ? parsed.data : DEFAULT_TIMER_SETTINGS;
  } catch {
    return DEFAULT_TIMER_SETTINGS;
  }
}

let settings: TimerSettings = load();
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

export function saveTimerSettings(next: TimerSettings): void {
  settings = next;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((listener) => listener());
}

export const sameTimerSettings = (a: TimerSettings, b: TimerSettings) =>
  a.timerType === b.timerType &&
  a.focusMinutes === b.focusMinutes &&
  a.breakMinutes === b.breakMinutes &&
  a.cycles === b.cycles;

/** Length of a turn in minutes. The long break is always double the regular break. */
export function getModeMinutes(current: TimerSettings, mode: 'focus' | 'shortBreak' | 'longBreak'): number {
  if (mode === 'focus') return current.focusMinutes;
  return mode === 'longBreak' ? current.breakMinutes * 2 : current.breakMinutes;
}
