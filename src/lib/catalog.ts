import { useEffect, useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import type {
  CatalogBoard,
  CatalogData,
  CatalogDiscipline,
  CatalogExam,
  CatalogExamDiscipline,
  CatalogExamExcludedTopic,
  CatalogTopic,
} from '@/types/catalog';

/**
 * The shared catalog published by admins. Every signed-in user can read it; only admins can change it,
 * which the database enforces (row-level security with public.is_admin()).
 *
 * Loaded on demand (admin panel, "Usar um modelo"). Admin changes show at once and are saved right away;
 * if saving fails, the catalog is reloaded so the screen matches the database again.
 */

export const EMPTY_CATALOG: CatalogData = {
  boards: [],
  exams: [],
  disciplines: [],
  topics: [],
  examDisciplines: [],
  examExcludedTopics: [],
};

type Status = 'idle' | 'loading' | 'ready' | 'error';
let state: { data: CatalogData; status: Status } = { data: EMPTY_CATALOG, status: 'idle' };
const listeners = new Set<() => void>();

function set(next: Partial<typeof state>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}
const commit = (data: CatalogData) => set({ data });

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useCatalog(): { data: CatalogData; status: Status } {
  return useSyncExternalStore(subscribe, () => state);
}

/**
 * The catalog banca with this name (ignoring case and extra spaces), for showing its logo next to a user's
 * exam. Loads the catalog once if needed; until then, or if it fails, returns null.
 */
export function useCatalogBoardByName(name: string): CatalogBoard | null {
  const { data } = useCatalog();
  useEffect(() => {
    if (name.trim()) void loadCatalog();
  }, [name]);
  const key = normalizeName(name);
  return key ? (data.boards.find((b) => normalizeName(b.name) === key) ?? null) : null;
}

const normalizeName = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');

const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name, 'pt-BR');

/** Reads a whole table page by page (Supabase returns at most 1000 rows per request), in a stable order. */
async function selectAll<T>(table: string, columns: string, orderBy: string[]): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    let query = supabase.from(table).select(columns);
    for (const column of orderBy) query = query.order(column);
    const { data, error } = await query.range(from, from + 999);
    if (error) throw error;
    rows.push(...(data as T[]));
    if (data.length < 1000) return rows;
  }
}

/** Loads the catalog; with `force`, even if it was already loaded. */
export async function loadCatalog(force = false) {
  if (!force && (state.status === 'loading' || state.status === 'ready')) return;
  set({ status: 'loading' });
  try {
    const [boards, exams, disciplines, topics, examDisciplines, examExcludedTopics] = await Promise.all([
      selectAll<CatalogBoard>('catalog_boards', 'id, name, logo_url, created_at', ['created_at', 'id']),
      selectAll<Omit<CatalogExam, 'exam_date'> & { exam_date: string | null }>(
        'catalog_exams',
        'id, name, board_id, exam_date, created_at',
        ['created_at', 'id'],
      ),
      selectAll<CatalogDiscipline>('catalog_disciplines', 'id, name, created_at', ['created_at', 'id']),
      selectAll<CatalogTopic>('catalog_topics', 'id, discipline_id, name, position, created_at', ['created_at', 'id']),
      selectAll<CatalogExamDiscipline>('catalog_exam_disciplines', 'exam_id, discipline_id', [
        'exam_id',
        'discipline_id',
      ]),
      selectAll<CatalogExamExcludedTopic>('catalog_exam_excluded_topics', 'exam_id, topic_id', ['exam_id', 'topic_id']),
    ]);
    set({
      status: 'ready',
      data: {
        boards: boards.sort(byName),
        exams: exams.map((e) => ({ ...e, exam_date: e.exam_date ?? '' })).sort(byName),
        disciplines: disciplines.sort(byName),
        topics: topics.sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at)),
        examDisciplines,
        examExcludedTopics,
      },
    });
  } catch (error) {
    console.error('Loading the catalog failed', error);
    set({ status: 'error' });
  }
}

// ---------- Queries ----------

export const getCatalogBoard = (data: CatalogData, boardId: string | null): CatalogBoard | null =>
  data.boards.find((b) => b.id === boardId) ?? null;

export const getBoardExams = (data: CatalogData, boardId: string): CatalogExam[] =>
  data.exams.filter((e) => e.board_id === boardId);

