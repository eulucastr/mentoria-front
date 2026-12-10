import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useStopwatch, useTimer } from 'react-timer-hook';
import { getExpiryTimestamp } from '@/utils/getExpiryTimestamp';
import { formatTime } from '@/utils/formatTime';
import { useSessionRecorder } from '@/hooks/use-session-recorder';
import { useStudyData } from '@/lib/study-store';
import {
  getModeMinutes,
  getTimerSettings,
  sameTimerSettings,
  saveTimerSettings,
  useTimerSettings,
} from '@/lib/timer-settings';
import type { SessionMode } from '@/types/timer-session';
import type { TimerSettings, TimerType } from '@/types/timer-settings';

const AUTO_START_FOCUS = false;
const AUTO_START_BREAKS = false;

interface TimerContextType {
  timerType: TimerType;
  /** Name of what is being timed: "Cronômetro", "Foco" or "Pausa". */
  label: string;
  mode: SessionMode;
  cycles: number;
  cycleCount: number;
  focusHasStarted: boolean;
  /** Seconds left in the turn, or seconds elapsed in the stopwatch. */
  totalSeconds: number;
  /** Full length of the current turn. Always 0 in the stopwatch, which has no end. */
  turnSeconds: number;
  isRunning: boolean;
  /** Whether applying new settings would discard progress. */
  hasProgress: boolean;
  /** Saves the settings; if they changed, the timer restarts from the beginning. */
  applySettings: (next: TimerSettings) => void;
  toggleTimer: () => void;
  resetTimer: () => void;
  /** Discipline being studied (optional). */
  disciplineId: string | null;
  /** Topic being studied (optional, must belong to the selected discipline). */
  topicId: string | null;
  /** Selecting a discipline clears the topic. */
  selectDiscipline: (disciplineId: string | null) => void;
  selectTopic: (topicId: string | null) => void;
}

const TimerContext = createContext<TimerContextType | undefined>(undefined);

/**
 * Holds the timer state above the routes, so it keeps running while the
 * user navigates between pages.
 */
