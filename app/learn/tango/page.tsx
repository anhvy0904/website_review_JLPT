import chapters from '@/public/data/tango_n3.json';
import OnomatopoeiaStudy from '@/components/OnomatopoeiaStudy';
import { fromTango } from '@/lib/vocabulary';
import contexts from '@/public/data/flashcard-context.json';
import { withPractice } from '@/lib/lessonPractice';

export const metadata = { title: 'Tango N3 | Học cùng VuyAnh' };
export default function TangoPage() {
  return <OnomatopoeiaStudy course="tango" data={withPractice(fromTango(chapters), contexts)} />;
}