export function getCatalogExamDisciplines(data: CatalogData, examId: string): CatalogDiscipline[] {
  const ids = new Set(data.examDisciplines.filter((l) => l.exam_id === examId).map((l) => l.discipline_id));
  return data.disciplines.filter((d) => ids.has(d.id));
}

/** The topics of the discipline that the exam includes, in order. */
export function getCatalogExamTopics(data: CatalogData, examId: string, disciplineId: string): CatalogTopic[] {
  const excluded = new Set(data.examExcludedTopics.filter((e) => e.exam_id === examId).map((e) => e.topic_id));
  return getCatalogTopics(data, disciplineId).filter((t) => !excluded.has(t.id));
}

/** The discipline's topics in order. */
export function getCatalogTopics(data: CatalogData, disciplineId: string): CatalogTopic[] {
  return data.topics.filter((t) => t.discipline_id === disciplineId);
}

// ---------- Admin changes ----------

/** Runs a write; on failure tells the admin and reloads so the screen shows what is really saved. */
async function save(write: () => PromiseLike<{ error: unknown }>) {
  const { error } = await write();
  if (error) {
    console.error('Saving the catalog failed', error);
    toast.error('Não foi possível salvar no catálogo. Os dados foram recarregados.');
    await loadCatalog(true);
    return false;
  }
  return true;
}

const now = () => new Date().toISOString();
const dateToRow = (date: string) => date || null;

export interface CatalogExamInput {
  name: string;
  board_id: string | null;
  exam_date: string;
}

/** The exam's left-out topics, keeping only topics of its disciplines. */
function exclusionsFor(data: CatalogData, examId: string, disciplineIds: string[], excludedTopicIds: string[]) {
  const allowed = new Set(data.topics.filter((t) => disciplineIds.includes(t.discipline_id)).map((t) => t.id));
  return [...new Set(excludedTopicIds)]
    .filter((id) => allowed.has(id))
    .map((topicId) => ({ exam_id: examId, topic_id: topicId }));
}

export async function createCatalogExam(
  input: CatalogExamInput,
  disciplineIds: string[],
  excludedTopicIds: string[] = [],
) {
  const exam: CatalogExam = { id: crypto.randomUUID(), created_at: now(), ...input };
  const links = disciplineIds.map((disciplineId) => ({ exam_id: exam.id, discipline_id: disciplineId }));
  const { data } = state;
  const excluded = exclusionsFor(data, exam.id, disciplineIds, excludedTopicIds);
  commit({
    ...data,
    exams: [...data.exams, exam].sort(byName),
    examDisciplines: [...data.examDisciplines, ...links],
    examExcludedTopics: [...data.examExcludedTopics, ...excluded],
  });
  if (!(await save(() => supabase.from('catalog_exams').insert({ ...exam, exam_date: dateToRow(exam.exam_date) }))))
    return;
  if (links.length && !(await save(() => supabase.from('catalog_exam_disciplines').insert(links)))) return;
  if (excluded.length) await save(() => supabase.from('catalog_exam_excluded_topics').insert(excluded));
}

export async function updateCatalogExam(
  id: string,
  input: CatalogExamInput,
  disciplineIds: string[],
  excludedTopicIds: string[] = [],
) {
  const links = disciplineIds.map((disciplineId) => ({ exam_id: id, discipline_id: disciplineId }));
  const { data } = state;
  const excluded = exclusionsFor(data, id, disciplineIds, excludedTopicIds);
  commit({
    ...data,
    exams: data.exams.map((e) => (e.id === id ? { ...e, ...input } : e)).sort(byName),
    examDisciplines: [...data.examDisciplines.filter((l) => l.exam_id !== id), ...links],
    examExcludedTopics: [...data.examExcludedTopics.filter((e) => e.exam_id !== id), ...excluded],
  });
  if (
    !(await save(() =>
      supabase
        .from('catalog_exams')
        .update({ ...input, exam_date: dateToRow(input.exam_date) })
        .eq('id', id),
    ))
  )
    return;
  if (!(await save(() => supabase.from('catalog_exam_disciplines').delete().eq('exam_id', id)))) return;
  if (links.length && !(await save(() => supabase.from('catalog_exam_disciplines').insert(links)))) return;
  if (!(await save(() => supabase.from('catalog_exam_excluded_topics').delete().eq('exam_id', id)))) return;
  if (excluded.length) await save(() => supabase.from('catalog_exam_excluded_topics').insert(excluded));
}

