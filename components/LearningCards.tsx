'use client';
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
  ClipboardList,
} from 'lucide-react';
import { getLearningProgress } from '@/lib/learningStorage';
import { getAllAttempts } from '@/lib/storage';
import type { Catalog } from '@/lib/learningCatalog';
import { matchesLevel, resumable, studyLevel, studySuggestion, type StudyData } from '@/lib/study';
import { useStudyData } from './useStudy';
import { StudyLevelPicker } from './StudyLevelPicker';

const icons: Record<string, typeof BookOpen> = {
  tango: Headphones,
  ono: MessagesSquare,
  'verb-forms': BookOpen,
  keigo: Users,
  translation: Languages,
  exam: ClipboardList,
};

export function LearningCards({
  catalog,
  data,
  grouped = false,
}: {
  catalog: Catalog;
  data: StudyData;
  grouped?: boolean;
}) {
  const [history, setHistory] = useState<Record<string, number>>({});
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    const progress = getLearningProgress();
    const attempts = getAllAttempts();
    const exams = catalog.find((c) => c.id === 'exam')?.ids;
    setIds(
      attempts
        .filter(
          (a) =>
            a.status === 'in_progress' && (Object.keys(a.answers).length || a.flaggedQuestionIds?.length),
        )
        .map((a) => 'exam:' + a.attemptId),
    );
    const counts: Record<string, number> = {
      'verb-forms': new Set(progress.completedVerbLessons).size,
      keigo: new Set(progress.completedKeigoLessons).size,
      exam: new Set(
        attempts.filter((a) => a.status === 'completed' && exams?.includes(a.examId)).map((a) => a.examId),
      ).size,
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
          .map((k) => k.replace(/:(word|example)$/, '')),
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
  const sessions = resumable(data, 0, ids);
  const level = studyLevel(data);
  const focus = studySuggestion(data, catalog).id;
  const courses = catalog.filter((c) => matchesLevel(c.id, level))
    .sort((a, b) => Number(b.id === focus) - Number(a.id === focus));
  const groups = grouped
    ? Array.from(new Set(courses.filter(c => c.id !== 'exam').map(c => c.group)))
    : ['Khám phá nội dung học'];
  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group}>
          <h2 className="mb-3">{group}</h2>
          <div className={'grid gap-3 sm:grid-cols-2 ' + (grouped ? '' : 'lg:grid-cols-3')}>
            {courses
              .filter((c) => !grouped || c.group === group)
              .map((c) => {
                const Icon = icons[c.id];
                const count = Math.min(history[c.id] || 0, c.total);
                const session = sessions.find((s) =>
                  s.id.startsWith((c.group === 'Ngữ pháp' ? 'grammar:' : '') + c.id + ':'),
                );
                return (
                  <article className="catalog-card" key={c.href}>
                    <Link href={c.href} className="block space-y-2">
                      <div className="flex items-center gap-3">
                        <span className="lesson-number">
                          <Icon size={20} />
                        </span>
                        <div className="flex-1">
                          <h3 className="font-bold">{c.title}</h3>
                          <p className="text-xs font-medium text-emerald-700">
                            {c.id === 'tango' ? 'Riêng N3' : 'Học chung'}
                            {c.id === focus && ' · Gợi ý cho bạn'}
                          </p>
                        </div>
                        <ArrowRight size={16} aria-hidden />
                      </div>
                      <p className="text-sm text-slate-600">{c.description}</p>
                      <p className="text-sm text-emerald-800">
                        {count ? count + '/' : ''}
                        {c.total.toLocaleString('vi-VN')} {c.unit} {count ? c.action : '· ' + c.detail}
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
        </section>
      ))}
    </div>
  );
}

export function LearningHub({ catalog }: { catalog: Catalog }) {
  const { data, ready } = useStudyData();
  if (!ready) return <p role="status" className="p-4">Đang đọc tiến độ…</p>;
  const level = studyLevel(data);
  const active = resumable(data, 0, []).find((s) => matchesLevel(s.id, level));
  const suggestion = studySuggestion(data, catalog);
  return (
    <div className="study-page space-y-6">
      <header className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1>Học bài</h1>
          <p className="mt-1 text-slate-600">Tango dành riêng cho N3. Các bài khác dùng chung tiến độ.</p>
        </div>
        <StudyLevelPicker level={level} />
      </header>
      {active ? (
        <div className="study-banner flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow">{active.topic} · Đang học</p>
            <h2>{active.title}</h2>
          </div>
          <Link href={active.href} className="study-primary">
            Học tiếp <ArrowRight />
          </Link>
        </div>
      ) : (
        <div className="study-banner flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow">Gợi ý cho bạn · {level}</p>
            <h2>{suggestion.title}</h2>
          </div>
          <Link href={suggestion.href} className="study-primary">Bắt đầu <ArrowRight /></Link>
        </div>
      )}
      <LearningCards catalog={catalog} data={data} grouped />
      <Link href="/flashcards" className="study-back">
        Quản lý flashcard cá nhân <ArrowRight />
      </Link>
    </div>
  );
}
