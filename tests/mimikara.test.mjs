import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';

const lessons = JSON.parse(await readFile(new URL('../public/data/learning/mimikara-n3.json', import.meta.url), 'utf8'));
const source = await readFile(new URL('../lib/mimikara.ts', import.meta.url), 'utf8');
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
    assert.equal(api.wordKey(w.id), 'mimikara:word:' + w.id);
  });
});

test('search recognizes word number, kana, kanji, katakana and Vietnamese without tone marks', () => {
  const words = lessons.flatMap(l => l.words);
  for (const query of ['1', '男性', 'だんせい', 'dan ong']) assert.equal(api.findWords(words, query)[0].id, 1);
  assert.equal(api.findWords(words, 'チーム')[0].id, 513);
  assert.equal(api.findWords(words, 'さくしゃ')[0].id, 90);
  assert.equal(api.findWords(words, '880')[0].id, 880);
  assert.equal(api.findWords(words, 'xyz123').length, 0);
});

test('each quiz question offers four distinct meanings with one exact answer', () => {
  for (const lesson of lessons) for (const w of lesson.words) {
    const choices = api.meaningChoices(w, lesson.words);
    assert.equal(new Set(choices).size, 4);
    assert.equal(choices.length, 4);
    assert.ok(choices.includes(w.meaning));
  }
});
