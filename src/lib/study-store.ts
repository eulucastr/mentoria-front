import { useSyncExternalStore } from 'react';
import { enqueueWrite, saveUserFields } from '@/lib/remote';
import { supabase } from '@/lib/supabase';
import type { ExamImportPlan, ImportPlan } from '@/lib/catalog-import';
import type { Discipline } from '@/types/discipline';
import type { Exam, ExamInput } from '@/types/exam';
import type { StudyData } from '@/types/study-data';
import type { Topic } from '@/types/topic';

/**
 * Exams, disciplines and topics of the signed-in user, kept in memory and saved to Supabase.
 *
 * Normalized like the database tables:
 * - exams, disciplines, topics: one entity per row
 * - examDisciplines: many-to-many link between exams and disciplines (exam_disciplines)
 * - examExcludedTopics: topics of a linked discipline that an exam leaves out; all others are included (exam_excluded_topics)
 * - examTopicPositions: the order of a discipline's topics within an exam (exam_topic_positions)
 * - topics belong to exactly one discipline (topic.discipline_id)
 *
 * Changes show at once; deletes rely on the database's "on delete cascade" for the linked rows.
 */

export const EMPTY_STUDY_DATA: StudyData = {
  exams: [],
  disciplines: [],
  topics: [],
  examDisciplines: [],
  examExcludedTopics: [],
  examTopicPositions: [],
  current_exam_id: null,
};

let data: StudyData = EMPTY_STUDY_DATA;
const listeners = new Set<() => void>();

function commit(next: StudyData) {
  data = next;
  listeners.forEach((listener) => listener());
}

/** Replaces everything at once, e.g. with what was loaded from Supabase. Saves nothing. */
export const replaceStudyData = commit;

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

/** The app uses an empty string for an unknown exam date; the database uses null. */
const examDateToRow = (examDate: string) => examDate || null;
export const examFromRow = (row: Omit<Exam, 'exam_date'> & { exam_date: string | null }): Exam => ({
  ...row,
  exam_date: row.exam_date ?? '',
});

// ---------- Queries ----------

export function getExamDisciplines(source: StudyData, examId: string): Discipline[] {
  const ids = new Set(source.examDisciplines.filter((l) => l.exam_id === examId).map((l) => l.discipline_id));
  return sortByName(source.disciplines.filter((d) => ids.has(d.id)));
}

export function getDisciplineExams(source: StudyData, disciplineId: string): Exam[] {
  const ids = new Set(source.examDisciplines.filter((l) => l.discipline_id === disciplineId).map((l) => l.exam_id));
  return sortByName(source.exams.filter((e) => ids.has(e.id)));
}

export function getDisciplineTopics(source: StudyData, disciplineId: string): Topic[] {
  return source.topics.filter((t) => t.discipline_id === disciplineId);
}

/** All of the discipline's topics in the exam's order. Topics without a saved position come last. */
export function getExamTopicOrder(source: StudyData, examId: string, disciplineId: string): Topic[] {
  const positions = new Map(
    source.examTopicPositions.filter((p) => p.exam_id === examId).map((p) => [p.topic_id, p.position]),
  );
  const positionOf = (topic: Topic) => positions.get(topic.id) ?? Infinity;
  return getDisciplineTopics(source, disciplineId)
    .map((topic, index) => ({ topic, index }))
    .sort((a, b) => {
      const [pa, pb] = [positionOf(a.topic), positionOf(b.topic)];
      return pa === pb ? a.index - b.index : pa - pb;
    })
    .map(({ topic }) => topic);
}

/** The discipline's topics that the exam includes, in the exam's order. */
export function getExamTopics(source: StudyData, examId: string, disciplineId: string): Topic[] {
  const excluded = new Set(source.examExcludedTopics.filter((e) => e.exam_id === examId).map((e) => e.topic_id));
  return getExamTopicOrder(source, examId, disciplineId).filter((t) => !excluded.has(t.id));
}

// ---------- Exams ----------

export function createExam(input: ExamInput, disciplineIds: string[] = []): Exam {
  const exam: Exam = { id: crypto.randomUUID(), created_at: now(), ...input };
  const links = disciplineIds.map((disciplineId) => ({ exam_id: exam.id, discipline_id: disciplineId }));
  commit({ ...data, exams: [...data.exams, exam], examDisciplines: [...data.examDisciplines, ...links] });

  enqueueWrite(() => supabase.from('exams').insert({ ...exam, exam_date: examDateToRow(exam.exam_date) }));
  if (links.length) enqueueWrite(() => supabase.from('exam_disciplines').insert(links));
  return exam;
}