export async function deleteCatalogExam(id: string) {
  const { data } = state;
  commit({
    ...data,
    exams: data.exams.filter((e) => e.id !== id),
    examDisciplines: data.examDisciplines.filter((l) => l.exam_id !== id),
    examExcludedTopics: data.examExcludedTopics.filter((e) => e.exam_id !== id),
  });
  await save(() => supabase.from('catalog_exams').delete().eq('id', id));
}

export async function createCatalogDiscipline(name: string): Promise<CatalogDiscipline> {
  const discipline: CatalogDiscipline = { id: crypto.randomUUID(), name, created_at: now() };
  const { data } = state;
  commit({ ...data, disciplines: [...data.disciplines, discipline].sort(byName) });
  await save(() => supabase.from('catalog_disciplines').insert(discipline));
  return discipline;
}

export async function updateCatalogDiscipline(id: string, name: string) {
  const { data } = state;
  commit({ ...data, disciplines: data.disciplines.map((d) => (d.id === id ? { ...d, name } : d)).sort(byName) });
  await save(() => supabase.from('catalog_disciplines').update({ name }).eq('id', id));
}

/** Deletes the discipline, its topics and its links to catalog exams. */
export async function deleteCatalogDiscipline(id: string) {
  const { data } = state;
  commit({
    ...data,
    disciplines: data.disciplines.filter((d) => d.id !== id),
    topics: data.topics.filter((t) => t.discipline_id !== id),
    examDisciplines: data.examDisciplines.filter((l) => l.discipline_id !== id),
    examExcludedTopics: data.examExcludedTopics.filter(
      (e) => data.topics.find((t) => t.id === e.topic_id)?.discipline_id !== id,
    ),
  });
  await save(() => supabase.from('catalog_disciplines').delete().eq('id', id));
}

export async function createCatalogTopic(disciplineId: string, name: string) {
  const { data } = state;
  const position = getCatalogTopics(data, disciplineId).length;
  const topic: CatalogTopic = {
    id: crypto.randomUUID(),
    discipline_id: disciplineId,
    name,
    position,
    created_at: now(),
  };
  commit({ ...data, topics: [...data.topics, topic] });
  await save(() => supabase.from('catalog_topics').insert(topic));
}

export async function updateCatalogTopic(id: string, name: string) {
  const { data } = state;
  commit({ ...data, topics: data.topics.map((t) => (t.id === id ? { ...t, name } : t)) });
  await save(() => supabase.from('catalog_topics').update({ name }).eq('id', id));
}

export async function deleteCatalogTopic(id: string) {
  const { data } = state;
  const topic = data.topics.find((t) => t.id === id);
  if (!topic) return;
  commit({
    ...data,
    topics: data.topics.filter((t) => t.id !== id),
    examExcludedTopics: data.examExcludedTopics.filter((e) => e.topic_id !== id),
  });
  await save(() => supabase.from('catalog_topics').delete().eq('id', id));
}

/** Moves a topic one place up (-1) or down (+1) within its discipline. */
export async function moveCatalogTopic(id: string, by: -1 | 1) {
  const { data } = state;
  const topic = data.topics.find((t) => t.id === id);
  if (!topic) return;
  const siblings = getCatalogTopics(data, topic.discipline_id);
  const from = siblings.findIndex((t) => t.id === id);
  const to = from + by;
  if (to < 0 || to >= siblings.length) return;
  const reordered = [...siblings];
  [reordered[from], reordered[to]] = [reordered[to], reordered[from]];
  const positions = new Map(reordered.map((t, position) => [t.id, position]));
  commit({
    ...data,
    topics: data.topics
      .map((t) => (positions.has(t.id) ? { ...t, position: positions.get(t.id)! } : t))
      .sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at)),
  });
  // Save every position of the discipline, which also repairs gaps left by deletes.
  await save(() =>
    supabase.from('catalog_topics').upsert(
      reordered.map((t, position) => ({ ...t, position })),
      { onConflict: 'id' },
    ),
  );
}

// ---------- Bancas ----------

const LOGO_BUCKET = 'board-logos';
export const LOGO_MAX_BYTES = 1024 * 1024;
export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

