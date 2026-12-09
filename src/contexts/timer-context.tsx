import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTimer } from 'react-timer-hook';
import { getExpiryTimestamp } from '@/utils/getExpiryTimestamp';
import { formatTime } from '@/utils/formatTime';
import { useSessionRecorder } from '@/hooks/use-session-recorder';
import { useStudyData } from '@/lib/study-store';

export const TIMER_SETTINGS = {
  focus: 60,
  shortBreak: 15,
  longBreak: 30,
  cycles: 3,
  autoStartFocus: false,
  autoStartBreaks: false,
};

export type Mode = 'focus' | 'shortBreak' | 'longBreak';

interface TimerContextType {
  mode: Mode;
  cycleCount: number;
  focusHasStarted: boolean;
  totalSeconds: number;
  isRunning: boolean;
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
  const [mode, setMode] = useState<Mode>('focus');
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
  const topicId = studyData.topics.some((t) => t.id === selectedTopicId && t.disciplineId === disciplineId)
    ? selectedTopicId
    : null;

  const examId = studyData.exams.some((e) => e.id === studyData.currentExamId)
    ? (studyData.currentExamId ?? null)
    : null;

  const selectDiscipline = (id: string | null) => {
    setSelectedDisciplineId(id);
    setSelectedTopicId(null);
  };
  const { totalSeconds, pause, resume, restart, isRunning } = useTimer({
    expiryTimestamp: getExpiryTimestamp(TIMER_SETTINGS[mode]),
    onExpire: () => { handleExpire() },
    autoStart: false,
  });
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

  const notifyTurnEnd = (finishedMode: Mode, nextMode: Mode) => {
    playAlertSound();

    if (typeof window === 'undefined' || !('Notification' in window)) return;

    const title = finishedMode === 'focus' ? 'Turno de foco finalizado' : 'Turno de pausa finalizado';
    const body = nextMode === 'focus' ? 'Hora de voltar ao foco.' : 'Hora de fazer uma pausa.';

    if (Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  };

  const toggleTimer = () => {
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
    let newMode: Mode;
    let shouldAutoStart: boolean;

    if (mode === 'focus') {
      setFocusHasStarted(false);
      newMode = cycleCount === TIMER_SETTINGS.cycles ? 'longBreak' : 'shortBreak';
      shouldAutoStart = TIMER_SETTINGS.autoStartBreaks;
    } else if (mode === 'longBreak') {
      newMode = 'focus';
      if (TIMER_SETTINGS.autoStartFocus) setFocusHasStarted(true);
      shouldAutoStart = TIMER_SETTINGS.autoStartFocus;
      setCycleCount(1);
    } else {
      newMode = 'focus';
      if (TIMER_SETTINGS.autoStartFocus) setFocusHasStarted(true);
      shouldAutoStart = TIMER_SETTINGS.autoStartFocus;
      setCycleCount((prevCount) => prevCount + 1);
    }

    notifyTurnEnd(finishedMode, newMode);
    pendingAutoStartRef.current = shouldAutoStart;
    setMode(newMode);
  };

  const resetTimer = () => {
    pendingAutoStartRef.current = null;
    setMode('focus');
    setCycleCount(1);
    setFocusHasStarted(false);
    restart(getExpiryTimestamp(TIMER_SETTINGS['focus']), false);
  };

  useEffect(() => {
    if (pendingAutoStartRef.current === null) return;

    const shouldAutoStart = pendingAutoStartRef.current;
    pendingAutoStartRef.current = null;

    restart(getExpiryTimestamp(TIMER_SETTINGS[mode]), shouldAutoStart);
  }, [mode, restart]);

  useEffect(() => {
    const modeLabel = mode === 'focus' ? 'Foco' : 'Pausa';
    document.title = `${formatTime(totalSeconds)} - ${modeLabel} | Mentoria`;
  }, [totalSeconds, mode]);

  return (
    <TimerContext.Provider
      value={{
        mode,
        cycleCount,
        focusHasStarted,
        totalSeconds,
        isRunning,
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
