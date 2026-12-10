export type TimerType = 'pomodoro' | 'stopwatch';

export interface TimerSettings {
  timer_type: TimerType;
  focus_minutes: number;
  break_minutes: number;
  cycles: number;
}