export function TimerProvider({ children }: { children: ReactNode }) {
  const settings = useTimerSettings();
  const isStopwatch = settings.timer_type === 'stopwatch';
  const [mode, setMode] = useState<SessionMode>('focus');
  const [cycleCount, setCycleCount] = useState<number>(1);
  const [focusHasStarted, setFocusHasStarted] = useState<boolean>(false);
  const pendingAutoStartRef = useRef<boolean | null>(null);
  const [selectedDisciplineId, setSelectedDisciplineId] = useState<string | null>(null);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);

  // Ignore selections whose discipline/topic was deleted in the meantime.
  const studyData = useStudyData();
  const disciplineId = studyData.disciplines.some((d) => d.id === selectedDisciplineId)
    ? selectedDisciplineId
    : null;
  const topicId = studyData.topics.some((t) => t.id === selectedTopicId && t.discipline_id === disciplineId)
    ? selectedTopicId
    : null;

  const examId = studyData.exams.some((e) => e.id === studyData.current_exam_id)
    ? (studyData.current_exam_id ?? null)
    : null;

  const selectDiscipline = (id: string | null) => {
    setSelectedDisciplineId(id);
    setSelectedTopicId(null);
  };
  const { totalSeconds: timerSeconds, pause, resume, restart, isRunning: timerIsRunning } = useTimer({
    expiryTimestamp: getExpiryTimestamp(getModeMinutes(settings, mode)),
    onExpire: () => { handleExpire() },
    autoStart: false,
  });
  const stopwatch = useStopwatch({ autoStart: false });

  const totalSeconds = isStopwatch ? stopwatch.totalSeconds : timerSeconds;
  const isRunning = isStopwatch ? stopwatch.isRunning : timerIsRunning;
  const turnSeconds = isStopwatch ? 0 : getModeMinutes(settings, mode) * 60;
  const hasProgress = isStopwatch
    ? isRunning || totalSeconds > 0
    : isRunning || mode !== 'focus' || cycleCount > 1 || totalSeconds !== turnSeconds;

  useSessionRecorder(isRunning, { mode, disciplineId, topicId, examId }, totalSeconds);

  const requestNotificationPermission = () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'default') return;

    Notification.requestPermission().catch(() => {});
  };

  const playAlertSound = () => {
    const audio = new Audio('/sounds/bell.mp3');
    audio.play().catch(() => {});
  };

  const notifyTurnEnd = (finishedMode: SessionMode, nextMode: SessionMode) => {
    playAlertSound();

    if (typeof window === 'undefined' || !('Notification' in window)) return;

    const title = finishedMode === 'focus' ? 'Turno de foco finalizado' : 'Turno de pausa finalizado';
    const body = nextMode === 'focus' ? 'Hora de voltar ao foco.' : 'Hora de fazer uma pausa.';

    if (Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  };

  const toggleTimer = () => {
    if (isStopwatch) {
      if (isRunning) stopwatch.pause();
      else stopwatch.start();
      return;
    }

    requestNotificationPermission();

    if (mode === 'focus' && !focusHasStarted) {
      setFocusHasStarted(true);
    } else if (mode !== 'focus' && focusHasStarted) {
      setFocusHasStarted(false);
    }

    if (isRunning) pause();
    else resume();
  };

  const handleExpire = () => {
    const finishedMode = mode;
    let newMode: SessionMode;
    let shouldAutoStart: boolean;

    if (mode === 'focus') {
      setFocusHasStarted(false);
      newMode = cycleCount === settings.cycles ? 'longBreak' : 'shortBreak';
      shouldAutoStart = AUTO_START_BREAKS;
    } else if (mode === 'longBreak') {
      newMode = 'focus';
      if (AUTO_START_FOCUS) setFocusHasStarted(true);
      shouldAutoStart = AUTO_START_FOCUS;
      setCycleCount(1);
    } else {
      newMode = 'focus';
      if (AUTO_START_FOCUS) setFocusHasStarted(true);
      shouldAutoStart = AUTO_START_FOCUS;
      setCycleCount((prevCount) => prevCount + 1);
    }

    notifyTurnEnd(finishedMode, newMode);
    pendingAutoStartRef.current = shouldAutoStart;
    setMode(newMode);
  };

  /** Stops both clocks and goes back to the first focus turn of the given settings. */
  const resetTo = (target: TimerSettings) => {
    pendingAutoStartRef.current = null;
    setMode('focus');
    setCycleCount(1);
    setFocusHasStarted(false);
    restart(getExpiryTimestamp(target.focus_minutes), false);
    stopwatch.reset(undefined, false);
  };

  const resetTimer = () => resetTo(settings);

  const applySettings = (next: TimerSettings) => {
    if (sameTimerSettings(settings, next)) return;
    saveTimerSettings(next);
    resetTo(next);
  };

  useEffect(() => {
    if (pendingAutoStartRef.current === null) return;

    const shouldAutoStart = pendingAutoStartRef.current;
    pendingAutoStartRef.current = null;

    restart(getExpiryTimestamp(getModeMinutes(getTimerSettings(), mode)), shouldAutoStart);
  }, [mode, restart]);

  const label = isStopwatch ? 'Cronômetro' : mode === 'focus' ? 'Foco' : 'Pausa';

  useEffect(() => {
    document.title = `${formatTime(totalSeconds)} - ${label} | Mentoria`;
  }, [totalSeconds, label]);

  return (
    <TimerContext.Provider
      value={{
        timerType: settings.timer_type,
        label,
        mode,
        cycles: settings.cycles,
        cycleCount,
        focusHasStarted,
        totalSeconds,
        turnSeconds,
        isRunning,
        hasProgress,
        applySettings,
        toggleTimer,
        resetTimer,
        disciplineId,
        topicId,
        selectDiscipline,
        selectTopic: setSelectedTopicId,
      }}
    >
      {children}
    </TimerContext.Provider>
  );
}

export const useTimerContext = () => {
  const context = useContext(TimerContext);
  if (!context) {
    throw new Error('useTimerContext deve ser usado dentro de um TimerProvider');
  }
  return context;
};
