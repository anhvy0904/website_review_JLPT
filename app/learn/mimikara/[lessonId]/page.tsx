import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import lessons from '@/public/data/learning/mimikara-n3.json';
import MimikaraPractice from '@/components/MimikaraPractice';

export const dynamicParams = false;
export function generateStaticParams() {
  return lessons.map(l => ({ lessonId: String(l.id) }));
}
type Props = { params: { lessonId: string } };
export function generateMetadata({ params }: Props) {
  return { title: 'Mimikara N3 · Bài ' + params.lessonId + ' | Học cùng VuyAnh' };
}
export default function LessonPage({ params }: Props) {
  const lesson = lessons.find(l => String(l.id) === params.lessonId);
  if (!lesson) notFound();
  return (
    <Suspense fallback={<p role="status">Đang mở bài…</p>}>
      <MimikaraPractice lesson={lesson} hasNext={lesson.id < lessons.length} />
    </Suspense>
  );
}
