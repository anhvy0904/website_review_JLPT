import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const lib = name => require('../.jlpt-data/context/' + name + '.js');
const read = path => require('../public/data/' + path + '.json');
const { getHanViet, getKanjiBreakdown, extractTestedTarget } = lib('hanviet');
const { fromTango, fromMimikara, spokenReading, readingNote } = lib('vocabulary');
const { withPractice } = lib('lessonPractice');
const { makeActivities, acceptsAnswer, normalizeAnswer } = lib('onomatopoeia');
const { reviewExam, reviewQuestion } = lib('examCorrections');
const { getEnrichedQuestionVocabulary, HIRAGANA_TO_KANJI_DICT, KANJI_WORDS_DICT } = lib('kanji-dict');
const { reviewGrammar } = lib('grammarPractice');
const lookup = read('flashcard-context');
const [tango, mimi, sounds] = [
  fromTango(read('tango_n3')), fromMimikara(read('learning/mimikara-n3')), read('learning/onomatopoeia/index'),
].map(book => withPractice(book, lookup));

test('Hán Việt follows the compound and the iteration mark', () => {
  for (const item of Object.values(HIRAGANA_TO_KANJI_DICT)) {
    assert.equal(item.kanji.split('/').map(getHanViet).join(' / '), item.hanViet, item.kanji);
  }
  for (const word of Object.keys(KANJI_WORDS_DICT)) assert.doesNotMatch(getHanViet(word), /[一-龯]/, word);
  for (const [word, expected] of Object.entries({
    昨日: 'TẠC NHẬT', 計画: 'KẾ HOẠCH', 絵画: 'HỘI HỌA', 機会: 'CƠ HỘI',
    弾く: 'ĐÀN', 弾丸: 'ĐẠN HOÀN', 易しい: 'DỊ', 興味: 'HỨNG VỊ', 興奮: 'HƯNG PHẤN',
    身分: 'THÂN PHẬN', 分ける: 'PHÂN', 泣く: 'KHẤP', 診断: 'CHẨN ĐOÁN', 骨折: 'CỐT CHIẾT',
    部長: 'BỘ TRƯỞNG', 身長: 'THÂN TRƯỜNG', 銀行: 'NGÂN HÀNG', 旅行: 'LỮ HÀNH',
    別々: 'BIỆT BIỆT', 次々に: 'THỨ THỨ', 様々な: 'DẠNG DẠNG',
  })) {
    assert.equal(getHanViet(word), expected, word);
    if (!word.includes('々')) assert.equal(getKanjiBreakdown(word).map(x => x.hanViet).join(' '), expected, word);
  }
});

test('Speech reads the headword and cloze exercises accept valid spelling variants', () => {
  for (const [reading, speech] of [['そんけい（する）','そんけい'], ['（よが）あける','あける'],
    ['［お］さつ','おさつ'], ['いきさき / ゆきさき','いきさき'], ['アイディア','あいでぃあ']]) {
    assert.equal(spokenReading(reading), speech);
  }
  const find = (word, mode) => makeActivities(tango, tango.entries.filter(e => e.word === word), mode)[0];
  for (const [word, answer] of [['尊敬（する）','そんけい'], ['昨日','きのう'], ['行き先','ゆきさき'], ['［お］札','おさつ']]) {
    assert.ok(acceptsAnswer(answer, find(word, 'exercise').answers), word);
  }
  assert.ok(!acceptsAnswer('ゆきさき', find('行き先','dictation').answers));
  assert.ok(!acceptsAnswer('おふだ', find('［お］札','exercise').answers));
  assert.ok(!acceptsAnswer('あく', find('開く','exercise').answers));
  assert.match(lookup['開く'].example.ja, /教科書を開く/);
  assert.match(readingNote('開く','ひらく'), /あく/);
  assert.notEqual(readingNote('側','そば'), readingNote('側','がわ'));
});

