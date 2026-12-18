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
const { fromTango, fromMimikara } = require('../.jlpt-data/context/vocabulary.js');
const { reviewExam } = require('../.jlpt-data/context/examCorrections.js');
const root = 'public/data/';
const read = name => JSON.parse(fs.readFileSync(root + name + '.json', 'utf8'));
const [notes, soundNotes] = fs.readFileSync('docs/flashcard-examples.md', 'utf8').split('## Âm thanh và sắc thái');

function examples(block) {
  return block.split(/\r?\n/).filter(line => line.startsWith('- ')).map(line => {
    const [marked, vi, gloss, extra] = line.slice(2).split(' — ');
    const match = marked.match(/^[^*【】]*【([^【】]+)】[^*【】]*$/);
    const phrase = match?.[1] ?? '';
    const keys = Array.from(phrase.matchAll(/\*([^*]+)\*/g), m => m[1]);
    if (!keys.length || phrase.replace(/\*[^*]+\*/g, '').includes('*') ||
        !vi?.trim() || !gloss?.trim() || extra !== undefined || /[一-龯ぁ-ヿ]/.test(gloss)) {
      throw Error('Check bilingual phrase: ' + line);
    }
    const ja = marked.replace(/[*【】]/g, '');
    return { keys, example: { ja, vi }, phrase: { text: phrase.replaceAll('*', ''), vi: gloss } };
  });
}

const byWord = new Map();
for (const row of examples(notes)) {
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
function register(word) {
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
  for (const card of book.entries) register(card.word);
}

// The supplement intentionally uses different senses of the same spelling.
const sounds = examples(soundNotes);
let index = 0;
for (const entry of read('learning/onomatopoeia/index').entries) {
  if (entry.conversations.length) {
    register(entry.word);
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
  result['ono:' + entry.id] = { example: row.example, phrases: [row.phrase] };
}
if (index !== sounds.length) throw Error('Unused sound examples');

for (const file of fs.readdirSync(root + 'exams')) {
  if (!file.endsWith('.json') || file === 'index.json') continue;
  const exam = read('exams/' + file.slice(0, -5));
  if (exam.status !== 'published') continue;
  for (const q of reviewExam(exam).questions) for (const v of getEnrichedQuestionVocabulary(q)) register(v.word);
}
// Keep contexts available for older cards even when their source option
// is no longer included in the reviewed set of suggested vocabulary.
for (const word of ['炒る', '表', '白']) register(word);
// Keep the two readings distinct on saved cards.
for (const [kana, phrase] of [['そば', '母の側にいる'], ['がわ', '駅の反対側に行く']]) {
  const row = byWord.get('側').find(r => r.phrase.text === phrase);
  result['reading:側:' + kana] = { example: row.example, phrases: [row.phrase] };
}
if (missing.size) throw Error('Missing bilingual contexts: ' + [...missing].join(', '));
fs.writeFileSync(root + 'flashcard-context.json', JSON.stringify(result));
console.log('Bilingual flashcard contexts:', Object.keys(result).length);
