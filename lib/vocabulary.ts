import type { OnomatopoeiaBook, StudyEntry } from './onomatopoeia';
import type { TangoChapter } from './tango';
import type lessons from '@/public/data/learning/mimikara-n3.json';
type MimiLesson = (typeof lessons)[number];

export type Course = 'ono' | 'mimikara' | 'tango';
export const vocabulary = {
  ono: { title: 'Tượng hình – tượng thanh', path: '/learn/onomatopoeia', prefix: 'ono:' },
  mimikara: { title: 'Mimikara N3', path: '/learn/mimikara', prefix: 'mimikara:word:' },
  tango: { title: 'Tango N3', path: '/learn/tango', prefix: 'tango:word:' },
};
export type VocabBook = Omit<OnomatopoeiaBook, 'sections'> & {
  chapters?: string[];
  sections: Array<{ id: string; title: string; chapterIndex?: number; subtitle?: string }>;
};
function createBook(course: Course, chapters: string[]): VocabBook {
  return {
    schemaVersion: '1.0', title: vocabulary[course].title, sourceName: vocabulary[course].title,
    sourceUrl: '', chapters, sections: [], entries: [], quizzes: [], dictations: [], exercises: [],
  };
}
function addWord(book: VocabBook, word: StudyEntry, audio = '') {
  book.entries.push(word);
  const spellings = word.word.split(/[・／/]/);
  const readings = word.reading.split(/[・／/]/);
  book.dictations.push({
    id: 'sound-' + word.id, entryId: word.id, text: spellings[0], reading: readings[0],
    acceptedAnswers: [...spellings, ...readings], audio,
  });
  book.exercises.push({
    id: 'recall-' + word.id, entryId: word.id, prompt: 'Viết từ tiếng Nhật tương ứng với “' + word.meaning + '” · ___',
    answer: spellings[0], acceptedAnswers: [...spellings, ...readings], explanation: word.explanation,
  });
}
export function fromMimikara(lessons: MimiLesson[]) {
  const book = createBook('mimikara', ['Bài 1–5', 'Bài 6–10', 'Bài 11–15']);
  for (const l of lessons) {
    const sectionId = String(l.id);
    book.sections.push({ id: sectionId, title: l.title, chapterIndex: Math.floor((l.id - 1) / 5),
      subtitle: l.ja + ' · ' + l.words[0].id + '–' + l.words[l.words.length - 1].id });
    for (const w of l.words) addWord(book, {
      id: String(w.id), sectionId, word: w.word, reading: w.reading, meaning: w.meaning,
      explanation: w.word + '（' + w.reading + '） · ' + w.meaning, sourcePage: null, conversations: [],
    });
  }
  return book;
}
// Fix known transcription errors before constructing cards, quizzes and dictations.
function tangoText(text: string) {
  return text.replaceAll('デイナー', 'ディナー').replaceAll('［ぉ］', '［お］').replace('うとうと[と] ', 'うとうと')
    .replaceAll('子どもたら', '子どもたち').replaceAll('こどもたら', 'こどもたち');
}

const dateCorrections: Record<string, [string, string]> = {
  'しあさって': ['ba ngày nữa', 'Ba ngày nữa là sinh nhật tôi.'],
  '先おととい': ['ba ngày trước', 'Ba ngày trước có buổi họp lớp cấp ba.'],
};

export function fromTango(chapters: TangoChapter[]) {
  const book = createBook('tango', chapters.map(c => c.chapterTitle.replace(/^Chapter \d+: /, '')));
  chapters.forEach((chapter, chapterIndex) => {
    for (const unit of chapter.units) {
      const sectionId = chapter.chapterId + '-' + unit.unitId;
      book.sections.push({ id: sectionId, title: unit.unitTitle.replace(/^Bài \d+: /, ''), chapterIndex, subtitle: '' });
      for (const w of unit.words) addWord(book, {
        id: w.id, sectionId, word: tangoText(w.kanji), reading: tangoText(w.hiragana),
        meaning: dateCorrections[w.kanji]?.[0] ?? w.meaning,
        explanation: tangoText(w.example.hiragana), sourcePage: null,
        conversations: [{ context: 'Ví dụ', dialogues: [{ speaker: '', ja: tangoText(w.example.japanese),
          vi: dateCorrections[w.kanji]?.[1] ?? w.example.meaning }] }],
      }, w.wordAudio);
    }
  });
  return book;
}
