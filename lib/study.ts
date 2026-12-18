import { learnerStorage } from '@/lib/learnerStorage';
import type { Catalog } from './learningCatalog';
import type { ReviewCalculationResult } from './storage';
export const STUDY_KEY = 'jlptn3:v2:study';
export const MASTERY_THRESHOLD = 0.8;
export function progressPercent(done: number, total: number) {
  if (done <= 0 || !total) return '0%';
  if (done >= total) return '100%';
  const value = Math.floor(done * 10000 / total) / 100;
  return value.toLocaleString('vi-VN') + '%';
}
export type StudySession = {
  id: string;
  topic: string;
  title: string;
  mode: string;
  href: string;
  position: number;
  total: number;
  updatedAt: string;
  finished?: boolean;
  engaged?: boolean;
};
export type StudyItem = {
  id: string;
  topic: string;
  lessonId: string;
  label: string;
  href: string;
  correct: boolean | null;
  due: string;
  streak: number;
  mistakes?: number;
  flashcard?: ReviewCalculationResult;
  updatedAt: string;
};
export type StudyLesson = {
  id: string;
  passed?: boolean;
  title?: string;
  exposed: boolean;
  accuracy?: number;
  coverage?: number;
  answers?: Record<string, boolean>;
  score?: number;
  questions?: number;
  assessedAt?: string;
  updatedAt: string;
};
export const studyLevels = ['N3', 'N2', 'N1'] as const;
export type StudyLevel = (typeof studyLevels)[number];
export type StudyDay = { seconds: number; learned: string[]; reviewed: string[]; lessons?: string[] };
export type StudyData = {
  version: 2;
  level?: StudyLevel;
  goals?: Goals;
  sessions: Record<string, StudySession>;
  items: Record<string, StudyItem>;
  lessons: Record<string, StudyLesson>;
  days: Record<string, StudyDay>;
};
export function studyLevel(data: StudyData): StudyLevel {
  return data.level === 'N2' || data.level === 'N1' ? data.level : 'N3';
}
const n3Courses = new Set(['tango', 'mimikara', 'exam']);
export function matchesLevel(id: string, level: StudyLevel) {
  return level === 'N3' || !n3Courses.has(id.split(':')[0]);
}
export function courseSections(catalog: Catalog, level: StudyLevel) {
  return {
    vocabulary: catalog.filter(c => c.id !== 'exam' && n3Courses.has(c.id) && matchesLevel(c.id, level)),
    discovery: catalog.filter(c => !n3Courses.has(c.id)),
  };
}
export function studySuggestion(data: StudyData, catalog?: Catalog) {
  const { vocabulary, discovery } = courseSections(catalog ?? [], studyLevel(data));
  const nextLesson = (c: Catalog[number]) => c.suggestions?.find(s =>
    !data.lessons[s.lesson]?.exposed && !data.sessions[s.lesson + ':vi-ja']?.finished);
  const course = vocabulary[0] ?? discovery.find(nextLesson) ?? discovery[0];
  const lesson = course && nextLesson(course);
  return {
    id: course?.id,
    title: lesson?.title ?? course?.title ?? 'Khám phá bài học',
    description: lesson?.description ?? course?.description ?? 'Chọn một chủ đề để luyện hôm nay.',
    href: lesson?.href ?? course?.href ?? '/learn',
  };
}
export function emptyStudy(): StudyData {
  return { version: 2, sessions: {}, items: {}, lessons: {}, days: {} };
}
const record = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
export function validStudy(v: unknown): v is StudyData {
  if (!record(v) || v.version !== 2 || !['sessions', 'items', 'lessons', 'days'].every((k) => record(v[k])))
    return false;
  const strings = (x: Record<string, any>, keys: string[]) => keys.every((k) => typeof x[k] === 'string');
  return (
    Object.values(v.sessions).every(
      (s) =>
        record(s) &&
        strings(s, ['id', 'topic', 'title', 'mode', 'href', 'updatedAt']) &&
        s.href.startsWith('/') &&
        Number.isFinite(s.position) &&
        s.position >= 0 &&
        Number.isFinite(s.total) &&
        s.total >= 0,
    ) &&
    Object.values(v.items).every(
      (i) =>
        record(i) &&
        strings(i, ['id', 'topic', 'lessonId', 'label', 'href', 'due', 'updatedAt']) &&
        i.href.startsWith('/') &&
        (i.correct === null || typeof i.correct === 'boolean') &&
        Number.isFinite(i.streak),
    ) &&
    Object.values(v.lessons).every(
      (l) =>
        record(l) &&
        strings(l, ['id', 'updatedAt']) &&
        typeof l.exposed === 'boolean' &&
        (l.title === undefined || typeof l.title === 'string') &&
        (l.answers === undefined ||
          (record(l.answers) && Object.values(l.answers).every((v) => typeof v === 'boolean'))) &&
        (l.accuracy === undefined || (Number.isFinite(l.accuracy) && l.accuracy >= 0 && l.accuracy <= 1)),
    ) &&
    Object.values(v.days).every(
      (d) =>
        record(d) &&
        Number.isFinite(d.seconds) &&
        d.seconds >= 0 &&
        Array.isArray(d.learned) &&
        d.learned.every((id: unknown) => typeof id === 'string') &&
        Array.isArray(d.reviewed) &&
        d.reviewed.every((id: unknown) => typeof id === 'string') &&
        (d.lessons === undefined ||
          (Array.isArray(d.lessons) && d.lessons.every((id: unknown) => typeof id === 'string'))),
    )
  );
}
export function dayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function readStudy(): StudyData {
  if (typeof window === 'undefined') return emptyStudy();
  try {
    const value = JSON.parse(learnerStorage.getItem(STUDY_KEY) || 'null');
    if (!validStudy(value)) return emptyStudy();
    return {
      ...emptyStudy(),
      ...value,
      sessions: value.sessions || {},
      items: value.items || {},
      lessons: value.lessons || {},
      days: value.days || {},
    };
  } catch {
    return emptyStudy();
  }
}
export function updateStudy(change: (data: StudyData) => void) {
  if (typeof window === 'undefined') return;
  try {
    // Preserve malformed original data; never silently replace it.
    const raw = learnerStorage.getItem(STUDY_KEY);
    const data: unknown = raw === null ? emptyStudy() : JSON.parse(raw);
    if (!validStudy(data)) throw new Error('Unsupported study data');
    change(data);
    learnerStorage.setItem(STUDY_KEY, JSON.stringify(data));
    window.dispatchEvent(new Event('study-updated'));
  } catch {
    window.dispatchEvent(new Event('study-storage-error'));
  }
}
export function saveStudySession(session: Omit<StudySession, 'updatedAt'>) {
  if (!session.total || session.mode === 'list') return;
  updateStudy((data) => {
    data.sessions[session.id] = { ...session, engaged: true, updatedAt: new Date().toISOString() };
  });
}

