import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const read = file => JSON.parse(readFileSync(new URL('../public/data/' + file + '.json', import.meta.url), 'utf8'));
const require = createRequire(import.meta.url);
const { getHanViet } = require('../.jlpt-data/context/hanviet.js');
const { getEnrichedQuestionVocabulary } = require('../.jlpt-data/context/kanji-dict.js');
const { correctedTerm } = require('../.jlpt-data/context/cardGlossary.js');
const { fromTango, fromMimikara } = require('../.jlpt-data/context/vocabulary.js');
const lookup = read('flashcard-context');
const tango = fromTango(read('tango_n3')).entries;
const mimikara = fromMimikara(read('learning/mimikara-n3')).entries;
const ono = read('learning/onomatopoeia/index').entries;
const personal = [];
for (const line of readFileSync(new URL('../scripts/content.sha256', import.meta.url),'utf8').split(/\r?\n/)) {
  const match = line.match(/public\/data\/(exams\/[^.]+)\.json/);
  if (!match) continue;
  const exam = read(match[1]);
  if (exam.status !== 'published') continue;
  for (const q of exam.questions) {
    for (const v of getEnrichedQuestionVocabulary(q)) {
      personal.push({ word: v.word, reading: v.hiragana, meaning: v.meaningVi });
    }
  }
}

for (const [course, entries] of Object.entries({ tango, mimikara, ono, personal })) {
  test(course + ' · bilingual context, reading and meaning for ' + entries.length + ' entries', () => {
    assert.ok(entries.length);
    for (const { word, reading, meaning, id } of entries) {
      const sense = course === 'ono' ? 'ono:' + id : 'reading:' + word + ':' + reading;
      const c = lookup[sense] ?? lookup[word];
      assert.ok(c, word);
      assert.ok(reading.trim(), word);
      assert.doesNotMatch(reading, /\p{Script=Han}/u, word);
      assert.match(meaning, /\p{Script=Latin}/u, word);
      assert.doesNotMatch(meaning, /Hán Việt|undefined/, word);
      const hv = getHanViet(word);
      assert.doesNotMatch(hv, /\p{Script=Han}/u, word);
      assert.equal(Boolean(hv), /\p{Script=Han}/u.test(word), word);
      assert.match(c.example.ja, /[ぁ-ヿ一-龯]/, word);
      assert.match(c.example.vi, /\p{Script=Latin}/u, word);
      assert.ok(c.phrases.length, word);
      assert.ok(c.example.ja.includes(c.phrases[0].text), word);
      assert.equal(new Set(c.phrases.map(p => p.text)).size, c.phrases.length, word);
      for (const p of c.phrases) {
        assert.match(p.text, /[ぁ-ヿ一-龯]/, word);
        assert.notEqual(p.text, word);
        assert.match(p.vi, /\p{Script=Latin}/u, word);
        assert.doesNotMatch(p.vi, /[ぁ-ヿ一-龯]|undefined/, word);
      }
    }
  });
}

test('Homographs and similar substrings keep their own glosses', () => {
  const senses = ono.filter(x => x.word === 'ぺこぺこ').map(x => (lookup['ono:' + x.id] ?? lookup[x.word]).phrases[0].vi);
  assert.deepEqual(senses, ['bụng đói cồn cào', 'liên tục cúi đầu', 'ấn vào là lõm xuống']);
  assert.notEqual(lookup['reading:側:そば'].example.ja, lookup['reading:側:がわ'].example.ja);
  assert.ok(lookup['こする'].phrases.every(p => !p.text.includes('だっこ')));
  assert.equal(lookup['男性'].phrases[1].vi, 'người đàn ông trẻ');
  assert.equal(lookup['父親'].phrases[1].vi, 'trở thành cha');
});

test('Hán Việt follows the sense of the compound', () => {
  assert.equal(getHanViet('長男'), 'TRƯỞNG NAM');
  assert.equal(getHanViet('部長'), 'BỘ TRƯỞNG');
  assert.equal(getHanViet('成長'), 'THÀNH TRƯỞNG');
  assert.equal(getHanViet('長期'), 'TRƯỜNG KỲ');
  assert.equal(getHanViet('楽器'), 'NHẠC KHÍ');
  assert.equal(getHanViet('楽しみ'), 'LẠC');
  assert.equal(getHanViet('重なる'), 'TRÙNG');
  assert.equal(getHanViet('体重'), 'THỂ TRỌNG');
});

test('Legacy grammar prompts and incorrect readings have usable corrections', () => {
  assert.equal(correctedTerm('例（　）。','けっして').word, 'けっして');
  assert.equal(correctedTerm('過ごしました','かごしました').reading, 'すごしました');
  assert.equal(correctedTerm('お持ちしてください','').word, 'お持ちください');
  assert.equal(tango.find(x => x.word === 'しあさって').meaning, 'ba ngày nữa');
  assert.ok(tango.every(x => !/子どもたら|こどもたら/.test(x.conversations[0].dialogues[0].ja + x.explanation)));
  assert.ok(tango.find(x => x.word === 'ディナー').conversations[0].dialogues[0].ja.includes('ディナー'));
});
