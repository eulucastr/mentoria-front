import type { Discipline } from '@/types/discipline';
import type { Exam } from '@/types/exam';
import type { ExamDiscipline } from '@/types/exam-discipline';
import type { ExamExcludedTopic } from '@/types/exam-excluded-topic';
import type { ExamTopicPosition } from '@/types/exam-topic-position';
import type { Topic } from '@/types/topic';

export interface StudyData {
  exams: Exam[];
  disciplines: Discipline[];
  topics: Topic[];
  examDisciplines: ExamDiscipline[];
  examExcludedTopics: ExamExcludedTopic[];
  examTopicPositions: ExamTopicPosition[];
  /** Exam the user is currently preparing for; used by the dashboard and the timer. */
  current_exam_id?: string | null;
}
