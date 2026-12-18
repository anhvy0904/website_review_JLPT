import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';

const lessons = JSON.parse(await readFile(new URL('../public/data/learning/mimikara-n3.json', import.meta.url), 'utf8'));
const source = await readFile(new URL('../lib/vocabulary.ts', import.meta.url), 'utf8');
const api = {};
vm.runInNewContext(ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, { exports: api });

test('15 Mimikara lessons cover exactly 880 numbered words including three supplementary groups', () => {
  assert.deepEqual(lessons.map(l => l.words.at(-1).id),
    [120, 220, 258, 298, 310, 410, 510, 550, 590, 635, 715, 795, 835, 845, 880]);
  const words = lessons.flatMap(l => l.words);
  assert.equal(new Set(words.map(w => w.word)).size, 880);
  assert.equal(words.length, 880);
  lessons.forEach((l, i) => assert.equal(l.id, i + 1));
  words.forEach((w, i) => {
    assert.equal(w.id, i + 1);
    assert.match(w.word, /^[ぁ-ヿ一-龯々]+$/u);
    assert.match(w.reading, /^[ぁ-ゟァ-ヿ]+$/u);
    assert.match(w.meaning, /[a-zà-ỹ]/i);
    assert.equal(api.vocabulary.mimikara.prefix + w.id, 'mimikara:word:' + w.id);
  });
});

test('the shared course maps the correct reading, word number and dictionary meaning', () => {
  const book = api.fromMimikara(lessons);
  assert.equal(book.entries.length, 880);
  for (const lesson of lessons) for (const word of lesson.words) {
    const entry = book.entries[word.id - 1];
    assert.equal(entry.sectionId, String(lesson.id));
    assert.equal(entry.id, String(word.id));
    assert.equal(entry.word, word.word);
    assert.equal(entry.reading, word.reading.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)));
    assert.equal(entry.meaning, word.meaning);
  }
});