/** Why the file can't be a logo, or null when it can. */
export function logoFileError(file: File): string | null {
  if (!LOGO_TYPES.includes(file.type)) return 'Use uma imagem PNG, JPG ou WebP.';
  if (file.size > LOGO_MAX_BYTES) return 'O logo deve ter no máximo 1 MB.';
  return null;
}

/** The storage path of an uploaded logo, or null for an empty or outside URL. */
function logoPath(url: string): string | null {
  const marker = `/storage/v1/object/public/${LOGO_BUCKET}/`;
  const at = url.indexOf(marker);
  return at >= 0 ? decodeURIComponent(url.slice(at + marker.length).split('?')[0]) : null;
}

async function removeLogoFile(url: string) {
  const path = logoPath(url);
  if (!path) return;
  const { error } = await supabase.storage.from(LOGO_BUCKET).remove([path]);
  if (error) console.warn('Removing the old logo failed', error);
}

/** Uploads a logo and returns its public URL, or null when the upload failed (the admin is told). */
async function uploadLogo(boardId: string, file: File): Promise<string | null> {
  const ext = file.type.split('/')[1].replace('jpeg', 'jpg');
  const path = `${boardId}/${Date.now()}.${ext}`;
  const { error } = await supabase.storage
    .from(LOGO_BUCKET)
    .upload(path, file, { contentType: file.type, cacheControl: '3600' });
  if (error) {
    console.error('Uploading the logo failed', error);
    toast.error('Não foi possível enviar o logo.');
    return null;
  }
  return supabase.storage.from(LOGO_BUCKET).getPublicUrl(path).data.publicUrl;
}

export interface CatalogBoardInput {
  name: string;
  /** The catalog exams of this banca; checking one that belongs to another banca moves it here. */
  examIds: string[];
  /** A new logo to upload; null to remove the logo; undefined to keep it. */
  logo?: File | null;
}

/** Creates or updates a banca, its exams and its logo. Returns the banca's id. */
export async function saveCatalogBoard(id: string | null, input: CatalogBoardInput): Promise<string> {
  const { data } = state;
  const existing = id ? getCatalogBoard(data, id) : null;
  const board: CatalogBoard = existing
    ? { ...existing, name: input.name }
    : { id: crypto.randomUUID(), name: input.name, logo_url: '', created_at: now() };
  const examIds = new Set(input.examIds);

  commit({
    ...data,
    boards: [...data.boards.filter((b) => b.id !== board.id), board].sort(byName),
    exams: data.exams.map((e) =>
      examIds.has(e.id) ? { ...e, board_id: board.id } : e.board_id === board.id ? { ...e, board_id: null } : e,
    ),
  });

  const saved = existing
    ? await save(() => supabase.from('catalog_boards').update({ name: board.name }).eq('id', board.id))
    : await save(() => supabase.from('catalog_boards').insert(board));
  if (!saved) return board.id;
  if (!(await save(() => supabase.from('catalog_exams').update({ board_id: null }).eq('board_id', board.id))))
    return board.id;
  if (examIds.size) {
    await save(() =>
      supabase
        .from('catalog_exams')
        .update({ board_id: board.id })
        .in('id', [...examIds]),
    );
  }

  if (input.logo === undefined) return board.id;
  const oldUrl = board.logo_url;
  const logoUrl = input.logo ? await uploadLogo(board.id, input.logo) : '';
  if (logoUrl === null) return board.id;
  set({
    data: {
      ...state.data,
      boards: state.data.boards.map((b) => (b.id === board.id ? { ...b, logo_url: logoUrl } : b)),
    },
  });
  if (await save(() => supabase.from('catalog_boards').update({ logo_url: logoUrl }).eq('id', board.id))) {
    void removeLogoFile(oldUrl);
  }
  return board.id;
}

/** Deletes the banca and its logo. Its exams stay, without a banca. */
export async function deleteCatalogBoard(id: string) {
  const { data } = state;
  const board = getCatalogBoard(data, id);
  commit({
    ...data,
    boards: data.boards.filter((b) => b.id !== id),
    exams: data.exams.map((e) => (e.board_id === id ? { ...e, board_id: null } : e)),
  });
  if ((await save(() => supabase.from('catalog_boards').delete().eq('id', id))) && board) {
    void removeLogoFile(board.logo_url);
  }
}
