import { getCatalogBoard, getCatalogExamDisciplines, getCatalogTopics } from '@/lib/catalog';
import { getDisciplineTopics } from '@/lib/study-store';
import type { CatalogData } from '@/types/catalog';
import type { Discipline } from '@/types/discipline';
import type { Exam } from '@/types/exam';
import type { ExamDiscipline } from '@/types/exam-discipline';
import type { ExamExcludedTopic } from '@/types/exam-excluded-topic';
import type { ExamTopicPosition } from '@/types/exam-topic-position';
import type { StudyData } from '@/types/study-data';
import type { Topic } from '@/types/topic';

/**
 * Copies catalog items into the user's own data. A copy is ordinary user data from then on.
 * A copied exam brings all topics of its disciplines; the ones the catalog exam leaves out are copied too,
 * but excluded from the user's exam, so they can include them later without typing them.
 * A discipline the user already has with the same name (ignoring case and extra spaces) is reused,
 * and only the topics it lacks are added, so copying twice never duplicates anything.
 */

export const sameName = (a: string, b: string) =>
  a.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR') === b.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');

export interface DisciplineCopy {
  disciplineId: string;
  /** The user's topics matching the catalog's, in the catalog's order. */
  topicIds: string[];
  /** The user's other topics in that discipline, which a copied exam leaves out. */
  otherTopicIds: string[];
  /** The user's topic for each catalog topic id. */
  topicIdByCatalogId: Map<string, string>;
}

export interface ImportPlan {
  /** Rows to add to the user's data. */
  disciplines: Discipline[];
  topics: Topic[];
  /** For each catalog discipline id, what it maps to in the user's data. */
  copies: Map<string, DisciplineCopy>;
}

/** Works out which disciplines and topics to create for these catalog disciplines. Changes nothing. */
export function planDisciplineImport(
  source: StudyData,
  catalog: CatalogData,
  catalogDisciplineIds: string[],
  createdAt: Date,
): ImportPlan {
  const disciplines: Discipline[] = [];
  const topics: Topic[] = [];
  const copies = new Map<string, DisciplineCopy>();
  // One millisecond apart, so the topics load back in the order they were added.
  let tick = 0;
  const stamp = () => new Date(createdAt.getTime() + tick++).toISOString();

  for (const catalogId of catalogDisciplineIds) {
    const catalogDiscipline = catalog.disciplines.find((d) => d.id === catalogId);
    if (!catalogDiscipline) continue;

    let discipline = [...source.disciplines, ...disciplines].find((d) => sameName(d.name, catalogDiscipline.name));
    if (!discipline) {
      discipline = { id: crypto.randomUUID(), name: catalogDiscipline.name.trim(), created_at: stamp() };
      disciplines.push(discipline);
    }

    const existing = [
      ...getDisciplineTopics(source, discipline.id),
      ...topics.filter((t) => t.discipline_id === discipline.id),
    ];
    const topicIds: string[] = [];
    const topicIdByCatalogId = new Map<string, string>();
    for (const catalogTopic of getCatalogTopics(catalog, catalogId)) {
      let topic = existing.find((t) => sameName(t.name, catalogTopic.name));
      if (!topic) {
        topic = {
          id: crypto.randomUUID(),
          discipline_id: discipline.id,
          name: catalogTopic.name.trim(),
          studied: false,
          created_at: stamp(),
        };
        topics.push(topic);
        existing.push(topic);
      }
      if (!topicIds.includes(topic.id)) topicIds.push(topic.id);
      topicIdByCatalogId.set(catalogTopic.id, topic.id);
    }
    const otherTopicIds = existing.map((t) => t.id).filter((id) => !topicIds.includes(id));
    copies.set(catalogId, { disciplineId: discipline.id, topicIds, otherTopicIds, topicIdByCatalogId });
  }

  return { disciplines, topics, copies };
}

export interface ExamImportPlan extends ImportPlan {
  exam: Exam;
  examDisciplines: ExamDiscipline[];
  /** The catalog's topic order within the copied exam. */
  examTopicPositions: ExamTopicPosition[];
  /** Topics the user already had in those disciplines that the catalog exam doesn't include. */
  examExcludedTopics: ExamExcludedTopic[];
}

/** Works out everything to create for a copy of a catalog exam. Changes nothing. */
export function planExamImport(
  source: StudyData,
  catalog: CatalogData,
  catalogExamId: string,
  createdAt: Date,
): ExamImportPlan | null {
  const catalogExam = catalog.exams.find((e) => e.id === catalogExamId);
  if (!catalogExam) return null;
  const disciplineIds = getCatalogExamDisciplines(catalog, catalogExamId).map((d) => d.id);
  const plan = planDisciplineImport(source, catalog, disciplineIds, createdAt);

  const exam: Exam = {
    id: crypto.randomUUID(),
    name: catalogExam.name,
    board: getCatalogBoard(catalog, catalogExam.board_id)?.name ?? '',
    exam_date: catalogExam.exam_date,
    catalog_exam_id: catalogExam.id,
    created_at: createdAt.toISOString(),
  };
  const copies = [...plan.copies.values()];
  const leftOut = new Set(catalog.examExcludedTopics.filter((e) => e.exam_id === catalogExamId).map((e) => e.topic_id));
  return {
    ...plan,
    exam,
    examDisciplines: copies.map((c) => ({ exam_id: exam.id, discipline_id: c.disciplineId })),
    examTopicPositions: copies.flatMap((c) =>
      c.topicIds.map((topicId, position) => ({ exam_id: exam.id, topic_id: topicId, position })),
    ),
    // Left out: the topics the catalog exam leaves out, and the user's own extra topics.
    examExcludedTopics: copies.flatMap((c) =>
      [
        ...new Set([
          ...[...c.topicIdByCatalogId].filter(([catalogId]) => leftOut.has(catalogId)).map(([, topicId]) => topicId),
          ...c.otherTopicIds,
        ]),
      ].map((topicId) => ({ exam_id: exam.id, topic_id: topicId })),
    ),
  };
}
