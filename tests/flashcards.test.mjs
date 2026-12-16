import { test, describe, beforeEach } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
const localStorage = {
  getItem: (key) => store.get(key) || null,
  setItem: (key, val) => store.set(key, String(val)),
  removeItem: (key) => store.delete(key),
  clear: () => store.clear(),
};

import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import vm from 'node:vm';

const source = await readFile(new URL('../lib/storage.ts', import.meta.url),'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions:{module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2020},
}).outputText;
const api = {};
vm.runInNewContext(compiled, {
  exports: api, window: {}, Date,
  require: path => {
    assert.equal(path, '@/lib/learnerStorage');
    return { learnerStorage: localStorage };
  },
});
const { getAllFlashcards, saveFlashcard, getFlashcardFolders, isFlashcardSaved, clearAllFlashcards,
  clearFlashcardsByExam, toggleFlashcard, isCardDueToday, getFlashcardSRSStats, reviewFlashcard,
  calculateNextReview, intervalLabel } = api;

describe("Hệ Thống Flashcard Theo Thư Mục Đề Thi (lib/storage.ts)", () => {
  beforeEach(() => {
    store.clear();
  });

  test("1. Khởi tạo Flashcard ban đầu là rỗng (đã xóa dữ liệu cũ)", () => {
    const cards = getAllFlashcards();
    assert.equal(cards.length, 0);
  });

  test("2. Thêm từ vựng vào Flashcard kèm thông tin đề thi", () => {
    const saved = saveFlashcard({
      word: "消費",
      reading: "しょうひ",
      meaning: "tiêu thụ",
      sinoVietnamese: "TIÊU PHÍ",
      examId: "n3-best-moshi-01",
      examTitle: "ベスト模試 N3 — Đề 1",
      questionId: "voc-002",
    });

    assert.strictEqual(saved.word, "消費");
    assert.strictEqual(saved.examTitle, "ベスト模試 N3 — Đề 1");

    const cards = getAllFlashcards();
    assert.strictEqual(cards.length, 1);
    assert.strictEqual(isFlashcardSaved("消費", "n3-best-moshi-01"), true);
  });

  test("3. Phân chia Folder theo từng file đề làm bài", () => {
    // Thêm từ vào Đề 1
    saveFlashcard({
      word: "消費",
      reading: "しょうひ",
      meaning: "tiêu thụ",
      examId: "n3-best-moshi-01",
      examTitle: "ベスト模試 N3 — Đề 1",
    });
    saveFlashcard({
      word: "緑",
      reading: "みどり",
      meaning: "màu xanh lá",
      examId: "n3-best-moshi-01",
      examTitle: "ベスト模試 N3 — Đề 1",
    });

    // Thêm từ vào Đề Đọc Kanji 50
    saveFlashcard({
      word: "坂",
      reading: "さか",
      meaning: "dốc",
      examId: "n3-kanji-reading-50",
      examTitle: "Đề Thi Thực Chiến Chữ Hán - 50 Câu Đọc Kanji",
    });

    const folders = getFlashcardFolders();
    assert.strictEqual(folders.length, 2);

    const folder1 = folders.find((f) => f.examId === "n3-best-moshi-01");
    assert.ok(folder1);
    assert.strictEqual(folder1.count, 2);
    assert.strictEqual(folder1.examTitle, "ベスト模試 N3 — Đề 1");

    const folder2 = folders.find((f) => f.examId === "n3-kanji-reading-50");
    assert.ok(folder2);
    assert.strictEqual(folder2.count, 1);
  });

  test("4. Toggle Flashcard: Bấm thêm lần 1 lưu, bấm lần 2 gỡ bỏ", () => {
    const cardData = {
      word: "完成",
      reading: "かんせい",
      meaning: "hoàn thành",
      examId: "n3-best-moshi-01",
      examTitle: "ベスト模試 N3 — Đề 1",
    };

    const added = toggleFlashcard(cardData);
    assert.strictEqual(added, true);
    assert.strictEqual(isFlashcardSaved("完成", "n3-best-moshi-01"), true);

    const removed = toggleFlashcard(cardData);
    assert.strictEqual(removed, false);
    assert.strictEqual(isFlashcardSaved("完成", "n3-best-moshi-01"), false);
  });

  test("5. Xóa từ vựng theo Folder đề thi (clearFlashcardsByExam)", () => {
    saveFlashcard({
      word: "消費",
      reading: "しょうひ",
      meaning: "tiêu thụ",
      examId: "n3-best-moshi-01",
      examTitle: "ベスト模試 N3 — Đề 1",
    });
    saveFlashcard({
      word: "坂",
      reading: "さか",
      meaning: "dốc",
      examId: "n3-kanji-reading-50",
      examTitle: "Đề Thi Thực Chiến Chữ Hán - 50 Câu Đọc Kanji",
    });

    clearFlashcardsByExam("n3-best-moshi-01");

    const remaining = getAllFlashcards();
    assert.strictEqual(remaining.length, 1);
    assert.strictEqual(remaining[0].word, "坂");
  });

  test("6. Xóa toàn bộ dữ liệu Flashcard (clearAllFlashcards)", () => {
    saveFlashcard({
      word: "消費",
      reading: "しょうひ",
      meaning: "tiêu thụ",
      examId: "n3-best-moshi-01",
      examTitle: "ベスト模試 N3 — Đề 1",
    });

    clearAllFlashcards();
    assert.equal(getAllFlashcards().length, 0);
  });

  test("7. Thẻ mới tạo có đầy đủ siêu dữ liệu SRS Anki mặc định", () => {
    const card = saveFlashcard({
      word: "消費期限",
      reading: "しょうひきげん",
      meaning: "hạn sử dụng",
      examId: "n3-best-moshi-01",
      examTitle: "ベスト模試 N3 — Đề 1",
    });

    assert.strictEqual(card.interval, 0);
    assert.strictEqual(card.repetitions, 0);
    assert.strictEqual(card.easeFactor, 2.5);
    assert.strictEqual(card.state, "new");
    assert.strictEqual(typeof card.dueDate, "string");
    assert.strictEqual(isCardDueToday(card), true);
  });

  test('First learning step, next step and graduation use the same interval previews', () => {
    const start = new Date(2026, 10, 7, 23, 59, 30);
    for (const [rating,label] of Object.entries({again:'1 phút',hard:'6 phút',good:'10 phút',easy:'4 ngày'})) {
      const next = calculateNextReview({},rating,start);
      assert.equal(intervalLabel(next),label);
      assert.equal(next.easeFactor,2.5);
      if (rating === 'easy') assert.equal(next.dueDate,'2026-11-11');
      else assert.equal(next.dueDate,'2026-11-08');
    }
    const again = calculateNextReview({},'again',start);
    assert.equal(again.dueAt,start.getTime()+60000);
    const step = calculateNextReview(again,'good',new Date(again.dueAt));
    assert.equal(step.dueAt,again.dueAt+600000);
    assert.equal(intervalLabel(calculateNextReview(step,'hard',start)),'10 phút');
    const graduate = calculateNextReview(step,'good',new Date(step.dueAt));
    assert.equal(graduate.dueDate,'2026-11-09');
    assert.equal(graduate.dueAt,undefined);
    assert.equal(graduate.interval,1);
    assert.equal(graduate.state,'review');
  });

  test('Review intervals grow, repeated lapses in learning do not penalize ease twice', () => {
    const start = new Date(2026,10,7,12);
    const old = {interval:12,repetitions:3,easeFactor:2.5,state:'review',dueDate:'2026-11-07'};
    const [again,hard,good,easy] = ['again','hard','good','easy'].map(r=>calculateNextReview(old,r,start));
    assert.equal(again.dueAt,start.getTime()+60000);
    assert.equal(again.easeFactor,2.3);
    assert.equal(calculateNextReview(again,'again',start).easeFactor,2.3);
    assert.equal(calculateNextReview({...old,easeFactor:1.3},'again',start).easeFactor,1.3);
    assert.deepEqual([hard.interval,good.interval,easy.interval],[14,30,39]);
    assert.equal(easy.state,'mastered');
    assert.equal(easy.dueDate,'2026-12-16');
  });

  test('Due times and examples survive reload and re-saving a card, isolated by folder', () => {
    const input = {word:'森',examId:'a',example:'森を歩く。',exampleVi:'Đi bộ trong rừng.'};
    const first = saveFlashcard(input);
    saveFlashcard({...input,examId:'b'});
    const updated = reviewFlashcard(first.id,'again');
    saveFlashcard({word:'森',examId:'a'});
    const cards = getAllFlashcards();
    const restored = cards.find(c=>c.id===first.id);
    assert.equal(restored.dueAt,updated.dueAt);
    assert.equal(restored.exampleVi,input.exampleVi);
    assert.equal(isCardDueToday(restored),false);
    assert.equal(isCardDueToday({...restored,dueAt:Date.now()}),true);
    const stats = getFlashcardSRSStats(cards);
    assert.equal(stats.learning,1);
    assert.equal(stats.newCards,1);
    assert.equal(stats.dueToday,1);
    const next = reviewFlashcard(first.id,'easy');
    assert.equal(next.dueAt,undefined);
    assert.equal(next.interval,4);
    assert.equal(getAllFlashcards().find(c=>c.id===first.id).step,undefined);
  });
});
