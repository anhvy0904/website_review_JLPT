'use client';

import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { lessonPath, wordKey, type MimiLesson } from '@/lib/mimikara';
import { resumable } from '@/lib/study';
import { useStudyData } from './useStudy';
import { PondHeader } from './PondGreeting';

type LessonSummary = Omit<MimiLesson, 'words'> & { first: number; last: number };

export default function MimikaraIndex({ lessons }: { lessons: LessonSummary[] }) {
  const { data, ready } = useStudyData();
  const active = resumable(data, 0, []).find(s => s.id.startsWith('mimikara:'));
  const total = lessons.reduce((n, l) => n + l.last - l.first + 1, 0);

  return (
    <div className="study-page space-y-5">
      <Link className="study-back" href="/learn"><ArrowLeft size={16} /> Học bài</Link>
      <PondHeader title="Mimikara N3" pose="listen">
        <p className="font-bold">{lessons.length} bài · {total} từ</p>
      </PondHeader>
      {active && (
        <Link href={active.href} className="study-banner flex items-center justify-between gap-3 font-bold">
          Học tiếp · {active.title} · {active.mode === 'quiz' ? 'Trắc nghiệm' : 'Flashcard'} <ArrowRight />
        </Link>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {lessons.map(l => {
          const size = l.last - l.first + 1;
          let count = 0;
          for (let i = l.first; i <= l.last; i++) if (data.items[wordKey(i)]) count++;
          return (
            <Link key={l.id} href={lessonPath(l.id)} className="catalog-card flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="eyebrow">Bài {l.id} · Từ {l.first}–{l.last}</span>
                <ArrowRight size={17} />
              </div>
              <h2 className="!text-lg">{l.title}</h2>
              <p className="text-sm text-slate-600 mb-auto" lang="ja">{l.ja}</p>
              {ready && (
                <div className="flex items-center gap-3 text-sm text-emerald-800">
                  <progress className="flex-1 min-w-0" aria-label={'Tiến độ bài ' + l.id} max={size} value={count} />
                  {count}/{size} từ
                </div>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