export function updateExam(id: string, input: ExamInput) {
  commit({ ...data, exams: data.exams.map((e) => (e.id === id ? { ...e, ...input } : e)) });
  enqueueWrite(() =>
    supabase
      .from('exams')
      .update({ ...input, exam_date: examDateToRow(input.exam_date) })
      .eq('id', id),
  );
}

/** Links the exam to a catalog exam (or unlinks it with null), which decides the exam ranking it is in. */
export function setExamCatalogLink(id: string, catalogExamId: string | null) {
  commit({ ...data, exams: data.exams.map((e) => (e.id === id ? { ...e, catalog_exam_id: catalogExamId } : e)) });
  enqueueWrite(() => supabase.from('exams').update({ catalog_exam_id: catalogExamId }).eq('id', id));
}

/** Deletes the exam and its links. Disciplines are shared, so they are kept. */
export function deleteExam(id: string) {
  commit({
    ...data,
    current_exam_id: data.current_exam_id === id ? null : data.current_exam_id,
    exams: data.exams.filter((e) => e.id !== id),
    examDisciplines: data.examDisciplines.filter((l) => l.exam_id !== id),
    examExcludedTopics: data.examExcludedTopics.filter((e) => e.exam_id !== id),
    examTopicPositions: data.examTopicPositions.filter((p) => p.exam_id !== id),
  });
  // The database also clears users.current_exam_id ("on delete set null").
  enqueueWrite(() => supabase.from('exams').delete().eq('id', id));
}

export function setCurrentExam(examId: string | null) {
  commit({ ...data, current_exam_id: examId });
  saveUserFields({ current_exam_id: examId });
}

/** Replaces the set of disciplines linked to an exam. Unlinked disciplines lose their topic selection. */
export function setExamDisciplines(examId: string, disciplineIds: string[]) {
  const linkedTopics = new Set(data.topics.filter((t) => disciplineIds.includes(t.discipline_id)).map((t) => t.id));
  const links = disciplineIds.map((disciplineId) => ({ exam_id: examId, discipline_id: disciplineId }));
  const unlinkedTopicIds = [
    ...new Set(
      [...data.examExcludedTopics, ...data.examTopicPositions]
        .filter((row) => row.exam_id === examId && !linkedTopics.has(row.topic_id))
        .map((row) => row.topic_id),
    ),
  ];
  commit({
    ...data,
    examDisciplines: [...data.examDisciplines.filter((l) => l.exam_id !== examId), ...links],
    examExcludedTopics: data.examExcludedTopics.filter((e) => e.exam_id !== examId || linkedTopics.has(e.topic_id)),
    examTopicPositions: data.examTopicPositions.filter((p) => p.exam_id !== examId || linkedTopics.has(p.topic_id)),
  });

  enqueueWrite(() => supabase.from('exam_disciplines').delete().eq('exam_id', examId));
  if (links.length) enqueueWrite(() => supabase.from('exam_disciplines').insert(links));
  if (unlinkedTopicIds.length) {
    for (const table of ['exam_excluded_topics', 'exam_topic_positions']) {
      enqueueWrite(() => supabase.from(table).delete().eq('exam_id', examId).in('topic_id', unlinkedTopicIds));
    }
  }
}

/** Replaces which topics the exam leaves out and the order of its topics (positions restart in each list). */
export function setExamTopicSelection(examId: string, topicOrders: string[][], excludedTopicIds: string[]) {
  const excluded = excludedTopicIds.map((topicId) => ({ exam_id: examId, topic_id: topicId }));
  const positions = topicOrders.flatMap((ids) =>
    ids.map((topicId, position) => ({ exam_id: examId, topic_id: topicId, position })),
  );
  commit({
    ...data,
    examExcludedTopics: [...data.examExcludedTopics.filter((e) => e.exam_id !== examId), ...excluded],
    examTopicPositions: [...data.examTopicPositions.filter((p) => p.exam_id !== examId), ...positions],
  });

  enqueueWrite(() => supabase.from('exam_excluded_topics').delete().eq('exam_id', examId));
  if (excluded.length) enqueueWrite(() => supabase.from('exam_excluded_topics').insert(excluded));
  enqueueWrite(() => supabase.from('exam_topic_positions').delete().eq('exam_id', examId));
  if (positions.length) enqueueWrite(() => supabase.from('exam_topic_positions').insert(positions));
}

