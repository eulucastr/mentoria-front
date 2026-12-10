import type { Discipline } from '@/types/discipline';

export interface DisciplineProgress {
  discipline: Discipline;
  studied: number;
  total: number;
}

export interface ExamProgress {
  studied: number;
  total: number;
  /** 0–100; 0 when the exam has no topics. */
  percent: number;
  disciplines: DisciplineProgress[];
}
