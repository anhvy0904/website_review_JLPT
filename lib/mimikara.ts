import type lessons from '@/public/data/learning/mimikara-n3.json';

export type MimiLesson = (typeof lessons)[number];
export type MimiWord = MimiLesson['words'][number];
export const wordKey = (id: number) => 'mimikara:word:' + id;
export const lessonKey = (id: number) => 'mimikara:' + id;
export const lessonPath = (id: number) => '/learn/mimikara/' + id;

function normalized(text: string) {
  return text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/đ/g, 'd');
}
export function findWords(words: MimiWord[], search: string) {
  const term = normalized(search.trim());
  if (!term) return words;
  return words.filter(w => String(w.id) === term ||
    [w.word, w.reading, w.meaning].some(v => normalized(v).includes(term)));
}

// Draw without replacement. Repeated Vietnamese glosses must never give two identical buttons.
export function meaningChoices(word: MimiWord, words: MimiWord[]) {
  const pool = Array.from(new Set(words.map(w => w.meaning))).filter(m => m !== word.meaning);
  const choices = [];
  while (pool.length && choices.length < 3) {
    choices.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  choices.splice(Math.floor(Math.random() * (choices.length + 1)), 0, word.meaning);
  return choices;
}
