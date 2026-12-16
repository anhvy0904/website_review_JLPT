import { learnerStorage } from '@/lib/learnerStorage';
import { ExamAttempt, ExamSurvey, QuestionReport } from "./types";

const ATTEMPTS_KEY = "jlptn3:v1:attempts";
const SURVEYS_KEY = "jlptn3:v1:surveys";
const BOOKMARKS_KEY = "jlptn3:v1:bookmarks";
const REPORTS_KEY = "jlptn3:v1:question_reports";
const FLASHCARDS_LIST_KEY = "jlptn3:v1:flashcards_list";
const FLASHCARDS_PROGRESS_KEY = "jlptn3:v1:flashcards_progress";

export type FlashcardRating = "again" | "hard" | "good" | "easy";
export type FlashcardState = "new" | "learning" | "review" | "mastered";

export interface FlashcardItem {
  id: string;
  word: string;
  reading: string;
  meaning: string;
  sinoVietnamese?: string;
  example?: string;
  exampleVi?: string;
  examId?: string;
  examTitle: string;
  questionId?: string;
  addedAt: string;
  // SRS Anki (SM-2) Fields:
  interval: number; // Khoảng thời gian lặp lại tính bằng ngày (0 với thẻ mới)
  repetitions: number; // Số lần ôn liên tiếp thành công
  easeFactor: number; // Hệ số dễ SM-2 (mặc định 2.5, tối thiểu 1.3)
  dueDate: string; // Ngày đến hạn ôn tiếp theo định dạng 'YYYY-MM-DD'
  dueAt?: number;
  step?: 0 | 1;
  lastReviewed: string | null; // ISO string ngày giờ ôn gần nhất
  state: FlashcardState; // "new" | "learning" | "review" | "mastered"
}

