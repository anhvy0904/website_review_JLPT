import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const read = file => JSON.parse(readFileSync(new URL('../public/data/' + file + '.json', import.meta.url), 'utf8'));
const require = createRequire(import.meta.url);
const { getHanViet } = require('../.jlpt-data/context/hanviet.js');
const { getEnrichedQuestionVocabulary } = require('../.jlpt-data/context/kanji-dict.js');
const { correctedTerm, lessonCardMeaning } = require('../.jlpt-data/context/cardGlossary.js');
const { fromTango, fromMimikara, hiragana, studyForms, spokenReading } = require('../.jlpt-data/context/vocabulary.js');
const { reviewExam } = require('../.jlpt-data/context/examCorrections.js');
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
  for (const q of reviewExam(exam).questions) {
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
      const kana = studyForms(hiragana(reading));
      assert.match(spokenReading(reading), /^[ぁ-ゖー]+$/, word);
      assert.ok((c.example.speech ?? c.example.ja).includes(c.phrases[0].speech ?? c.phrases[0].text), word);
      for (const p of c.phrases) {
        const speech = hiragana(p.speech ?? p.text);
        if (word === '不足' && p.text === '睡眠不足') assert.equal(speech, 'すいみんぶそく');
        else assert.ok(kana.some(form => speech.includes(form)), word + ' / ' + reading + ' in ' + speech);
        assert.match(p.text, /[ぁ-ヿ一-龯]/, word);
        assert.notEqual(p.text, word);
        assert.match(p.vi, /\p{Script=Latin}/u, word);
        assert.doesNotMatch(p.vi, /[ぁ-ヿ一-龯]|undefined/, word);
      }
    }
  });
}

test('spoken Japanese keeps readings specific to the sense, variant and compound', () => {
  const first = key => lookup[key].phrases[0].speech;
  assert.equal(first('reading:側:そば'), '母のそばにいる');
  assert.equal(first('reading:側:がわ'), '駅のはんたいがわに行く');
  assert.equal(first('大分'), 'だいぶよくなった');
  assert.equal(first('表'), '紙のおもて');
  assert.equal(first('額'), 'ひたいにしわが寄る');
  assert.equal(first('開く'), '教科書をひらく');
  assert.equal(first('空く'), '席があく');
  assert.equal(first('（夜が）明ける'), 'よがあける');
  assert.equal(first('［お］札'), '千円のおさつ');
  assert.equal(first('札'), '木のふだ');
  assert.match(lookup['明日'].example.speech, /あすのてんきよほう/);
  assert.deepEqual(lookup['済ませる・済ます'].phrases.map(p => p.speech), ['用事をすませる', '支度を前の晩にすます']);
});

test('Homographs and similar substrings keep their own glosses', () => {
  const senses = ono.filter(x => x.word === 'ぺこぺこ').map(x => (lookup['ono:' + x.id] ?? lookup[x.word]).phrases[0].vi);
  assert.deepEqual(senses, ['bụng đói cồn cào', 'liên tục cúi đầu', 'ấn vào là lõm xuống']);
  assert.notEqual(lookup['reading:側:そば'].example.ja, lookup['reading:側:がわ'].example.ja);
  assert.ok(lookup['こする'].phrases.every(p => !p.text.includes('だっこ')));
  assert.equal(lookup['男性'].phrases[1].vi, 'người đàn ông trẻ');
  assert.equal(lookup['父親'].phrases[1].vi, 'trở thành cha');
});

test('Phrases follow the meaning and cues of the word being studied', () => {
  assert.deepEqual(lookup['かく'].phrases, [{ text: '耳をかく', vi: 'gãi tai' }]);
  assert.equal(lookup['（夜が）明ける'].phrases[0].vi, 'trời sáng');
  assert.equal(lookup['（予定を）立てる'].phrases[0].text, '週末の予定を立てる');
  assert.equal(lookup['立てる'].phrases[0].vi, 'dựng biển');
  assert.match(lookup['そこで'].example.vi, /Vì thế/);
  assert.match(lookup['飲めないと'].example.ja, /飲めないと、/);
  assert.match(lookup['食べるみたいに'].phrases[0].vi, /đá viên/);
  assert.ok(lookup['ただ'].phrases.every(p => !/ただいま|ただろう/.test(p.text)));
  assert.ok(lookup['しま'].phrases.every(p => p.text.includes('しま模様')));
  for (const [word, c] of Object.entries(lookup)) {
    if (word.includes('・')) {
      for (const form of word.split('・')) assert.ok(c.phrases.some(p => p.text.includes(form)), form);
    }
  }
  assert.deepEqual(lookup['解ける・溶ける'].phrases.map(p => p.vi), ['bí ẩn được giải đáp', 'đá tan']);
});

test('Authored notes have distinct sentences and paired translations without repeated scaffolding', () => {
  const notes = readFileSync(new URL('../docs/flashcard-examples.md', import.meta.url), 'utf8');
  const sentences = new Set();
  const translations = new Set();
  const displayed = new Set(Object.values(lookup).flatMap(c => c.phrases.map(p => p.text + ' — ' + p.vi)));
  const phrases = new Set();
  for (const row of notes.split(/\r?\n/).filter(line => line.startsWith('- '))) {
    const [marked, vi, gloss] = row.slice(2).split(' — ');
    const phrase = marked.match(/【([^】]+)】/)[1].replaceAll('*', '');
    assert.ok(!phrases.has(phrase), row);
    phrases.add(phrase);
    assert.ok(displayed.has(phrase + ' — ' + gloss), row);
    const ja = marked.replace(/[*【】]/g, '');
    assert.match(ja, /[。？！]$/, row);
    assert.match(vi, /[.!?]$/, row);
    assert.doesNotMatch(ja, /くださいください|」と彼は言った。$|^友達と.+について話した。$|\s。/, row);
    assert.doesNotMatch(vi, /^Anh ấy nói “|^Tôi đã nói chuyện với bạn về |[_~]/, row);
    assert.notEqual(vi.slice(0, -1).toLowerCase(), gloss.toLowerCase(), row);
    assert.ok(!sentences.has(ja), row);
    sentences.add(ja);
    assert.ok(!translations.has(vi), row);
    translations.add(vi);
  }
  assert.ok(sentences.size > 0);
});

test('Weather terms distinguish inclusive highs and below-zero lows', () => {
  const meaning = word => lessonCardMeaning(word, tango.find(x => x.word === word).meaning);
  for (const [word, degrees] of [['夏日', 25], ['真夏日', 30], ['猛暑日', 35]]) {
    assert.ok(meaning(word).includes('cao nhất từ ' + degrees + '°C trở lên'));
  }
  assert.match(meaning('冬日'), /thấp nhất dưới 0°C/);
  assert.match(meaning('真冬日'), /cao nhất dưới 0°C/);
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
