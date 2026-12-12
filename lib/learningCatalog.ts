import book from '@/public/data/learning/onomatopoeia/index.json';
import tango from '@/public/data/tango_n3.json';
import verbs from '@/public/data/learning/verb-forms/index.json';
import keigo from '@/public/data/learning/keigo/index.json';
import exams from '@/public/data/exams/index.json';
import { translationLessons } from './translation-lessons';

// Read the books on the server. Only the small catalog goes to the home page.
const units = tango.flatMap((c) => c.units);
const released = exams.filter((e) => e.status === 'published').map((e) => e.id);
export const firstLesson = '/learn/onomatopoeia?lesson=' + book.sections[0].id + '&mode=list&guided=1';
export const learningCatalog = [
  {
    id: 'tango',
    href: '/learn/tango',
    title: 'Tango N3',
    group: 'Từ vựng',
    description: 'Nghe và gõ từ hoặc câu ví dụ.',
    total: units.reduce((n, u) => n + u.words.length, 0),
    unit: 'từ',
    action: 'đã luyện',
    detail: units.length + ' bài',
  },
  {
    id: 'ono',
    href: '/learn/onomatopoeia',
    title: 'Tượng hình – tượng thanh',
    group: 'Từ vựng',
    description: 'Nhớ từ qua hội thoại và flashcard.',
    total: book.sections.length,
    unit: 'bài',
    action: 'đã học',
    detail: book.entries.length + ' từ',
  },
  {
    id: 'verb-forms',
    href: '/learn/verb-forms',
    title: 'Các thể động từ',
    group: 'Ngữ pháp',
    description: 'Chia động từ và áp dụng vào câu.',
    total: verbs.length,
    unit: 'bài',
    action: 'đã học',
    detail: 'Động từ nhóm I, II, III',
  },
  {
    id: 'keigo',
    href: '/learn/keigo',
    title: 'Kính ngữ',
    group: 'Ngữ pháp',
    description: 'Chọn cách nói phù hợp với người nghe.',
    total: keigo.categories.length,
    unit: 'chủ đề',
    action: 'đã học',
    detail: 'Giao tiếp',
  },
  {
    id: 'translation',
    href: '/learn/translation',
    title: 'Luyện dịch',
    group: 'Kỹ năng',
    description: 'Dịch hai chiều và đối chiếu từng câu.',
    total: translationLessons.length,
    unit: 'bài',
    action: 'đã luyện',
    detail: 'Việt ↔ Nhật',
    ids: translationLessons.map((l) => l.id),
  },
  {
    id: 'exam',
    href: '/exams',
    title: 'Luyện đề N3',
    group: 'Luyện đề',
    description: 'Làm đề theo thời gian hoặc ôn Kanji.',
    total: released.length,
    unit: 'đề',
    action: 'đã làm',
    detail: 'Không gồm nghe',
    ids: released,
  },
];
export type Catalog = typeof learningCatalog;