function isLocalStorageAvailable(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const testKey = "__jlpt_storage_test__";
    learnerStorage.setItem(testKey, "1");
    learnerStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

export function getAllAttempts(): ExamAttempt[] {
  if (!isLocalStorageAvailable()) return [];
  try {
    const raw = learnerStorage.getItem(ATTEMPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error("Lỗi khi đọc attempts từ localStorage:", err);
    return [];
  }
}

export function getAttempt(attemptId: string): ExamAttempt | null {
  const attempts = getAllAttempts();
  return attempts.find((a) => a.attemptId === attemptId) || null;
}

export function getActiveAttempt(examId: string, mode?: ExamAttempt["mode"]): ExamAttempt | null {
  const attempts = getAllAttempts();
  return attempts.find((a) => a.examId === examId && a.status === "in_progress" && (!mode || a.mode === mode)) || null;
}

export function saveAttempt(attempt: ExamAttempt): void {
  if (!isLocalStorageAvailable()) return;
  try {
    const attempts = getAllAttempts();
    const index = attempts.findIndex((a) => a.attemptId === attempt.attemptId);

    if (index >= 0) {
      attempts[index] = attempt;
    } else {
      attempts.unshift(attempt);
    }

    learnerStorage.setItem(ATTEMPTS_KEY, JSON.stringify(attempts));
  } catch (err) {
    console.error("Lỗi khi lưu attempt vào localStorage:", err);
  }
}

export function deleteAttempt(attemptId: string): void {
  if (!isLocalStorageAvailable()) return;
  try {
    const attempts = getAllAttempts().filter((a) => a.attemptId !== attemptId);
    learnerStorage.setItem(ATTEMPTS_KEY, JSON.stringify(attempts));
  } catch (err) {
    console.error("Lỗi khi xóa attempt:", err);
  }
}

// SURVEY STORAGE
export function getAllSurveys(): ExamSurvey[] {
  if (!isLocalStorageAvailable()) return [];
  try {
    const raw = learnerStorage.getItem(SURVEYS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getSurvey(attemptId: string): ExamSurvey | null {
  const surveys = getAllSurveys();
  return surveys.find((s) => s.attemptId === attemptId) || null;
}

export function saveSurvey(survey: ExamSurvey): void {
  if (!isLocalStorageAvailable()) return;
  try {
    const surveys = getAllSurveys();
    const index = surveys.findIndex((s) => s.attemptId === survey.attemptId);
    if (index >= 0) {
      surveys[index] = survey;
    } else {
      surveys.unshift(survey);
    }
    learnerStorage.setItem(SURVEYS_KEY, JSON.stringify(surveys));
  } catch (err) {
    console.error("Lỗi khi lưu survey:", err);
  }
}

// BOOKMARKS STORAGE
export function getBookmarkedQuestions(): string[] {
  if (!isLocalStorageAvailable()) return [];
  try {
    const raw = learnerStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function toggleBookmarkQuestion(questionId: string): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    const bookmarks = new Set(getBookmarkedQuestions());
    let isBookmarked = false;
    if (bookmarks.has(questionId)) {
      bookmarks.delete(questionId);
      isBookmarked = false;
    } else {
      bookmarks.add(questionId);
      isBookmarked = true;
    }
    learnerStorage.setItem(BOOKMARKS_KEY, JSON.stringify(Array.from(bookmarks)));
    return isBookmarked;
  } catch {
    return false;
  }
}

// QUESTION REPORTS
export function getAllQuestionReports(): (QuestionReport & { createdAt: string })[] {
  if (!isLocalStorageAvailable()) return [];
  try {
    const raw = learnerStorage.getItem(REPORTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveQuestionReport(report: QuestionReport): void {
  if (!isLocalStorageAvailable()) return;
  try {
    const reports = getAllQuestionReports();
    reports.unshift({
      ...report,
      createdAt: new Date().toISOString(),
    });
    learnerStorage.setItem(REPORTS_KEY, JSON.stringify(reports));
  } catch (err) {
    console.error("Lỗi khi lưu report:", err);
  }
}

// ==========================================
// FLASHCARDS & ANKI-STYLE SRS (SM-2) STORAGE
// ==========================================

export function getTodayDateString(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysToDate(dateStr: string, days: number): string {
  try {
    const parts = dateStr.split("-").map(Number);
    const target = new Date(parts[0], parts[1] - 1, parts[2]);
    target.setDate(target.getDate() + Math.max(1, days));
    return getTodayDateString(target);
  } catch {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + Math.max(1, days));
    return getTodayDateString(fallback);
  }
}

export function isCardDueToday(card: FlashcardItem, todayStr: string = getTodayDateString()): boolean {
  if (card.dueAt) return card.dueAt <= Date.now();
  if (!card.dueDate) return true;
  return card.dueDate <= todayStr || card.state === "new";
}

export function normalizeFlashcardItem(card: Partial<FlashcardItem>): FlashcardItem {
  const today = getTodayDateString();
  const repetitions = typeof card.repetitions === "number" ? card.repetitions : 0;
  const interval = typeof card.interval === "number" ? card.interval : 0;
  const easeFactor = typeof card.easeFactor === "number" ? Math.max(1.3, card.easeFactor) : 2.5;

  let state: FlashcardState = card.state || "new";
  if (!card.state) {
    if (interval >= 21) {
      state = "mastered";
    } else if (repetitions > 0) {
      state = "review";
    } else {
      state = "new";
    }
  }

  return {
    id: card.id || `${card.examId || "general"}_${card.word || "item"}_${Date.now()}`,
    word: card.word || "",
    reading: card.reading || "",
    meaning: card.meaning || "",
    sinoVietnamese: card.sinoVietnamese,
    example: card.example,
    exampleVi: card.exampleVi,
    examId: card.examId,
    examTitle: card.examTitle || "Từ vựng chung",
    questionId: card.questionId,
    addedAt: card.addedAt || new Date().toISOString(),
    interval,
    repetitions,
    easeFactor,
    dueDate: card.dueDate || today,
    dueAt: card.dueAt,
    step: card.step,
    lastReviewed: card.lastReviewed || null,
    state,
  };
}

export type ReviewCalculationResult = Pick<FlashcardItem,
  'interval' | 'repetitions' | 'easeFactor' | 'dueDate' | 'state' | 'dueAt' | 'step'
> & { lastReviewed: string };

// Anki-style SM-2 with learning steps of 1m and 10m. Only graduated cards change ease.
// Minute steps are absolute instants, day intervals use the learner's local calendar.
export function calculateNextReview(
  card: Partial<Omit<ReviewCalculationResult, 'lastReviewed'>>,
  rating: FlashcardRating,
  now = new Date(),
): ReviewCalculationResult {
  const today = getTodayDateString(now);
  const lastReviewed = now.toISOString();
  const previous = card.interval || 0;
  const review = previous > 0 && card.state !== 'new';
  let easeFactor = Math.max(1.3, card.easeFactor ?? 2.5);
  if (review) {
    const change = { again: -.2, hard: -.15, good: 0, easy: .15 }[rating];
    easeFactor = Math.max(1.3, Number((easeFactor + change).toFixed(2)));
  }
  if (rating === 'again' || (!review && rating !== 'easy' && !(rating === 'good' && card.step === 1))) {
    const minutes = rating === 'again' ? 1 : rating === 'hard' && !card.step ? 6 : 10;
    const dueAt = now.getTime() + minutes * 60000;
    return {
      dueAt, dueDate: getTodayDateString(new Date(dueAt)), lastReviewed, easeFactor,
      interval: 0, repetitions: 0, step: minutes === 10 ? 1 : 0, state: 'learning',
    };
  }

  let interval = rating === 'easy' ? 4 : 1;
  if (review) {
    const late = Math.max(0, (Date.parse(today) - Date.parse(card.dueDate || today)) / 86400000) || 0;
    const hard = Math.max(previous + 1, Math.round(previous * 1.2));
    const ease = Math.max(1.3, card.easeFactor ?? 2.5);
    const good = Math.max(hard + 1, Math.round((previous + late / 2) * ease));
    const easy = Math.max(good + 1, Math.round((previous + late) * ease * 1.3));
    interval = Math.min(36500, { hard, good, easy }[rating]);
  }
  return {
    dueAt: undefined, step: undefined, interval, dueDate: addDaysToDate(today, interval),
    lastReviewed, easeFactor, repetitions: (card.repetitions || 0) + 1,
    state: interval >= 21 ? 'mastered' : 'review',
  };
}

export function intervalLabel(card: Pick<FlashcardItem, 'interval' | 'dueAt' | 'lastReviewed'>) {
  if (card.dueAt && card.lastReviewed)
    return Math.round((card.dueAt - Date.parse(card.lastReviewed)) / 60000) + ' phút';
  return card.interval ? card.interval + ' ngày' : 'Thẻ mới';
}

export function getFlashcardSRSStats(cards: FlashcardItem[]): {
  total: number;
  dueToday: number;
  newCards: number;
  learning: number;
  mastered: number;
} {
  const today = getTodayDateString();
  let dueToday = 0;
  let newCards = 0;
  let learning = 0;
  let mastered = 0;

  for (const c of cards) {
    if (c.state === "mastered" || c.interval >= 21) {
      mastered++;
    } else if (c.state === "new") {
      newCards++;
    } else {
      learning++;
    }

    if (isCardDueToday(c, today)) {
      dueToday++;
    }
  }

  return {
    total: cards.length,
    dueToday,
    newCards,
    learning,
    mastered,
  };
}

export function getAllFlashcards(): FlashcardItem[] {
  if (!isLocalStorageAvailable()) return [];
  try {
    const raw = learnerStorage.getItem(FLASHCARDS_LIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => normalizeFlashcardItem(item));
  } catch (err) {
    console.error("Lỗi đọc flashcards:", err);
    return [];
  }
}

export function isFlashcardSaved(word: string, examId?: string): boolean {
  const cards = getAllFlashcards();
  if (examId) {
    return cards.some((c) => c.word === word && c.examId === examId);
  }
  return cards.some((c) => c.word === word);
}

export function saveFlashcard(
  card: Omit<FlashcardItem, "id" | "addedAt" | "interval" | "repetitions" | "easeFactor" | "dueDate" | "lastReviewed" | "state"> &
    Partial<FlashcardItem>
): FlashcardItem {
  const cards = getAllFlashcards();
  const existingIndex = cards.findIndex(
    (c) => c.word === card.word && (card.examId ? c.examId === card.examId : true)
  );

  const today = getTodayDateString();
  const newCard: FlashcardItem = normalizeFlashcardItem({
    ...card,
    id: card.id || `${card.examId || "general"}_${card.word}_${Date.now()}`,
    addedAt: card.addedAt || new Date().toISOString(),
    interval: card.interval ?? 0,
    repetitions: card.repetitions ?? 0,
    easeFactor: card.easeFactor ?? 2.5,
    dueDate: card.dueDate || today,
    lastReviewed: card.lastReviewed || null,
    state: card.state || "new",
  });

  if (existingIndex >= 0) {
    // Saving the same word from another question must not reset its review history.
    const existing = cards[existingIndex];
    cards[existingIndex] = {
      ...existing, ...card, id: existing.id, addedAt: existing.addedAt,
      example: card.example || existing.example,
      exampleVi: card.example ? card.exampleVi : existing.exampleVi,
    };
  } else {
    cards.unshift(newCard);
  }

  if (isLocalStorageAvailable()) {
    learnerStorage.setItem(FLASHCARDS_LIST_KEY, JSON.stringify(cards));
  }

  return existingIndex >= 0 ? cards[existingIndex] : newCard;
}

export function reviewFlashcard(
  wordOrId: string,
  rating: FlashcardRating,
  examId?: string
): FlashcardItem | null {
  if (!isLocalStorageAvailable()) return null;
  const cards = getAllFlashcards();
  const index = cards.findIndex(
    (c) => (c.id === wordOrId || c.word === wordOrId) && (examId ? c.examId === examId : true)
  );

  if (index === -1) return null;

  const card = cards[index];
  const srsResult = calculateNextReview(card, rating);
  const updatedCard: FlashcardItem = {
    ...card,
    ...srsResult,
  };

  cards[index] = updatedCard;
  learnerStorage.setItem(FLASHCARDS_LIST_KEY, JSON.stringify(cards));
  return updatedCard;
}

export function removeFlashcard(word: string, examId?: string): void {
  if (!isLocalStorageAvailable()) return;
  const cards = getAllFlashcards().filter(
    (c) => !(c.word === word && (examId ? c.examId === examId : true))
  );
  learnerStorage.setItem(FLASHCARDS_LIST_KEY, JSON.stringify(cards));
}

export function toggleFlashcard(
  card: Omit<FlashcardItem, "id" | "addedAt" | "interval" | "repetitions" | "easeFactor" | "dueDate" | "lastReviewed" | "state"> &
    Partial<FlashcardItem>
): boolean {
  if (isFlashcardSaved(card.word, card.examId)) {
    removeFlashcard(card.word, card.examId);
    return false;
  } else {
    saveFlashcard(card);
    return true;
  }
}

export function clearAllFlashcards(): void {
  if (!isLocalStorageAvailable()) return;
  learnerStorage.removeItem(FLASHCARDS_LIST_KEY);
  learnerStorage.removeItem(FLASHCARDS_PROGRESS_KEY);
}

export function clearFlashcardsByExam(examId: string): void {
  if (!isLocalStorageAvailable()) return;
  const cards = getAllFlashcards().filter((c) => c.examId !== examId);
  learnerStorage.setItem(FLASHCARDS_LIST_KEY, JSON.stringify(cards));
}

export function getFlashcardFolders(): { examId: string; examTitle: string; count: number }[] {
  const cards = getAllFlashcards();
  const folderMap = new Map<string, { examId: string; examTitle: string; count: number }>();

  for (const card of cards) {
    const key = card.examId || "general";
    const existing = folderMap.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      folderMap.set(key, {
        examId: key,
        examTitle: card.examTitle || "Từ vựng chung",
        count: 1,
      });
    }
  }

  return Array.from(folderMap.values());
}

export function getFlashcardsProgress(): { starred: string[]; mastered: string[] } {
  if (!isLocalStorageAvailable()) return { starred: [], mastered: [] };
  try {
    const raw = learnerStorage.getItem(FLASHCARDS_PROGRESS_KEY);
    if (!raw) return { starred: [], mastered: [] };
    const parsed = JSON.parse(raw);
    return {
      starred: Array.isArray(parsed.starred) ? parsed.starred : [],
      mastered: Array.isArray(parsed.mastered) ? parsed.mastered : [],
    };
  } catch {
    return { starred: [], mastered: [] };
  }
}

export function saveFlashcardsProgress(progress: { starred: string[]; mastered: string[] }): void {
  if (!isLocalStorageAvailable()) return;
  learnerStorage.setItem(FLASHCARDS_PROGRESS_KEY, JSON.stringify(progress));
}

// BACKUP & RESTORE
export interface BackupData {
  version: "1.0.0";
  exportedAt: string;
  attempts: ExamAttempt[];
  surveys: ExamSurvey[];
  bookmarks: string[];
  reports?: (QuestionReport & { createdAt: string })[];
  flashcards?: FlashcardItem[];
  flashcardsProgress?: { starred: string[]; mastered: string[] };
}

export function exportUserData(): string {
  const backup: BackupData = {
    version: "1.0.0",
    exportedAt: new Date().toISOString(),
    attempts: getAllAttempts(),
    surveys: getAllSurveys(),
    bookmarks: getBookmarkedQuestions(),
    reports: getAllQuestionReports(),
    flashcards: getAllFlashcards(),
    flashcardsProgress: getFlashcardsProgress(),
  };
  return JSON.stringify(backup, null, 2);
}

export function importUserData(jsonString: string): { success: boolean; message: string; count?: number } {
  if (!isLocalStorageAvailable()) {
    return { success: false, message: "Trình duyệt không hỗ trợ localStorage" };
  }
  try {
    const parsed: BackupData = JSON.parse(jsonString);
    if (!parsed || !Array.isArray(parsed.attempts)) {
      return { success: false, message: "Định dạng file sao lưu không hợp lệ" };
    }

    learnerStorage.setItem(ATTEMPTS_KEY, JSON.stringify(parsed.attempts));
    if (Array.isArray(parsed.surveys)) {
      learnerStorage.setItem(SURVEYS_KEY, JSON.stringify(parsed.surveys));
    }
    if (Array.isArray(parsed.bookmarks)) {
      learnerStorage.setItem(BOOKMARKS_KEY, JSON.stringify(parsed.bookmarks));
    }
    if (Array.isArray(parsed.reports)) {
      learnerStorage.setItem(REPORTS_KEY, JSON.stringify(parsed.reports));
    }
    if (Array.isArray(parsed.flashcards)) {
      learnerStorage.setItem(FLASHCARDS_LIST_KEY, JSON.stringify(parsed.flashcards));
    }
    if (parsed.flashcardsProgress) {
      learnerStorage.setItem(FLASHCARDS_PROGRESS_KEY, JSON.stringify(parsed.flashcardsProgress));
    }

    return {
      success: true,
      message: `Đã khôi phục thành công ${parsed.attempts.length} lượt làm bài, ${parsed.surveys?.length || 0} khảo sát, ${parsed.bookmarks?.length || 0} câu đã ghim và ${parsed.flashcards?.length || 0} thẻ flashcard!`,
      count: parsed.attempts.length,
    };
  } catch (err: any) {
    return { success: false, message: `Lỗi đọc dữ liệu: ${err.message}` };
  }
}
