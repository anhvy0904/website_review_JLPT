export const STUDY_KEY = 'jlptn3:v2:study';
export const MASTERY_THRESHOLD = 0.8;
export type StudySession = { id: string; topic: string; title: string; mode: string; href: string; position: number; total: number; updatedAt: string; finished?: boolean };
export type StudyItem = { id: string; topic: string; lessonId: string; label: string; href: string; correct: boolean | null; due: string; streak: number; updatedAt: string };
export type StudyLesson = { id: string; exposed: boolean; accuracy?: number; coverage?: number; updatedAt: string };
export type StudyData = { version: 2; sessions: Record<string, StudySession>; items: Record<string, StudyItem>; lessons: Record<string, StudyLesson>; days: Record<string, { seconds: number; learned: string[]; reviewed: string[] }> };
export function emptyStudy(): StudyData { return { version: 2, sessions: {}, items: {}, lessons: {}, days: {} }; }
const record = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
export function validStudy(v: unknown): v is StudyData {
  if (!record(v) || v.version !== 2 || !['sessions','items','lessons','days'].every(k => record(v[k]))) return false;
  const strings = (x: Record<string, any>, keys: string[]) => keys.every(k => typeof x[k] === 'string');
  return Object.values(v.sessions).every(s => record(s) && strings(s,['id','topic','title','mode','href','updatedAt']) && s.href.startsWith('/') && Number.isFinite(s.position) && s.position >= 0 && Number.isFinite(s.total) && s.total >= 0)
    && Object.values(v.items).every(i => record(i) && strings(i,['id','topic','lessonId','label','href','due','updatedAt']) && i.href.startsWith('/') && (i.correct === null || typeof i.correct === 'boolean') && Number.isFinite(i.streak))
    && Object.values(v.lessons).every(l => record(l) && strings(l,['id','updatedAt']) && typeof l.exposed === 'boolean' && (l.accuracy === undefined || (Number.isFinite(l.accuracy) && l.accuracy >= 0 && l.accuracy <= 1)))
    && Object.values(v.days).every(d => record(d) && Number.isFinite(d.seconds) && d.seconds >= 0 && Array.isArray(d.learned) && d.learned.every((id: unknown) => typeof id === 'string') && Array.isArray(d.reviewed) && d.reviewed.every((id: unknown) => typeof id === 'string'));
}
export function dayKey(date = new Date()) { return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`; }
export function readStudy(): StudyData {
  if (typeof window === 'undefined') return emptyStudy();
  try {
    const value = JSON.parse(localStorage.getItem(STUDY_KEY) || 'null');
    if (!validStudy(value)) return emptyStudy();
    return { ...emptyStudy(), ...value, sessions: value.sessions || {}, items: value.items || {}, lessons: value.lessons || {}, days: value.days || {} };
  } catch { return emptyStudy(); }
}
export function updateStudy(change: (data: StudyData) => void) {
  if (typeof window === 'undefined') return;
  try {
    // Preserve malformed original data; never silently replace it.
    const raw = localStorage.getItem(STUDY_KEY); if (raw && !validStudy(JSON.parse(raw))) throw new Error('Unsupported study data');
    const data = readStudy(); change(data); localStorage.setItem(STUDY_KEY, JSON.stringify(data));
    window.dispatchEvent(new Event('study-updated'));
  } catch { window.dispatchEvent(new Event('study-storage-error')); }
}
export function saveStudySession(session: Omit<StudySession, 'updatedAt'>) {
  updateStudy(data => { data.sessions[session.id] = { ...session, updatedAt: new Date().toISOString() }; });
}
export function recordStudyItem(item: Omit<StudyItem, 'due' | 'streak' | 'updatedAt'>, scheduledDue?: string) {
  updateStudy(data => {
    const old = data.items[item.id]; const now = new Date();
    const streak = item.correct === true ? (old?.streak || 0) + 1 : 0;
    const due = new Date(now); due.setDate(due.getDate() + (item.correct === true ? Math.min(30, 2 ** Math.min(streak, 4)) : 0));
    data.items[item.id] = { ...item, streak, due: scheduledDue || dayKey(due), updatedAt: now.toISOString() };
    const day = data.days[dayKey()] ||= { seconds: 0, learned: [], reviewed: [] };
    const list = old ? day.reviewed : day.learned; if (!list.includes(item.id)) list.push(item.id);
  });
}
export function recordLesson(id: string, results?: { entryId: string; correct: boolean }[], total?: number) {
  updateStudy(data => {
    const lesson: StudyLesson = { ...data.lessons[id], id, exposed: true, updatedAt: new Date().toISOString() };
    if (results?.length && total) {
      const unique = new Map(results.map(item => [item.entryId, item.correct]));
      const coverage = unique.size / total;
      // A partial review cannot replace the evidence from a full assessment.
      if (coverage >= 1) { lesson.coverage = coverage; lesson.accuracy = Array.from(unique.values()).filter(Boolean).length / unique.size; }
    }
    data.lessons[id] = lesson;
  });
}
export function lessonStatus(data: StudyData, id: string, legacyCompleted = false) {
  const lesson = data.lessons[id];
  const items = Object.values(data.items).filter(item => item.lessonId === id);
  if (items.some(item => item.correct === false && (!lesson?.accuracy || item.updatedAt > lesson.updatedAt)) || (lesson?.accuracy !== undefined && lesson.accuracy < MASTERY_THRESHOLD)) return 'Cần ôn';
  if (lesson?.accuracy !== undefined && lesson.accuracy >= MASTERY_THRESHOLD && (lesson.coverage || 0) >= 1) return 'Đã nắm';
  if (lesson?.exposed || legacyCompleted) return 'Đã học';
  if (Object.values(data.sessions).some(session => session.id.startsWith(`${id}:`))) return 'Đang học';
  return 'Chưa học';
}
export function needsReview(item: StudyItem, today = dayKey()) { return item.correct !== true || item.due <= today; }