// Old Tango links used chapter/unit and two listening modes. Keep bookmarks and
// review targets working without creating a second set of dictation exercises.
export function tangoDictationHref(section: string, target = '') {
  return '/learn/tango?lesson=' + encodeURIComponent(section) + '&mode=dictation' +
    (target ? '&review=1&target=' + encodeURIComponent(target) : '');
}

function tangoReview(item: StudyItem): StudyItem {
  const lesson = /^tango:(\d+):(\d+)$/.exec(item.lessonId);
  if (!lesson || !item.id.startsWith('tango:') || item.id.startsWith('tango:word:')) return item;
  const section = lesson[1] + '-' + lesson[2];
  const target = item.id.slice(6).replace(/:(word|example)$/, '');
  return {
    ...item, id: 'tango:word:' + target, lessonId: 'tango:' + section,
    label: item.label.replace(/ · (Câu ví dụ|Từ vựng)$/, ''),
    href: tangoDictationHref(section, target),
  };
}

// Normalize for display only. Keep the original attempts and history intact.
export function reviewItems(legacy: StudyItem[], current: StudyItem[]) {
  const merged = new Map<string, StudyItem>();
  for (const raw of [...legacy, ...current]) {
    const item = tangoReview(raw);
    const previous = merged.get(item.id);
    if (!previous || item.updatedAt >= previous.updatedAt) merged.set(item.id, item);
  }
  return Array.from(merged.values());
}

