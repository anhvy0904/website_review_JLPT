import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';

const source = await readFile(new URL('../lib/study.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
function setup() {
  const store = new Map();
  const events = [];
  const module = { exports: {} };
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  vm.runInNewContext(compiled, {
    module,
    exports: module.exports,
    require: (path) => {
      assert.equal(path, '@/lib/learnerStorage');
      return { learnerStorage: storage };
    },
    window: { dispatchEvent: (e) => events.push(e.type) },
    Event: class {
      constructor(type) {
        this.type = type;
      }
    },
  });
  return { api: module.exports, store, events, storage };
}
const item = {
  id: 'ono:001',
  topic: 'Tượng hình – tượng thanh',
  lessonId: 'ono:part-1',
  label: 'ぺらぺら',
  href: '/learn/onomatopoeia?lesson=part-1',
  correct: false,
};
test('new learner has no invented activity or mastery', () => {
  const { api } = setup();
  const d = api.readStudy();
  assert.equal(Object.keys(d.days).length, 0);
  assert.equal(api.lessonStatus(d, item.lessonId), 'Chưa học');
});
test('legacy completion is exposure, never proof of mastery', () => {
  const { api } = setup();
  assert.equal(api.lessonStatus(api.readStudy(), item.lessonId, true), 'Đã học');
});
test('40% full assessment needs review; 80% assessment meets threshold', () => {
  const { api } = setup();
  const results = Array.from({ length: 10 }, (_, i) => ({ entryId: String(i), correct: i < 4 }));
  api.recordLesson(item.lessonId, results, 10);
  assert.equal(api.lessonStatus(api.readStudy(), item.lessonId), 'Cần ôn');
  api.recordLesson(
    item.lessonId,
    results.map((r, i) => ({ ...r, correct: i < 8 })),
    10,
  );
  assert.equal(api.lessonStatus(api.readStudy(), item.lessonId), 'Đã nắm');
});
test('partial quiz and repeated IDs cannot create mastery', () => {
  const { api } = setup();
  api.recordLesson(
    item.lessonId,
    Array.from({ length: 10 }, () => ({ entryId: 'one', correct: true })),
    10,
  );
  assert.equal(api.lessonStatus(api.readStudy(), item.lessonId), 'Đã học');
});
test('partial review cannot erase a previous full assessment', () => {
  const { api } = setup();
  api.recordLesson(
    item.lessonId,
    [
      { entryId: 'a', correct: true },
      { entryId: 'b', correct: false },
    ],
    2,
  );
  api.recordLesson(item.lessonId, [{ entryId: 'b', correct: true }], 2);
  assert.equal(api.readStudy().lessons[item.lessonId].accuracy, 0.5);
});
test('wrong responses enter review; repeated records do not duplicate items', () => {
  const { api } = setup();
  api.recordStudyItem(item);
  api.recordStudyItem(item);
  let d = api.readStudy();
  assert.equal(Object.keys(d.items).length, 1);
  assert.equal(api.needsReview(d.items[item.id]), true);
  api.recordStudyItem({ ...item, correct: true });
  d = api.readStudy();
  assert.equal(api.needsReview(d.items[item.id]), false);
  assert.equal(d.days[api.dayKey()].learned.length, 1);
  assert.equal(d.days[api.dayKey()].reviewed.length, 1);
});
test('multiple topics and modes keep separate sessions with exact resume links', () => {
  const { api } = setup();
  for (const mode of ['flashcards', 'dictation'])
    api.saveStudySession({
      id: 'ono:part-1:' + mode,
      topic: 'Tượng thanh',
      title: 'Bài 1',
      mode,
      href: '/learn/onomatopoeia?lesson=part-1&mode=' + mode,
      position: 7,
      total: 15,
    });
  api.recordStudyItem({ ...item, id: 'tango:1', topic: 'Tango N3' });
  api.recordStudyItem({ ...item, id: 'translation:1', topic: 'Luyện dịch' });
  const d = api.readStudy();
  assert.equal(Object.keys(d.sessions).length, 2);
  assert.equal(d.sessions['ono:part-1:flashcards'].position, 7);
  assert.equal(Object.keys(d.items).length, 2);
});
test('legacy keys remain byte-for-byte unchanged across repeated updates', () => {
  const { api, store } = setup();
  const original = '["part-1"]';
  store.set('jlptn3:v1:onomatopoeia-completed-lessons', original);
  api.recordStudyItem(item);
  api.recordStudyItem(item);
  assert.equal(store.get('jlptn3:v1:onomatopoeia-completed-lessons'), original);
});
test('malformed and unsupported data is preserved, with an error event', () => {
  for (const raw of [
    '{oops',
    '{"version":3}',
    '{"version":2,"sessions":[],"items":{},"lessons":{},"days":{}}',
  ]) {
    const { api, store, events } = setup();
    store.set(api.STUDY_KEY, raw);
    api.recordStudyItem(item);
    assert.equal(store.get(api.STUDY_KEY), raw);
    assert.ok(events.includes('study-storage-error'));
    assert.equal(Object.keys(api.readStudy().items).length, 0);
  }
});
test('storage quota failure reports an error without claiming saved progress', () => {
  const { api, events, storage } = setup();
  storage.setItem = () => {
    throw new Error('quota');
  };
  api.recordStudyItem(item);
  assert.ok(events.includes('study-storage-error'));
  assert.equal(Object.keys(api.readStudy().items).length, 0);
});
test('existing flashcard scheduler due dates are retained', () => {
  const { api } = setup();
  api.recordStudyItem({ ...item, correct: true }, '2030-01-01');
  assert.equal(api.readStudy().items[item.id].due, '2030-01-01');
});

test('a 4/5 quiz with one failed repeated context gives 3/4 words until graded again', () => {
  const { api } = setup();
  const results = ['a', 'b', '001', '001', 'c'].map((entryId, i) => ({ entryId, correct: i !== 2 }));
  api.recordStudyItem(item);
  api.recordLesson(item.lessonId, results, 4);
  let data = api.readStudy();
  assert.equal(data.lessons[item.lessonId].accuracy, 0.75);
  assert.equal(api.lessonStatus(data, item.lessonId), 'Cần ôn');
  assert.equal(api.retests(data).length, 0);
  api.recordStudyItem({ ...item, correct: true });
  api.recordLesson(item.lessonId);
  assert.equal(api.retests(api.readStudy()).length, 1);
  api.recordLesson(
    item.lessonId,
    [
      { entryId: '001', correct: true },
      { entryId: '001', correct: true },
    ],
    4,
    true,
  );
  data = api.readStudy();
  assert.equal(data.lessons[item.lessonId].accuracy, 1);
  assert.equal(data.lessons[item.lessonId].score, 4);
  assert.equal(data.lessons[item.lessonId].questions, 5);
  assert.equal(api.lessonStatus(data, item.lessonId), 'Đã nắm');
  assert.equal(api.retests(data).length, 0);
});
test('a targeted review by itself never creates a complete assessment', () => {
  const { api } = setup();
  api.recordLesson(item.lessonId, [{ entryId: '001', correct: true }], 1, true);
  assert.equal(api.lessonStatus(api.readStudy(), item.lessonId), 'Đã học');
});
test('reading, obsolete empty sessions and finished exams cannot replace the last task', () => {
  const { api } = setup();
  const session = {
    id: 'ono:part-1:quiz',
    topic: 'Từ',
    title: 'Bài 1',
    mode: 'quiz',
    href: '/learn',
    position: 0,
    total: 5,
  };
  api.saveStudySession(session);
  api.saveStudySession({ ...session, id: 'list', mode: 'list' });
  api.saveStudySession({ ...session, id: 'empty', total: 0 });
  api.saveStudySession({ ...session, id: 'exam:done' });
  const data = api.readStudy();
  data.sessions.old = { ...session, id: 'old', updatedAt: '2026-01-01' };
  assert.equal(api.resumable(data, 0, []).length, 1);
  assert.equal(api.resumable(data, 0, [])[0].id, session.id);
  assert.equal(api.resumable(data, 0, ['exam:done']).length, 2);
});
test('week starts Monday, streak survives midnight, repeated reviews count once', () => {
  const { api } = setup();
  const d = api.emptyStudy();
  d.goals = { minutes: 20, items: 5, days: 4 };
  d.days['2026-12-06'] = { seconds: 10, learned: [], reviewed: [] };
  d.days['2026-12-07'] = { seconds: 0, learned: ['a'], reviewed: [] };
  const today = new Date(2026, 11, 8, 12);
  assert.equal(api.studyPlan(d, today).streak, 2);
  d.days['2026-12-08'] = { seconds: 125, learned: ['b'], reviewed: ['a', 'b'] };
  const plan = api.studyPlan(d, today);
  assert.equal(plan.streak, 3);
  assert.equal(plan.count, 2);
  assert.equal(plan.minutes, 2);
  assert.equal(plan.goals.days, 4);
  assert.equal(plan.activeDays.length, 2);
  assert.equal(plan.week[0], '2026-12-07');
});
