export interface Exam {
  id: string;
  name: string;
  board: string;
  /** YYYY-MM-DD, or empty when unknown */
  exam_date: string;
  created_at: string;
}

export type ExamInput = Pick<Exam, 'name' | 'board' | 'exam_date'>;