// Only promote deliberate work. Older sessions never had an engagement flag.
export function resumable(data: StudyData, cardCount: number, activeExamIds: string[]) {
  const sessions = new Map(Object.entries(data.sessions));
  for (const s of Object.values(data.sessions)) {
    const legacy = /^tango:(\d+):(\d+):(word|example)(?::(.+))?$/.exec(s.id);
    if (!legacy) continue;
    sessions.delete(s.id);
    const section = legacy[1] + '-' + legacy[2];
    const wrongOnly = legacy[4] === 'wrong';
    const target = wrongOnly ? '' : legacy[4] || '';
    const id = 'tango:' + section + ':dictation' + (target ? ':' + target + ':review' : wrongOnly ? ':review' : '');
    // Never resurrect an old drill over an actual dictation session.
    if (data.sessions[id] || s.finished || !s.total || !(s.engaged || s.position > 0)) continue;
    const newer = sessions.get(id);
    if (!newer || s.updatedAt > newer.updatedAt) {
      const href = tangoDictationHref(section, target) + (wrongOnly ? '&review=1&wrong=1' : '');
      sessions.set(id, { ...s, id, mode: 'dictation', position: 0, engaged: true, href });
    }
  }
  return Array.from(sessions.values())
    .filter((s) => {
      if (s.finished || !s.total || s.mode === 'list') return false;
      if (s.id === 'personal:flashcards' && !cardCount) return false;
      if (s.id.startsWith('exam:')) return activeExamIds.includes(s.id);
      if (s.id.endsWith(':review') && !s.engaged) {
        const lesson = s.id.split(':').slice(0, 2).join(':');
        if (!Object.values(data.items).some((i) => i.lessonId === lesson && needsReview(i))) return false;
      }
      return s.engaged || s.position > 0;
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

type Result = Omit<StudyItem, 'due' | 'streak' | 'updatedAt'>;
export function recordStudyItems(items: Result[], scheduledDue?: string) {
  if (!items.length) return;
  updateStudy((data) => {
    const now = new Date();
    const day = (data.days[dayKey(now)] ||= { seconds: 0, learned: [], reviewed: [] });
    for (const item of items) {
      const old = data.items[item.id];
      const streak = item.correct === true ? (old?.streak || 0) + 1 : 0;
      const due = new Date(now);
      due.setDate(due.getDate() + (streak ? 2 ** Math.min(streak, 4) : 0));
      const mistakes = (old?.mistakes ?? (old?.correct === false ? 1 : 0)) + Number(item.correct === false);
      data.items[item.id] = {
        flashcard: old?.flashcard,
        ...item,
        mistakes,
        streak,
        due: item.flashcard?.dueDate || scheduledDue || dayKey(due),
        updatedAt: item.flashcard?.lastReviewed || now.toISOString(),
      };
      const list = old || item.id.startsWith('card:') ? day.reviewed : day.learned;
      if (!list.includes(item.id)) list.push(item.id);
    }
  });
}
export function recordStudyItem(item: Result, scheduledDue?: string) {
  recordStudyItems([item], scheduledDue);
}

export type CheckedEntry = { entryId: string; correct: boolean };
// Repeated prompts test different contexts. Require all of them for this word.
export function evidence(results: CheckedEntry[]) {
  const words: Record<string, boolean> = Object.create(null);
  for (const r of results) words[r.entryId] = (words[r.entryId] ?? true) && r.correct;
  return words;
}
export function passedQuiz(lesson?: StudyLesson) {
  return !!lesson?.passed || (lesson?.coverage === 1 && (lesson.accuracy ?? 0) >= MASTERY_THRESHOLD);
}
export function unlockedCount(data: StudyData, keys: string[]) {
  const firstPending = keys.findIndex(key => !passedQuiz(data.lessons[key]));
  return firstPending === -1 ? keys.length : firstPending + 1;
}
// Apply the same gate to resume links, including links saved before courses were sequenced.
export function canResume(data: StudyData, catalog: Catalog | undefined, id: string) {
  const [course, chapter, unit] = id.split(':');
  const order = catalog?.find(c => c.id === course)?.sequence;
  if (!order) return true;
  if (!chapter) return false;
  const section = course === 'tango' && !chapter.includes('-') ? chapter + '-' + unit : chapter;
  const index = order.indexOf(section);
  return index >= 0 && index < unlockedCount(data, order.map(s => course + ':' + s));
}
export function recordLesson(
  id: string,
  results?: CheckedEntry[],
  total?: number,
  retest = false,
  title?: string,
) {
  updateStudy((data) => {
    const date = new Date();
    const now = date.toISOString();
    const day: StudyDay = (data.days[dayKey(date)] ||= { seconds: 0, learned: [], reviewed: [] });
    const lessons = (day.lessons ||= []);
    if (!lessons.includes(id)) lessons.push(id);
    const previous = data.lessons[id];
    const lesson: StudyLesson = {
      ...previous,
      id,
      title: title || previous?.title,
      exposed: true,
      updatedAt: now,
    };
    if (results?.length && total) {
      const checked = evidence(results);
      const ids = Object.keys(checked);
      if (ids.length === total && !retest) {
        lesson.answers = checked;
        lesson.coverage = 1;
        lesson.questions = results.length;
        lesson.score = results.filter((r) => r.correct).length;
      } else if (
        retest &&
        previous?.answers &&
        Object.keys(previous.answers).length === total &&
        ids.every((key) => Object.prototype.hasOwnProperty.call(previous.answers, key))
      ) {
        // Only a graded retest can revise specific words. Keep original quiz score.
        lesson.answers = { ...previous.answers, ...checked };
      }
      if (lesson.answers && lesson.answers !== previous?.answers) {
        const values = Object.values(lesson.answers);
        lesson.accuracy = values.filter(Boolean).length / values.length;
        // Review may lower the new score but never revoke an earned unlock.
        lesson.passed = passedQuiz(previous) || passedQuiz(lesson);
        lesson.assessedAt = now;
      }
    }
    data.lessons[id] = lesson;
  });
}
export function lessonStatus(data: StudyData, id: string, legacyCompleted = false) {
  const l = data.lessons[id];
  const failed = Object.values(data.items).some(
    (i) =>
      i.lessonId === id &&
      i.correct === false &&
      (l?.accuracy === undefined || i.updatedAt > (l.assessedAt || l.updatedAt)),
  );
  if (failed || (l?.accuracy !== undefined && l.accuracy < MASTERY_THRESHOLD)) return 'Cần ôn';
  if (l?.accuracy !== undefined && l.accuracy >= MASTERY_THRESHOLD && l.coverage === 1) return 'Đã nắm';
  if (l?.exposed || legacyCompleted) return 'Đã học';
  if (
    Object.values(data.sessions).some(
      (s) => s.id.startsWith(id + ':') && s.total && s.mode !== 'list' && (s.engaged || s.position),
    )
  )
    return 'Đang học';
  return 'Chưa học';
}
export function needsReview(item: StudyItem, today = dayKey()) {
  if (item.flashcard && (item.correct === true || item.flashcard.lastReviewed === item.updatedAt))
    return item.flashcard.dueAt ? item.flashcard.dueAt <= Date.now() : item.flashcard.dueDate <= today;
  return item.correct !== true || item.due <= today;
}
export function retests(data: StudyData) {
  return Object.values(data.lessons).filter(
    (l) =>
      l.id.startsWith('ono:') &&
      lessonStatus(data, l.id) === 'Cần ôn' &&
      !Object.values(data.items).some((i) => i.lessonId === l.id && needsReview(i)),
  );
}

export type Goals = { minutes: number; items: number; days: number };
export function isStudyDay(day?: StudyDay) {
  return !!day && (day.seconds > 0 || !!day.learned.length || !!day.reviewed.length || !!day.lessons?.length);
}
export function studiedCount(day?: StudyDay) {
  return day ? new Set([...day.learned, ...day.reviewed]).size : 0;
}
export function studyPlan(data: StudyData, date = new Date()) {
  const today = dayKey(date);
  const offset = (n: number) => {
    const next = new Date(date);
    next.setDate(next.getDate() + n);
    return dayKey(next);
  };
  const active = (key: string) => isStudyDay(data.days[key]);
  const monday = -((date.getDay() + 6) % 7);
  const week = Array.from({ length: 7 }, (_, i) => offset(monday + i));
  let streak = 0;
  const start = active(today) ? 0 : 1;
  while (active(offset(-streak - start))) streak++;
  const d = data.days[today];
  const count = studiedCount(d);
  const g = data.goals;
  const goals: Goals =
    g && [g.days, g.minutes, g.items].every((n) => Number.isInteger(n) && n > 0) && g.days <= 7
      ? g
      : { minutes: 15, items: 10, days: 5 };
  return {
    goals,
    count,
    minutes: Math.floor((d?.seconds || 0) / 60),
    streak,
    week,
    today,
    activeDays: week.filter(active),
    hasHistory: Object.keys(data.days).some(active),
  };
}