for (const [course, book] of Object.entries({ tango, mimi, sounds })) {
  test(course + ' · every word has a consistent reading and three usable activities', () => {
    const prompts = new Map();
    for (const section of book.sections) {
      const entries = book.entries.filter(e => e.sectionId === section.id);
      for (const e of entries) {
        assert.doesNotMatch(e.reading, /[一-龯ァ-ヶ]/, e.word);
        assert.match(spokenReading(e.reading), /^[ぁ-ゖー]+$/, e.word);
      }
      for (const mode of ['exercise','dictation','quiz']) {
        const activities = makeActivities(book, entries, mode);
        assert.deepEqual(new Set(activities.map(a => a.entryId)), new Set(entries.map(e => e.id)));
        assert.equal(new Set(activities.map(a => a.id)).size, activities.length);
        for (const a of activities) {
          assert.ok(a.explanation.trim(), a.id);
          assert.ok(acceptsAnswer(a.answers[0], a.answers), a.id);
          if (mode === 'dictation') {
            assert.doesNotMatch(a.reading, /[一-龯ァ-ヶ［］\[\]（／）・/]/, a.id);
            assert.ok(acceptsAnswer(a.reading, a.answers), a.id);
          } else if (mode === 'exercise') {
            assert.equal(a.prompt.split('___').length, 2, a.id);
            assert.ok(!a.prompt.includes(a.answers[0]), a.id);
          } else {
            assert.equal(a.options.filter(o => acceptsAnswer(o, a.answers)).length, 1, a.id);
            assert.equal(new Set(a.options.map(normalizeAnswer)).size, a.options.length, a.id);
            if (prompts.has(a.prompt)) assert.equal(prompts.get(a.prompt), a.answers[0]);
            prompts.set(a.prompt, a.answers[0]);
          }
        }
      }
    }
  });
}

test('All grammar topics have distinct options, a unique answer and an explanation', () => {
  for (const module of ['verb-forms','keigo']) {
    const index = read('learning/' + module + '/index');
    const items = reviewGrammar(module, read('learning/quizzes/' + module + '-quizzes'));
    assert.deepEqual(new Set(items.map(q => q.formId || q.topicId)), new Set((index.categories ?? index).map(t => t.id)));
    assert.equal(new Set(items.map(q => q.id)).size, items.length);
    for (const q of items) {
      assert.equal(q.options.filter(o => o.id === q.correctOptionId).length, 1, q.id);
      assert.equal(new Set(q.options.map(o => o.text.split(' (')[0])).size, 4, q.id);
      assert.ok(q.promptJa.includes('＿＿＿') && q.promptVi && q.explanationVi, q.id);
    }
  }
});

test('Every published question has one key and aligned feedback, including the full tested reading', () => {
  const paths = readFileSync('scripts/content.sha256', 'utf8').matchAll(/public\/data\/(exams\/[^.]+)\.json/g);
  let reviewed = 0, kanji = 0;
  for (const [,path] of paths) {
    const raw = read(path);
    if (raw.status !== 'published') continue;
    const exam = reviewExam(raw);
    const reasons = new Set();
    for (const [i,q] of exam.questions.entries()) {
      reviewed++;
      assert.equal(q.correctOptionId, raw.questions[i].correctOptionId);
      assert.deepEqual(reviewQuestion(q), q, q.id);
      assert.equal(q.options.filter(o => o.id === q.correctOptionId).length, 1, q.id);
      assert.equal(new Set(q.options.map(o => o.text.trim())).size, 4, q.id);
      assert.ok(q.explanation.correctReasonVi && !reasons.has(q.explanation.correctReasonVi), q.id);
      reasons.add(q.explanation.correctReasonVi);
      for (const o of q.options) {
        const reason = q.explanation.optionReasonsVi[o.id];
        assert.ok(reason?.trim(), q.id);
        assert.doesNotMatch(reason, o.id === q.correctOptionId ? /^sai\b/i : /^đúng\b/i, q.id);
      }
      if (!['kanji_reading','orthography'].includes(q.subtype)) continue;
      kanji++;
      const target = extractTestedTarget(q.questionText);
      const answer = q.options.find(o => o.id === q.correctOptionId).text;
      const [word,reading] = q.subtype === 'kanji_reading' ? [target,answer] : [answer,target];
      assert.ok(getEnrichedQuestionVocabulary(q).some(v => v.word === word && v.hiragana === reading), q.id);
    }
  }
  assert.ok(reviewed >= 392 && kanji >= 152);
});

test('A name or compound does not produce unrelated standalone readings', () => {
  const suggestions = getEnrichedQuestionVocabulary({questionText: '田中さんは時間がある。上田さんも来る。', options: []});
  assert.ok(!suggestions.some(v => ['間', '中', '上'].includes(v.word)));
});
