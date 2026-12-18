// Build offline. Only explicitly marked words are indexed. Matching arbitrary
// substrings can turn だっこする into an example for こする.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';

fs.mkdirSync('.jlpt-data/context', { recursive: true });
for (const name of ['hanviet', 'cardGlossary', 'kanji-dict', 'vocabulary', 'examCorrections', 'onomatopoeia', 'lessonPractice', 'grammarPractice']) {
  const { outputText } = ts.transpileModule(fs.readFileSync('lib/' + name + '.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  fs.writeFileSync('.jlpt-data/context/' + name + '.js', outputText);
}
const require = createRequire(import.meta.url);
const { getEnrichedQuestionVocabulary } = require('../.jlpt-data/context/kanji-dict.js');
const { fromTango, fromMimikara, studyForms, hiragana } = require('../.jlpt-data/context/vocabulary.js');
const { reviewExam } = require('../.jlpt-data/context/examCorrections.js');
const root = 'public/data/';
const read = name => JSON.parse(fs.readFileSync(root + name + '.json', 'utf8'));
const [notes, soundNotes] = fs.readFileSync('docs/flashcard-examples.md', 'utf8').split('## Âm thanh và sắc thái');

// An unmarked word can have different readings even in two examples of the
// same card. Keep the reading on that occurrence, separate from the display.
const annotation = /([一-龯々]+|[はへ])《([ぁ-ゖー]+)》/gu;
const display = text => text.replace(annotation, '$1');
function pronounce(text) {
  const kana = text.replace(annotation, (_, written, reading) => {
    if ((written === 'は' && reading !== 'わ') || (written === 'へ' && reading !== 'え')) {
      throw Error('Invalid particle reading: ' + text);
    }
    return reading;
  });
  if (!/^[ぁ-ゖァ-ヺー、。？！「」・\s]*$/u.test(kana)) throw Error('Check pronunciation: ' + text);
  return kana;
}

function examples(block) {
  return block.split(/\r?\n/).filter(line => line.startsWith('- ')).map(line => {
    const [marked, vi, gloss, extra] = line.slice(2).split(' — ');
    const match = marked.match(/^([^*【】]*)【([^【】]+)】([^*【】]*)$/);
    const [, before, phrase = '', after] = match ?? [];
    const keys = Array.from(phrase.matchAll(/\*([^*]+)\*/g), m => m[1]);
    if (!keys.length || phrase.replace(/\*[^*]+\*/g, '').includes('*') ||
        !vi?.trim() || !gloss?.trim() || extra !== undefined || /[一-龯ぁ-ヿ]/.test(gloss)) {
      throw Error('Check bilingual phrase: ' + line);
    }
    const text = display(phrase.replaceAll('*', ''));
    const ja = display(before) + text + display(after);
    return { keys, before, after, markedPhrase: phrase, example: { ja, vi }, phrase: { text, vi: gloss } };
  });
}

const lessons = examples(notes);
const byWord = new Map();
for (const row of lessons) {
  for (const key of row.keys) {
    if (!byWord.has(key)) byWord.set(key, []);
    const rows = byWord.get(key);
    if (!rows.some(r => r.phrase.text === row.phrase.text)) rows.push(row);
  }
}

function variants(word) {
  return word.replace(/（[^）]*）/g, '').replace(/[［］\[\]\s]/g, '').split(/[・／/]/)
    .flatMap(k => word.includes('[と]') && k.endsWith('と') ? [k, k.slice(0, -1)] : [k]);
}

const result = Object.create(null);
const missing = new Set();
// Resolve marked forms only. For instance 札 and お札 have different readings.
// Map alternatives by position, including 済ませる・済ます and optional suffixes.
const readings = new Map();
function registerReadings(word, reading) {
  const forms = studyForms(word);
  const kana = studyForms(hiragana(reading));
  for (const key of variants(word)) {
    const spoken = kana[forms.indexOf(key)] ?? kana[0];
    if (key === '側') continue; // Both senses are resolved in their phrases below.
    if (readings.has(key) && readings.get(key) !== spoken) throw Error('Ambiguous reading: ' + key);
    readings.set(key, spoken);
  }
}

function register(word, reading) {
  registerReadings(word, reading);
  if (result[word]) return;
  // A leading cue such as （予定を） specifies which sense of 立てる is being taught.
  const cue = word.match(/^（(.+?)）(.+)$/);
  const keys = variants(word);
  const alternatives = word.includes('・');
  const candidates = alternatives
    ? keys.map(k => byWord.get(k)?.[0])
    : [word, ...keys].map(k => byWord.get(k)).find(Boolean);
  const specific = cue && candidates?.filter(r => r.phrase.text.includes(cue[1] + cue[2]));
  const rows = specific?.length ? specific : candidates;
  if (!rows?.length || rows.some(r => !r)) return missing.add(word);
  result[word] = { example: rows[0].example, phrases: (alternatives ? rows : rows.slice(0, 2)).map(r => r.phrase) };
}

for (const book of [fromTango(read('tango_n3')), fromMimikara(read('learning/mimikara-n3'))]) {
  for (const card of book.entries) register(card.word, card.reading);
}

// The supplement intentionally uses different senses of the same spelling.
const sounds = examples(soundNotes);
let index = 0;
for (const entry of read('learning/onomatopoeia/index').entries) {
  if (entry.conversations.length) {
    register(entry.word, entry.reading);
    // A few sound words have a separate figurative sense in Tango.
    const sense = { 'めちゃくちゃ': '部屋がめちゃくちゃだ', 'さっぱり': 'さっぱりした味' }[entry.word];
    if (sense) {
      const row = byWord.get(entry.word).find(r => r.phrase.text === sense);
      result['ono:' + entry.id] = { example: row.example, phrases: [row.phrase] };
    }
    continue;
  }
  const row = sounds[index++];
  if (!row || !variants(entry.word).includes(row.keys[0])) throw Error('Check sound sense ' + entry.id);
  registerReadings(entry.word, entry.reading);
  result['ono:' + entry.id] = { example: row.example, phrases: [row.phrase] };
}
if (index !== sounds.length) throw Error('Unused sound examples');

for (const file of fs.readdirSync(root + 'exams')) {
  if (!file.endsWith('.json') || file === 'index.json') continue;
  const exam = read('exams/' + file.slice(0, -5));
  if (exam.status !== 'published') continue;
  for (const q of reviewExam(exam).questions) for (const v of getEnrichedQuestionVocabulary(q)) register(v.word, v.hiragana);
}
// Keep contexts available for older cards even when their source option
// is no longer included in the reviewed set of suggested vocabulary.
for (const [word, reading] of [['炒る', 'いる'], ['表', 'おもて'], ['白', 'しろ']]) register(word, reading);
// The marked verb in うっとりと聞く has no standalone card.
readings.set('聞く', 'きく');
// Keep the two readings distinct on saved cards.
for (const [kana, phrase] of [['そば', '母の側にいる'], ['がわ', '駅の反対側に行く']]) {
  const row = byWord.get('側').find(r => r.phrase.text === phrase);
  result['reading:側:' + kana] = { example: row.example, phrases: [row.phrase] };
}
if (missing.size) throw Error('Missing bilingual contexts: ' + [...missing].join(', '));
// These boundaries change voicing or leave a single kanji ambiguous. Resolve
// the whole marked expression before applying the individual card readings.
const compounds = new Map(Object.entries({
  // Particles inside a marked entry are part of the lookup key.
  '*国へ行けば*': 'くにえいけば', '*今はやらない*': 'いまわやらない',
  '*実は*': 'じつわ', '*または*': 'またわ',
  '母の*側*': 'ははのそば', '反対*側*': 'はんたいがわ', '夜が*明ける*': 'よがあける',
  '*睡眠**不足*': 'すいみんぶそく', '紙*飛行機*': 'かみひこうき',
  '*笑い*声': 'わらいごえ', '*貸し*借り': 'かしかり', '御*朱印*': 'ごしゅいん',
  '弦*楽器*': 'げんがっき', '一*部分*': 'いちぶぶん', '三*等分*': 'さんとうぶん',
  '*毎*週': 'まいしゅう', '*全*社員': 'ぜんしゃいん', '*時刻*表': 'じこくひょう',
  '*担当*者': 'たんとうしゃ', '*停車*駅': 'ていしゃえき', '*卒業*後': 'そつぎょうご',
  '*目的*地': 'もくてきち', '*移転*先': 'いてんさき', '*食品*用': 'しょくひんよう',
  '*非常*時': 'ひじょうじ', '墓*参り*': 'はかまいり', '会議*室*': 'かいぎしつ',
}));
const used = new Set();
for (const row of [...lessons, ...sounds]) {
  let speech = row.markedPhrase;
  for (const [marked, kana] of compounds) {
    if (!speech.includes(marked)) continue;
    speech = speech.replace(marked, kana);
    used.add(marked);
  }
  speech = speech.replace(/\*([^*]+)\*/g, (_, key) => {
    if (key === '側') throw Error('Specify the reading of ' + row.phrase.text);
    const kana = readings.get(key);
    if (!kana && /[一-龯0-9]/.test(key)) throw Error('Missing reading: ' + key);
    return kana && kana !== hiragana(key) ? kana : key;
  });
  const phrase = pronounce(speech);
  const sentence = pronounce(row.before) + phrase + pronounce(row.after);
  if (phrase !== row.phrase.text) row.phrase.speech = phrase;
  if (sentence !== row.example.ja) row.example.speech = sentence;
}
for (const marked of compounds.keys()) if (!used.has(marked)) throw Error('Unused reading: ' + marked);
fs.writeFileSync(root + 'flashcard-context.json', JSON.stringify(result));
console.log('Bilingual flashcard contexts:', Object.keys(result).length);
