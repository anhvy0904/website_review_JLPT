'use client';
import { progressPercent } from '@/lib/study';
import { learnerStorage } from '@/lib/learnerStorage';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Headphones,
  MessagesSquare,
  BookOpen,
  Users,
  Languages,
  BookMarked,
} from 'lucide-react';
import { getLearningProgress } from '@/lib/learningStorage';
import { Frog } from './Frog';
import type { Catalog } from '@/lib/learningCatalog';
import { canResume, courseSections, matchesLevel, resumable, studyLevel, type StudyData } from '@/lib/study';
import { useStudyData } from './useStudy';
import { StudyLevelPicker } from './StudyLevelPicker';
import { PondHeader } from './PondGreeting';

const icons: Record<string, typeof BookOpen> = {
  tango: Headphones,
  ono: MessagesSquare,
  'verb-forms': BookOpen,
  keigo: Users,
  translation: Languages,
  mimikara: BookMarked,
};

export function LearningCards({
  catalog,
  data,
}: {
  catalog: Catalog;
  data: StudyData;
}) {
  const [history, setHistory] = useState<Record<string, number>>({});
  useEffect(() => {
    const progress = getLearningProgress();
    const counts: Record<string, number> = {
      'verb-forms': new Set(progress.completedVerbLessons).size,
      keigo: new Set(progress.completedKeigoLessons).size,
      mimikara: Object.keys(data.items).filter(id => id.startsWith('mimikara:word:')).length,
    };
    const lessons = Object.values(data.lessons)
      .filter((l) => l.exposed && l.id.startsWith('ono:'))
      .map((l) => l.id.slice(4));
    try {
      const old = JSON.parse(learnerStorage.getItem('jlptn3:v1:onomatopoeia-completed-lessons') || '[]');
      if (Array.isArray(old)) lessons.push(...old);
      const tango = JSON.parse(learnerStorage.getItem('vuyanh-tango-n3-progress-v1') || '{}');
      counts.tango = new Set(
        Object.keys(tango)
          .filter((k) => tango[k]?.attempts)
          .map((k) => k.replace(/:(word|example)$/, ''))
          .concat(Object.keys(data.items).filter(k => k.startsWith('tango:word:')).map(k => k.slice('tango:word:'.length))),
      ).size;
    } catch {
      /* Storage may be unavailable. */
    }
    counts.ono = new Set(lessons).size;
    counts.translation = new Set(
      Object.values(data.items)
        .filter(
          (i) =>
            i.lessonId.startsWith('translation:') &&
            catalog.find((c) => c.id === 'translation')?.ids?.includes(i.lessonId.slice(12)),
        )
        .map((i) => i.lessonId),
    ).size;
    setHistory(counts);
  }, [catalog, data]);
  const sessions = resumable(data, 0, []).filter(s => canResume(data, catalog, s.id));
  const level = studyLevel(data);
  const { vocabulary, discovery } = courseSections(catalog, level);
  function cards(courses: Catalog) {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        {courses.map((c) => {
          const Icon = icons[c.id];
          const count = Math.min(history[c.id] || 0, c.total);
          const session = sessions.find((s) =>
            s.id.startsWith((c.group === 'Ngữ pháp' ? 'grammar:' : '') + c.id + ':'),
          );
          return (
            <article className="catalog-card" data-course={c.id} key={c.href}>
              <Link href={c.href} className="block space-y-2">
                <div className="flex items-center gap-3">
                  <span className="lesson-number">
                    <Icon size={20} />
                  </span>
                  <div className="flex-1">
                    <h3 className="font-bold">{c.title}</h3>
                    <p className="text-xs font-medium text-emerald-700">
                      {c.detail}
                    </p>
                  </div>
                  <ArrowRight size={16} aria-hidden />
                </div>
                <p className="text-sm text-slate-600">{c.description}</p>
                <p className="text-sm text-emerald-800">
                  {count.toLocaleString('vi-VN')}/{c.total.toLocaleString('vi-VN')} {c.unit} {c.action}
                  {' · '}{progressPercent(count, c.total)}
                </p>
                {count > 0 && (
                  <progress
                    className="block w-full"
                    value={count}
                    max={c.total}
                    aria-label={c.title + ' ' + c.action}
                  />
                )}
              </Link>
              {session && (
                <Link href={session.href} className="study-back text-sm mt-2">
                  Học tiếp · {session.title}
                </Link>
              )}
            </article>
          );
        })}
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <section aria-labelledby="vocabulary-title" aria-live="polite">
        <h2 id="vocabulary-title" className="mb-3">Từ vựng {level}</h2>
        {vocabulary.length ? cards(vocabulary) : (
          <div className="study-banner flex items-center gap-4">
            <Frog pose="read" className="w-16 shrink-0" />
            <div>
              <p className="font-extrabold">{level} chưa có bài học riêng.</p>
              <p className="text-sm">Bạn vẫn có thể học các chủ đề chung bên dưới.</p>
            </div>
          </div>
        )}
      </section>
      <section id="discover" aria-labelledby="discovery-title">
        <h2 id="discovery-title" className="mb-3">Khám phá nội dung học</h2>
        {cards(discovery)}
      </section>
    </div>
  );
}

export function LearningHub({ catalog }: { catalog: Catalog }) {
  const { data, ready } = useStudyData();
  if (!ready) return <p role="status" className="p-4">Đang đọc tiến độ…</p>;
  const level = studyLevel(data);
  const active = resumable(data, 0, []).find((s) => matchesLevel(s.id, level) && canResume(data, catalog, s.id));
  return (
    <div className="study-page space-y-6">
      <PondHeader title="Học bài" pose="read" level={level}>
        <StudyLevelPicker level={level} />
      </PondHeader>
      {active && (
        <div className="study-banner flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow">{active.topic} · Đang học</p>
            <h2>{active.title}</h2>
          </div>
          <Link href={active.href} className="study-primary">
            Học tiếp <ArrowRight />
          </Link>
        </div>
      )}
      <LearningCards catalog={catalog} data={data} />
      <Link href="/flashcards" className="study-back">
        Quản lý flashcard cá nhân <ArrowRight />
      </Link>
    </div>
  );
}
