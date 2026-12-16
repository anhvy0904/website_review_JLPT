import { notFound, redirect } from 'next/navigation';
import lessons from '@/public/data/learning/mimikara-n3.json';

// Preserve old bookmarks, resumable sessions and review links.
export default function OldMimikaraLink({ params, searchParams }: {
  params: { lessonId: string }; searchParams: Record<string, string | string[] | undefined>;
}) {
  if (!lessons.some(l => String(l.id) === params.lessonId)) notFound();
  const q = new URLSearchParams({ lesson: params.lessonId });
  if (typeof searchParams.mode === 'string') q.set('mode', searchParams.mode);
  if (typeof searchParams.target === 'string') {
    q.set('review', '1');
    q.set('target', searchParams.target);
  }
  redirect('/learn/mimikara?' + q);
}
