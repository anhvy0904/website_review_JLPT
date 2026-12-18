import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';

const source = await readFile(new URL('../lib/study.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const calendarSource = await readFile(new URL('../lib/studyCalendar.ts', import.meta.url), 'utf8');
const calendarCode = ts.transpileModule(calendarSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
function loadCalendar(api) {
  const exports = {};
  vm.runInNewContext(calendarCode, { exports, require: () => api });
  return exports;
}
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
test('forgotten flashcards wait for their scheduled minute and do not unlock lessons', () => {
  const { api } = setup();
  const flashcard = { lastReviewed: new Date().toISOString(), dueDate: api.dayKey(), dueAt: Date.now()+60000 };
  api.recordStudyItem({...item,flashcard});
  const saved = api.readStudy().items[item.id];
  assert.equal(api.needsReview(saved), false);
  saved.flashcard.dueAt = Date.now();
  assert.equal(api.needsReview(saved), true);
  assert.equal(api.unlockedCount(api.readStudy(), [item.lessonId, 'ono:2']),1);
});

test('even a single word visibly changes progress without rounding up to completion', () => {
  const { api } = setup();
  assert.equal(api.progressPercent(0, 0), '0%');
  assert.equal(api.progressPercent(1, 120), '0,83%');
  assert.equal(api.progressPercent(1, 1392), '0,07%');
  assert.equal(api.progressPercent(879, 880), '99,88%');
  assert.equal(api.progressPercent(880, 880), '100%');
});
test('each vocabulary path unlocks only after a complete 80% quiz and allows targeted corrections', () => {
  for (const course of ['ono', 'mimikara', 'tango']) {
    const { api } = setup();
    const sequence = course === 'tango' ? ['1-1','1-2','1-3'] : ['1','2','3'];
    const catalog = [{ id: course, sequence }];
    const keys = sequence.map(k => course + ':' + k);
    const open = () => api.unlockedCount(api.readStudy(), keys);
    const results = Array.from({length: 5}, (_, i) => ({entryId: String(i), correct: i < 3}));
    assert.equal(open(), 1);
    api.recordLesson(keys[0]);
    api.recordLesson(keys[0], results.slice(0, 3), 5);
    assert.equal(open(), 1);
    api.recordLesson(keys[0], results, 5);
    assert.equal(open(), 1);
    assert.equal(api.canResume(api.readStudy(), catalog, keys[1] + ':quiz'), false);
    if (course === 'tango') assert.equal(api.canResume(api.readStudy(), catalog, 'tango:1:2:example'), false);
    api.recordLesson(keys[0], [{entryId: '3', correct: true}], 5, true);
    assert.equal(open(), 2);
    assert.ok(api.canResume(api.readStudy(), catalog, keys[1] + ':flashcards'));
    api.recordLesson(keys[0], results, 5);
    assert.equal(open(), 2);
    api.recordLesson(keys[1], results.map(r => ({...r, correct: true})), 5);
    assert.equal(open(), 3);
    assert.equal(api.unlockedCount(api.readStudy(), ['other:1','other:2']), 1);
  }
});
test('new learner has no invented activity or mastery', () => {
  const { api } = setup();
  const d = api.readStudy();
  assert.equal(Object.keys(d.days).length, 0);
  assert.equal(api.lessonStatus(d, item.lessonId), 'Chưa học');
});
test('level selection persists without recording activity or splitting shared progress', () => {
  const { api } = setup();
  assert.equal(api.studyLevel(api.readStudy()), 'N3');
  assert.equal(api.studyLevel({ level: 'N5' }), 'N3');
  api.updateStudy(d => { d.level = 'N2'; });
  assert.equal(Object.keys(api.readStudy().days).length, 0);
  api.recordStudyItem(item);
  for (const level of ['N2', 'N1', 'N3']) {
    api.updateStudy(d => { d.level = level; });
    const d = api.readStudy();
    assert.equal(api.studyLevel(d), level);
    assert.ok(d.items[item.id]);
    assert.equal(api.matchesLevel('tango', level), level === 'N3');
    assert.equal(api.matchesLevel('tango:1:1:word', level), level === 'N3');
    for (const id of ['mimikara', 'mimikara:2:quiz', 'exam:1']) {
      assert.equal(api.matchesLevel(id, level), level === 'N3');
    }
    for (const id of ['ono', 'grammar:keigo', 'translation', 'personal:flashcards']) {
      assert.ok(api.matchesLevel(id, level));
    }
  }
});
test('only N3 has vocabulary courses and the same four discovery topics are available at every level', () => {
  const { api } = setup();
  const shared = ['ono', 'verb-forms', 'keigo', 'translation'];
  const catalog = ['tango', 'mimikara', ...shared, 'exam'].map(id => ({ id }));
  for (const level of ['N3', 'N2', 'N1']) {
    const { vocabulary, discovery } = api.courseSections(catalog, level);
    assert.deepEqual(vocabulary.map(c => c.id), level === 'N3' ? ['tango', 'mimikara'] : []);
    assert.deepEqual(discovery.map(c => c.id), shared);
  }
});
test('Mimikara review and Tango history retain independent items across level changes', () => {
  const { api } = setup();
  const tango = { ...item, id: 'tango:1:word', topic: 'Tango N3', lessonId: 'tango:1:1' };
  const mimi = { ...item, id: 'mimikara:word:1', topic: 'Mimikara N3', lessonId: 'mimikara:1' };
  api.recordStudyItem(tango);
  api.recordStudyItem(mimi);
  api.updateStudy(d => { d.level = 'N1'; });
  api.recordStudyItem({ ...mimi, correct: true });
  const data = api.readStudy();
  assert.ok(api.needsReview(data.items[tango.id]));
  assert.equal(api.needsReview(data.items[mimi.id]), false);
  assert.equal(api.studiedCount(data.days[api.dayKey()]), 2);
});
test('recommendations advance past studied lessons and finished translations', () => {
  const { api } = setup();
  const catalog = [
    { id: 'keigo', href: '/keigo', suggestions: [
      { lesson: 'grammar:keigo:a', href: '/keigo/a' }, { lesson: 'grammar:keigo:b', href: '/keigo/b' },
    ] },
    { id: 'translation', href: '/translation', suggestions: [
      { lesson: 'translation:a', href: '/a' }, { lesson: 'translation:b', href: '/b' },
    ] },
  ];
  const data = api.emptyStudy();
  data.level = 'N2';
  assert.equal(api.studySuggestion(data, catalog).href, '/keigo/a');
  data.lessons['grammar:keigo:a'] = { exposed: true };
  assert.equal(api.studySuggestion(data, catalog).href, '/keigo/b');
  data.level = 'N1';
  assert.equal(api.studySuggestion(data, catalog).href, '/keigo/b');
  data.lessons['grammar:keigo:b'] = { exposed: true };
  data.sessions['translation:a:vi-ja'] = { finished: true };
  assert.equal(api.studySuggestion(data, catalog).href, '/b');
});
test('marking a lesson as studied counts once without adding artificial items or time', () => {
  const { api } = setup();
  api.recordLesson('grammar:keigo:sonkeigo');
  api.recordLesson('grammar:keigo:sonkeigo');
  const data = api.readStudy();
  const day = data.days[api.dayKey()];
  assert.equal(day.lessons.length, 1);
  assert.equal(api.studyPlan(data).streak, 1);
  assert.equal(api.studyPlan(data).count, 0);
  assert.equal(day.seconds, 0);
  assert.equal(loadCalendar(api).intensity(day), 1);
});
test('calendar aligns weeks on Monday, includes today and leap days, and omits future activity', () => {
  const { api } = setup();
  const { calendarDays } = loadCalendar(api);
  const d = api.emptyStudy();
  for (const key of ['2023-03-01', '2024-02-29', '2024-03-01', '2024-03-02']) {
    d.days[key] = { seconds: 1, learned: [], reviewed: [] };
  }
  const { cells, count, weeks } = calendarDays(d.days, '2024-03-01');
  assert.equal(count, 2);
  assert.equal(cells.length, 365);
  assert.equal(weeks, 53);
  assert.equal(cells[0].key, '2023-03-03');
  assert.equal(cells.at(-2).key, '2024-02-29');
  assert.equal(cells.at(-1).key, '2024-03-01');
  assert.equal(cells.at(-1).weekday, 4);
  const past = calendarDays(d.days, '2026-01-01', 2024);
  assert.equal(past.cells.length, 366);
  assert.equal(past.count, 3);
  assert.equal(past.cells[0].weekday, 0);
  assert.equal(past.cells.at(-1).key, '2024-12-31');
  assert.equal(calendarDays({}, '2026-01-01', 2012).weeks, 54);
});
test('calendar uses elapsed time or unique items, ignoring empty days and duplicate reviews', () => {
  const { api } = setup();
  const { intensity } = loadCalendar(api);
  const day = { seconds: 0, learned: [], reviewed: [] };
  assert.equal(intensity(), 0);
  assert.equal(intensity(day), 0);
  for (const [minutes, shade] of [[1, 1], [5, 2], [15, 3], [30, 4]]) {
    assert.equal(intensity({ ...day, seconds: minutes * 60 }), shade);
    const ids = Array.from({ length: minutes }, (_, i) => String(i));
    assert.equal(intensity({ ...day, learned: ids, reviewed: ids }), shade);
  }
  assert.equal(intensity({ ...day, learned: ['a', 'b', 'c'], reviewed: ['a', 'b', 'c'] }), 1);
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

test('retired Tango listening modes resolve to a single dictation without changing history', () => {
  const { api } = setup();
  const history = api.readStudy();
  const old = ['word', 'example'].map(mode => ({
    id: 'tango:1:1:' + mode, topic: 'Tango', title: 'Gia đình', mode,
    href: '/learn/tango?chapter=1&unit=1&mode=' + mode, position: 5, total: 26, updatedAt: '2026-01-01',
  }));
  for (const session of old) history.sessions[session.id] = session;
  const result = api.resumable(history, 0, []);
  assert.equal(result.length, 1);
  assert.equal(result[0].href, '/learn/tango?lesson=1-1&mode=dictation');
  assert.equal(result[0].mode, 'dictation');
  assert.equal(history.sessions[old[0].id].position, 5);
  history.sessions[result[0].id] = { ...result[0], finished: true };
  assert.equal(api.resumable(history, 0, []).length, 0);
  const wrongOnly = { ...old[0], id: 'tango:1:1:word:wrong' };
  history.sessions[wrongOnly.id] = wrongOnly;
  assert.equal(api.resumable(history, 0, [])[0].href, '/learn/tango?lesson=1-1&mode=dictation&review=1&wrong=1');
  const legacy = old.map(s => ({...item, lessonId: 'tango:1:1', id: 'tango:c1_u1_1:' + s.mode, updatedAt: s.updatedAt }));
  const reviews = api.reviewItems(legacy, []);
  assert.equal(reviews.length, 1);
  assert.equal(reviews[0].id, 'tango:word:c1_u1_1');
  assert.equal(reviews[0].href, '/learn/tango?lesson=1-1&mode=dictation&review=1&target=c1_u1_1');
  const corrected = { ...reviews[0], correct: true, updatedAt: '2026-02-01' };
  assert.equal(api.reviewItems(legacy, [corrected])[0].correct, true);
});