// ---------- Disciplines ----------

export function createDiscipline(name: string): Discipline {
  const discipline: Discipline = { id: crypto.randomUUID(), name, created_at: now() };
  commit({ ...data, disciplines: [...data.disciplines, discipline] });
  enqueueWrite(() => supabase.from('disciplines').insert(discipline));
  return discipline;
}

export function updateDiscipline(id: string, name: string) {
  commit({ ...data, disciplines: data.disciplines.map((d) => (d.id === id ? { ...d, name } : d)) });
  enqueueWrite(() => supabase.from('disciplines').update({ name }).eq('id', id));
}

/** Deletes the discipline, its topics and its links to exams. */
export function deleteDiscipline(id: string) {
  const topicIds = getDisciplineTopics(data, id).map((t) => t.id);
  commit({
    ...data,
    disciplines: data.disciplines.filter((d) => d.id !== id),
    topics: data.topics.filter((t) => t.discipline_id !== id),
    examDisciplines: data.examDisciplines.filter((l) => l.discipline_id !== id),
    examExcludedTopics: data.examExcludedTopics.filter((e) => !topicIds.includes(e.topic_id)),
    examTopicPositions: data.examTopicPositions.filter((p) => !topicIds.includes(p.topic_id)),
  });
  enqueueWrite(() => supabase.from('disciplines').delete().eq('id', id));
}

// ---------- Topics ----------

export function createTopic(disciplineId: string, name: string): Topic {
  const topic: Topic = {
    id: crypto.randomUUID(),
    discipline_id: disciplineId,
    name,
    studied: false,
    created_at: now(),
  };
  commit({ ...data, topics: [...data.topics, topic] });
  enqueueWrite(() => supabase.from('topics').insert(topic));
  return topic;
}

export function updateTopic(id: string, name: string) {
  commit({ ...data, topics: data.topics.map((t) => (t.id === id ? { ...t, name } : t)) });
  enqueueWrite(() => supabase.from('topics').update({ name }).eq('id', id));
}

export function setTopicStudied(id: string, studied: boolean) {
  commit({ ...data, topics: data.topics.map((t) => (t.id === id ? { ...t, studied } : t)) });
  enqueueWrite(() => supabase.from('topics').update({ studied }).eq('id', id));
}

export function deleteTopic(id: string) {
  commit({
    ...data,
    topics: data.topics.filter((t) => t.id !== id),
    examExcludedTopics: data.examExcludedTopics.filter((e) => e.topic_id !== id),
    examTopicPositions: data.examTopicPositions.filter((p) => p.topic_id !== id),
  });
  enqueueWrite(() => supabase.from('topics').delete().eq('id', id));
}

// ---------- Copies from the catalog ----------

/** Saves a copy worked out by catalog-import: new disciplines and topics, and for an exam its links. */
export function applyCatalogImport(plan: ImportPlan | ExamImportPlan) {
  const exam = 'exam' in plan ? plan : null;
  commit({
    ...data,
    disciplines: [...data.disciplines, ...plan.disciplines],
    topics: [...data.topics, ...plan.topics],
    exams: exam ? [...data.exams, exam.exam] : data.exams,
    examDisciplines: exam ? [...data.examDisciplines, ...exam.examDisciplines] : data.examDisciplines,
    examTopicPositions: exam ? [...data.examTopicPositions, ...exam.examTopicPositions] : data.examTopicPositions,
    examExcludedTopics: exam ? [...data.examExcludedTopics, ...exam.examExcludedTopics] : data.examExcludedTopics,
  });

  // In this order, so every row's references exist when it is written.
  if (plan.disciplines.length) enqueueWrite(() => supabase.from('disciplines').insert(plan.disciplines));
  if (plan.topics.length) enqueueWrite(() => supabase.from('topics').insert(plan.topics));
  if (!exam) return;
  enqueueWrite(() => supabase.from('exams').insert({ ...exam.exam, exam_date: examDateToRow(exam.exam.exam_date) }));
  if (exam.examDisciplines.length) enqueueWrite(() => supabase.from('exam_disciplines').insert(exam.examDisciplines));
  if (exam.examTopicPositions.length)
    enqueueWrite(() => supabase.from('exam_topic_positions').insert(exam.examTopicPositions));
  if (exam.examExcludedTopics.length)
    enqueueWrite(() => supabase.from('exam_excluded_topics').insert(exam.examExcludedTopics));
}
