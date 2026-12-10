/** Exams, disciplines and topics published by admins for every user (the catalog_* tables). */

export interface CatalogBoard {
  id: string;
  name: string;
  /** Public URL of the logo; empty when there is none. */
  logo_url: string;
  created_at: string;
}

export interface CatalogExam {
  id: string;
  name: string;
  /** The exam's banca, or null for none. */
  board_id: string | null;
  /** YYYY-MM-DD, or empty when unknown (null in the database). */
  exam_date: string;
  created_at: string;
}

export interface CatalogDiscipline {
  id: string;
  name: string;
  created_at: string;
}

export interface CatalogTopic {
  id: string;
  discipline_id: string;
  name: string;
  /** Order within the discipline, from 0. */
  position: number;
  created_at: string;
}

export interface CatalogExamDiscipline {
  exam_id: string;
  discipline_id: string;
}

/** A topic a catalog exam leaves out; every other topic of its disciplines is included. */
export interface CatalogExamExcludedTopic {
  exam_id: string;
  topic_id: string;
}

export interface CatalogData {
  boards: CatalogBoard[];
  exams: CatalogExam[];
  disciplines: CatalogDiscipline[];
  topics: CatalogTopic[];
  examDisciplines: CatalogExamDiscipline[];
  examExcludedTopics: CatalogExamExcludedTopic[];
}
