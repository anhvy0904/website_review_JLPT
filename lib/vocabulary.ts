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
export function hiragana(text: string) {
  return text.normalize('NFC').trim().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96))
    .replace(/\s*[／/]\s*/g, '／').replace(/\s+(?=[［[（])/g, '');
}

// The notation in the books describes optional sounds, cues and alternative
// spellings. A learner should never need to type or hear the brackets.
export function studyForms(text: string): string[] {
  const compact = text.replace(/\s/g, '');
  const cue = compact.match(/^（([^）]+)）(.+)$/);
  if (cue) return [cue[2], cue[1] + cue[2]];
  const suffix = compact.match(/^(.+)（([^）]+)）$/);
  if (suffix) {
    const roots = studyForms(suffix[1]);
    if (suffix[2] === '出入口' || suffix[2] === suffix[1]) return Array.from(new Set([...roots, suffix[2]]));
    return [...roots, ...roots.flatMap(root => suffix[2].split(/[／/]/).map(end => root + end))];
  }
  return compact.split(/[・／/]/).flatMap(part => {
    const full = part.replace(/[［］\[\]]/g, '');
    const bare = part.replace(/[［\[][^］\]]+[］\]]/g, '');
    if (full === bare) return [full];
    return /^[［\[]/.test(part) ? [full, bare] : [bare, full];
  }).filter(Boolean);
}

export function spokenReading(reading: string) {
  return studyForms(hiragana(reading))[0] ?? '';
}

const equivalentReadings: Record<string, string[]> = {
  '昨日': ['きのう'], '明日': ['あした', 'みょうにち'], '故郷': ['ふるさと'],
  '白髪': ['はくはつ'], '行き': ['ゆき'], '注ぐ': ['つぐ'],
};

// Explain the contrast on the back only. Other senses are not answers for this card.
const readingNotes: Record<string, string> = {
  '開く:ひらく': 'ひらく như trong 本を開く (mở sách). Cửa tự mở thường đọc ドアが開く（あく）.',
  '空く:あく': '席が空く（あく）là có chỗ trống. お腹が空く（すく）là đói bụng.',
  '抱く:だく': 'だく là ôm vào lòng. Với ước mơ, hy vọng thường đọc いだく.',
  '弾く:ひく': 'Chơi đàn đọc là ひく. Búng bằng ngón tay đọc là はじく.',
  '生:なま': 'なま chỉ đồ tươi, sống. Trong 学生（がくせい）, 生 đọc là せい.',
  '明日:あす': 'あした thường dùng khi trò chuyện. あす hay gặp trong thông báo, みょうにち trang trọng hơn.',
  '昨日:さくじつ': 'さくじつ dùng trong lời nói trang trọng. Khi trò chuyện thường đọc きのう.',
  '故郷:こきょう': 'ふるさと cũng có nghĩa là quê hương, thường gợi cảm giác thân thương.',
  '額:ひたい': 'ひたい là trán. Trong 金額（きんがく）, 額 đọc là がく.',
  '人気:にんき': 'にんき là sự yêu thích. 人気がない đọc là ひとけがない khi nói một nơi vắng bóng người.',
  '札:ふだ': 'ふだ là thẻ hoặc nhãn. Tiền giấy đọc là さつ, thường nói おさつ.',
  '［お］札:［お］さつ': 'おさつ là tiền giấy. Bùa hộ mệnh cũng có thể viết お札 nhưng đọc là おふだ.',
  '側:そば': '母の側（そば）là bên cạnh mẹ. 右側（みぎがわ）là phía bên phải.',
  '側:がわ': 'がわ chỉ phía, bên. Khi đứng riêng với nghĩa ở gần ai đó, 側 thường đọc là そば.',
  '中:なか': '箱の中（なか）là bên trong hộp. 電話中（でんわちゅう）là đang gọi điện. 一日中（いちにちじゅう）là suốt ngày.',
  '今週中:こんしゅうちゅう': 'Cũng đọc là こんしゅうじゅう khi nói về thời hạn trong tuần này.',
  '間:あいだ': 'あいだ chỉ khoảng giữa hai nơi hoặc hai mốc thời gian. 間を置く（まをおく）là ngừng một lát.',
  '臭い:くさい': 'くさい là tính từ chỉ mùi hôi. Khi là danh từ chỉ mùi, 臭い có thể đọc là におい.',
  '行き:いき': 'いき là lượt đi. Sau tên điểm đến, như 東京行き, thường đọc là ゆき.',
  '訳:わけ': 'わけ là lý do. Khi chỉ bản dịch, 訳 đọc là やく.',
  '白髪:しらが': 'Cũng đọc là はくはつ, thường dùng để tả mái tóc bạc trắng.',
  '注ぐ:そそぐ': 'Khi rót đồ uống, 注ぐ cũng có thể đọc là つぐ.',
  '大分:だいぶ': 'だいぶ nghĩa là khá nhiều. Tên địa phương 大分 đọc là おおいた.',
};

export function readingNote(word: string, reading: string) {
  return readingNotes[word + ':' + reading];
}

function addWord(book: VocabBook, word: StudyEntry, audio = '') {
  word.reading = hiragana(word.reading);
  book.entries.push(word);
  const spellings = studyForms(word.word);
  const readings = studyForms(word.reading);
  const acceptedAnswers = Array.from(new Set([...spellings, ...readings, ...(equivalentReadings[word.word] ?? [])]));
  book.dictations.push({
    id: 'sound-' + word.id, entryId: word.id, text: spellings[0], reading: readings[0],
    acceptedAnswers: Array.from(new Set([...(readings.length === 1 ? spellings : [spellings[0]]), readings[0]])), audio,
  });
  book.exercises.push({
    id: 'recall-' + word.id, entryId: word.id, prompt: 'Viết từ tiếng Nhật tương ứng với “' + word.meaning + '” · ___',
    answer: spellings[0], acceptedAnswers, explanation: word.explanation,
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
      explanation: w.word + '（' + hiragana(w.reading) + '） · ' + w.meaning, sourcePage: null, conversations: [],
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
