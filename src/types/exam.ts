export interface Exam {
  id: string;
  name: string;
  board: string;
  /** YYYY-MM-DD, or empty when unknown */
  exam_date: string;
  /** The catalog exam this one corresponds to, which places the user in its ranking; null when none. */
  catalog_exam_id?: string | null;
  created_at: string;
}

export type ExamInput = Pick<Exam, 'name' | 'board' | 'exam_date' | 'catalog_exam_id'>;
