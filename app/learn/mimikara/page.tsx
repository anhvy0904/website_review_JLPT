import lessons from '@/public/data/learning/mimikara-n3.json';
import OnomatopoeiaStudy from '@/components/OnomatopoeiaStudy';
import { fromMimikara } from '@/lib/vocabulary';

export const metadata = {
  title: 'Mimikara N3 | Học cùng VuyAnh',
  description: 'Học 880 từ Mimikara N3 theo lộ trình 15 bài. Luyện flashcard, chép chính tả và trắc nghiệm để mở bài tiếp theo.',
};

export default function MimikaraPage() {
  return <OnomatopoeiaStudy course="mimikara" data={fromMimikara(lessons)} />;
}
