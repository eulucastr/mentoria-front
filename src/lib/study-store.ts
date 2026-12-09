import { useSyncExternalStore } from 'react';

/**
 * Local (localStorage) store for exams, disciplines and topics.
 *
 * Kept normalized, like database tables, so it maps directly onto Supabase later:
 * - exams, disciplines, topics: one entity per row
 * - examDisciplines: many-to-many link between exams and disciplines
 * - topics belong to exactly one discipline (topic.disciplineId)
 */

export interface Exam {
  id: string;
  name: string;
  board: string;
  /** YYYY-MM-DD, or empty when unknown */
  examDate: string;
  createdAt: string;
}

export interface Discipline {
  id: string;
  name: string;
  createdAt: string;
}

export interface Topic {
  id: string;
  disciplineId: string;
  name: string;
  /** Marked by the user once the topic has been studied. Missing in data saved before this field existed. */
  studied?: boolean;
  createdAt: string;
}

export interface ExamDiscipline {
  examId: string;
  disciplineId: string;
}

export interface StudyData {
  exams: Exam[];
  disciplines: Discipline[];
  topics: Topic[];
  examDisciplines: ExamDiscipline[];
  /** Exam the user is currently preparing for; used by the dashboard and the timer. */
  currentExamId?: string | null;
}

export type ExamInput = Pick<Exam, 'name' | 'board' | 'examDate'>;

const STORAGE_KEY = 'mentoria:study-data';
const EMPTY: StudyData = { exams: [], disciplines: [], topics: [], examDisciplines: [] };

function load(): StudyData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

let data: StudyData = load();
const listeners = new Set<() => void>();

function commit(next: StudyData) {
  data = next;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Re-renders the component whenever the study data changes. */
export function useStudyData(): StudyData {
  return useSyncExternalStore(subscribe, () => data);
}

const now = () => new Date().toISOString();
export const sortByName = <T extends { name: string }>(items: T[]) =>
  [...items].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

// ---------- Queries ----------

export function getExamDisciplines(source: StudyData, examId: string): Discipline[] {
  const ids = new Set(source.examDisciplines.filter((l) => l.examId === examId).map((l) => l.disciplineId));
  return sortByName(source.disciplines.filter((d) => ids.has(d.id)));
}

export function getDisciplineExams(source: StudyData, disciplineId: string): Exam[] {
  const ids = new Set(source.examDisciplines.filter((l) => l.disciplineId === disciplineId).map((l) => l.examId));
  return sortByName(source.exams.filter((e) => ids.has(e.id)));
}

export function getDisciplineTopics(source: StudyData, disciplineId: string): Topic[] {
  return source.topics.filter((t) => t.disciplineId === disciplineId);
}

// ---------- Exams ----------

export function createExam(input: ExamInput, disciplineIds: string[] = []): Exam {
  const exam: Exam = { id: crypto.randomUUID(), createdAt: now(), ...input };
  commit({
    ...data,
    exams: [...data.exams, exam],
    examDisciplines: [...data.examDisciplines, ...disciplineIds.map((disciplineId) => ({ examId: exam.id, disciplineId }))],
  });
  return exam;
}

export function updateExam(id: string, input: ExamInput) {
  commit({ ...data, exams: data.exams.map((e) => (e.id === id ? { ...e, ...input } : e)) });
}

/** Deletes the exam and its links. Disciplines are shared, so they are kept. */
export function deleteExam(id: string) {
  commit({
    ...data,
    currentExamId: data.currentExamId === id ? null : data.currentExamId,
    exams: data.exams.filter((e) => e.id !== id),
    examDisciplines: data.examDisciplines.filter((l) => l.examId !== id),
  });
}

export function setCurrentExam(examId: string | null) {
  commit({ ...data, currentExamId: examId });
}

/** Replaces the set of disciplines linked to an exam. */
export function setExamDisciplines(examId: string, disciplineIds: string[]) {
  commit({
    ...data,
    examDisciplines: [
      ...data.examDisciplines.filter((l) => l.examId !== examId),
      ...disciplineIds.map((disciplineId) => ({ examId, disciplineId })),
    ],
  });
}

// ---------- Disciplines ----------

export function createDiscipline(name: string): Discipline {
  const discipline: Discipline = { id: crypto.randomUUID(), name, createdAt: now() };
  commit({ ...data, disciplines: [...data.disciplines, discipline] });
  return discipline;
}

export function updateDiscipline(id: string, name: string) {
  commit({ ...data, disciplines: data.disciplines.map((d) => (d.id === id ? { ...d, name } : d)) });
}

/** Deletes the discipline, its topics and its links to exams. */
export function deleteDiscipline(id: string) {
  commit({
    ...data,
    disciplines: data.disciplines.filter((d) => d.id !== id),
    topics: data.topics.filter((t) => t.disciplineId !== id),
    examDisciplines: data.examDisciplines.filter((l) => l.disciplineId !== id),
  });
}

// ---------- Topics ----------

export function createTopic(disciplineId: string, name: string): Topic {
  const topic: Topic = { id: crypto.randomUUID(), disciplineId, name, studied: false, createdAt: now() };
  commit({ ...data, topics: [...data.topics, topic] });
  return topic;
}

export function updateTopic(id: string, name: string) {
  commit({ ...data, topics: data.topics.map((t) => (t.id === id ? { ...t, name } : t)) });
}

export function setTopicStudied(id: string, studied: boolean) {
  commit({ ...data, topics: data.topics.map((t) => (t.id === id ? { ...t, studied } : t)) });
}

export function deleteTopic(id: string) {
  commit({ ...data, topics: data.topics.filter((t) => t.id !== id) });
}
