import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const read = file => JSON.parse(readFileSync(new URL('../public/data/' + file + '.json', import.meta.url), 'utf8'));
const require = createRequire(import.meta.url);
const { getHanViet } = require('../.jlpt-data/context/hanviet.js');
const { getEnrichedQuestionVocabulary } = require('../.jlpt-data/context/kanji-dict.js');
const words = {
  tango: read('tango_n3').flatMap(ch => ch.units.flatMap(unit => unit.words.map(w => w.kanji))),
  mimikara: read('learning/mimikara-n3').flatMap(l => l.words.map(w => w.word)),
  ono: read('learning/onomatopoeia/index').entries,
};
const saved = new Set();
for (const line of readFileSync(new URL('../scripts/content.sha256', import.meta.url),'utf8').split(/\r?\n/)) {
  const match = line.match(/public\/data\/(exams\/[^.]+)\.json/);
  if (!match) continue;
  const exam = read(match[1]);
  if (exam.status !== 'published') continue;
  for (const q of exam.questions) for (const v of getEnrichedQuestionVocabulary(q)) saved.add(v.word);
}
const lookup = read('flashcard-context');

for (const [course, entries] of Object.entries({...words, personal:[...saved]})) {
  test(course + ' · verified lookup, Hán Việt and sources for ' + entries.length + ' cards', () => {
    const incomplete = [];
    for (const entry of entries) {
      const word = entry.word || entry;
      const keys = ['ono:' + entry.id, word, ...word.replace('［ぉ］','')
        .replace(/[［］\[\]\s]/g, '').replace(/（[^）]*）/g, '').split(/[・／/]/)];
      const c = keys.map(k => lookup[k]).find(c => c?.example || c?.phrases?.length);
      const example = entry.conversations?.length || c?.example?.ja;
      if (!example || !c?.phrases?.some(p=>p.text) || /[一-龯]/.test(getHanViet(word))) incomplete.push(word);
      for (const item of [c?.example,...(c?.phrases || [])]) {
        if (item?.source) {
          assert.match(item.source.id,/^\d+$/);
          assert.ok(item.source.author);
        }
      }
    }
    assert.deepEqual(incomplete, []);
  });
}
