'use client';
import { learnerStorage } from '@/lib/learnerStorage';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useStudyData } from './useStudy';
import {
  dayKey,
  needsReview,
  lessonStatus,
  resumable,
  retests,
  matchesLevel,
  studyLevel,
  studySuggestion,
  type StudyItem,
  type StudySession,
} from '@/lib/study';
import { getAllAttempts, getAllFlashcards, isCardDueToday } from '@/lib/storage';
import { getLearningProgress } from '@/lib/learningStorage';
import type { Catalog } from '@/lib/learningCatalog';
import { LearningCards } from './LearningCards';
import { StudyLevelPicker } from './StudyLevelPicker';
import { useAccount } from './AccountProvider';
import StudyCalendar from './StudyCalendar';
import StudyPlan from './StudyPlan';
import { ArrowRight, BookmarkCheck, RotateCcw } from 'lucide-react';
import { gradeSchema, gradeTotal } from '@/lib/translation-grading';

const modeNames: Record<string, string> = {
  list: 'Danh sách',
  quiz: 'Trắc nghiệm',
  flashcards: 'Flashcard',
  dictation: 'Chép chính tả',
  exercise: 'Bài tập',
  word: 'Nghe–gõ từ',
  example: 'Nghe–gõ câu',
  'vi-ja': 'Việt → Nhật',
  'ja-vi': 'Nhật → Việt',
  practice: 'Luyện tập',
  exam: 'Thi thử',
};
export default function StudyOverview({
  variant = 'home',
  catalog,
}: {
  catalog?: Catalog;
  variant?: 'home' | 'review' | 'progress';
}) {
  const { data, ready } = useStudyData();
  const { user } = useAccount();
  const level = studyLevel(data);
  const suggestion = studySuggestion(data, catalog);
  const included = (id: string) => variant !== 'home' || matchesLevel(id, level);
  const [legacyReviews, setLegacyReviews] = useState<StudyItem[]>([]);
  const [examSessions, setExamSessions] = useState<StudySession[]>([]);
  const [cardIds, setCardIds] = useState<string[]>([]);
  const [filter, setFilter] = useState('Tất cả');
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    const error = () => setStorageError(true);
    window.addEventListener('study-storage-error', error);
    const attempts = getAllAttempts();
    setCardIds(getAllFlashcards().map((c) => 'card:' + c.id));
    setExamSessions(
      attempts
        .filter(
          (a) =>
            a.status === 'in_progress' && (Object.keys(a.answers).length || a.flaggedQuestionIds?.length),
        )
        .map((a) => ({
          id: 'exam:' + a.attemptId,
          topic: 'Luyện đề',
          title: a.examTitle || a.examId,
          mode: a.mode,
          href: `/practice/${a.examId}?mode=${a.mode}`,
          position: Object.keys(a.answers).length,
          total: 0,
          updatedAt: a.startedAt,
        })),
    );
    const old: StudyItem[] = getAllFlashcards()
      .filter((c) => isCardDueToday(c) || c.state === 'learning')
      .map((c) => ({
        id: 'card:' + c.id,
        topic: 'Flashcard cá nhân',
        lessonId: c.examId || 'cards',
        label: c.word,
        href: '/flashcards?target=' + encodeURIComponent(c.id),
        correct: false,
        due: c.dueDate,
        streak: 0,
        updatedAt: c.lastReviewed || c.addedAt,
      }));
    const progress = getLearningProgress();
    for (const id of progress.savedWrongQuizIds) {
      const q = [...progress.quizHistory].reverse().find((q) => q.quizId === id);
      if (q)
        old.push({
          id: 'grammar:' + id,
          topic: 'Ngữ pháp',
          lessonId: q.formId || q.topicId || q.module,
          label: `Câu cần ôn · ${q.formId || q.topicId || q.module}`,
          href: `/learn/${q.module}/${q.formId || q.topicId || ''}?target=${encodeURIComponent(id)}#practice`,
          correct: false,
          due: dayKey(),
          streak: 0,
          updatedAt: q.timestamp,
        });
    }
    let cancelled = false;
    async function loadLegacy() {
      try {
        for (const key of learnerStorage.keys()) {
          if (!key?.startsWith('vuyanh-translation-v2:')) continue;
          try {
            const [, lesson, direction] = key.split(':');
            const saved = JSON.parse(learnerStorage.getItem(key) || 'null');
            if (!Array.isArray(saved?.rows)) continue;
            saved.rows.forEach((row: { grade?: unknown }, i: number) => {
              const grade = gradeSchema.safeParse(row?.grade);
              if (grade.success && gradeTotal(grade.data) < 8)
                old.push({
                  id: `translation:${lesson}:${direction}:${i}`,
                  topic: 'Luyện dịch',
                  lessonId: 'translation:' + lesson,
                  label: lesson + ' · Câu ' + (i + 1),
                  href: `/learn/translation?lesson=${encodeURIComponent(lesson)}&direction=${direction}&sentence=${i}`,
                  correct: false,
                  due: dayKey(),
                  streak: 0,
                  updatedAt: '',
                });
            });
          } catch {
            /* Preserve invalid original worksheets. */
          }
        }
      } catch {
        setStorageError(true);
      }
      try {
        const raw = JSON.parse(learnerStorage.getItem('vuyanh-tango-n3-progress-v1') || '{}');
        if (Object.values(raw).some((v: any) => v?.wrong)) {
          const custom = learnerStorage.getItem('vuyanh-tango-n3-custom-data-v1');
          const chapters = custom
            ? JSON.parse(custom)
            : await fetch('/data/tango_n3.json').then((r) => r.json());
          for (const chapter of chapters)
            for (const unit of chapter.units)
              for (const word of unit.words) {
                for (const mode of ['word', 'example']) {
                  const attempt = raw[word.id + ':' + mode];
                  if (attempt?.wrong)
                    old.push({
                      id: 'tango:' + word.id + ':' + mode,
                      topic: 'Tango N3',
                      lessonId: 'tango:' + chapter.chapterId + ':' + unit.unitId,
                      label: word.kanji + (mode === 'example' ? ' · Câu ví dụ' : ' · Từ vựng'),
                      href:
                        '/learn/tango?chapter=' +
                        chapter.chapterId +
                        '&unit=' +
                        unit.unitId +
                        '&mode=' +
                        mode +
                        '&target=' +
                        encodeURIComponent(word.id),
                      correct: false,
                      due: dayKey(),
                      streak: 0,
                      updatedAt: attempt.lastStudied,
                    });
                }
              }
        }
        const exams = await Promise.all(
          Array.from(new Set(attempts.filter((a) => a.status === 'completed').map((a) => a.examId))).map(
            async (id) => {
              try {
                const r = await fetch(`/data/exams/${id}.json`);
                return r.ok ? await r.json() : null;
              } catch {
                return null;
              }
            },
          ),
        );
        const seen = new Set<string>();
        for (const attempt of [...attempts]
          .filter((a) => a.status === 'completed')
          .sort((a, b) => (b.submittedAt || b.startedAt).localeCompare(a.submittedAt || a.startedAt))) {
          const exam = exams.find((e) => e?.id === attempt.examId);
          if (!exam) continue;
          for (const q of exam.questions) {
            const key = 'exam:' + attempt.examId + ':' + q.id;
            if (seen.has(key) || !attempt.answers[q.id]) continue;
            seen.add(key);
            if (attempt.answers[q.id] !== q.correctOptionId)
              old.push({
                id: key,
                topic: 'Câu hỏi đề thi',
                lessonId: attempt.examId,
                label: `${exam.title} · Câu ${q.number}`,
                href: '/review#' + encodeURIComponent(key),
                correct: false,
                due: dayKey(),
                streak: 0,
                updatedAt: attempt.submittedAt || attempt.startedAt,
              });
          }
        }
      } catch {
        /* Legacy source is optional; never modify unreadable originals. */
      }
      if (!cancelled) setLegacyReviews(old);
    }
    void loadLegacy();
    return () => {
      cancelled = true;
      window.removeEventListener('study-storage-error', error);
    };
  }, []);
  const sessions = [
    ...resumable(
      data,
      cardIds.length,
      examSessions.map((s) => s.id),
    ),
    ...examSessions.filter((s) => !data.sessions[s.id]),
  ].filter(s => included(s.id)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const active = sessions[0];
  const items = Object.values(data.items);
  const merged = new Map(legacyReviews.map((i) => [i.id, i]));
  for (const item of items) {
    if (item.id.startsWith('tango:') && !/:(word|example)$/.test(item.id)) {
      const id = item.id + ':' + (item.href.includes('mode=example') ? 'example' : 'word');
      if (!data.items[id])
        merged.set(id, { ...item, id, href: item.href + '&target=' + encodeURIComponent(item.id.slice(6)) });
    } else merged.set(item.id, item);
  }
  const reviews = Array.from(merged.values())
    .filter((i) => included(i.id) && needsReview(i) && (!i.id.startsWith('card:') || cardIds.includes(i.id)))
    .sort(
      (a, b) =>
        Number(a.correct === true) - Number(b.correct === true) || (b.mistakes || 0) - (a.mistakes || 0),
    );
  const followUps = retests(data);
  const total = reviews.length + followUps.length;
  const topics = Array.from(
    new Set([...reviews.map((i) => i.topic), ...followUps.map(() => 'Tượng hình – tượng thanh')]),
  );
  const selected = topics.includes(filter) ? filter : 'Tất cả';
  const visible = reviews.filter((i) => selected === 'Tất cả' || i.topic === selected);
  const repeated = items
    .filter((i) => (i.mistakes || 0) >= 2 && (!i.id.startsWith('card:') || cardIds.includes(i.id)))
    .sort((a, b) => b.mistakes! - a.mistakes!)
    .slice(0, 5);
  function title(id: string) {
    return (
      data.lessons[id]?.title ||
      Object.values(data.sessions).find((s) => s.id.startsWith(id + ':'))?.title ||
      (id.startsWith('ono:') ? 'Tượng hình – tượng thanh · ' + (id.split('-').pop() || '') : 'Ngữ pháp')
    );
  }
  function link(i: StudyItem) {
    if (i.id.startsWith('exam:')) return '/review#' + i.id;
    if (i.id.startsWith('grammar:') && !i.href.includes('target='))
      return i.href.split('#')[0] + '?target=' + encodeURIComponent(i.id.slice(8)) + '#practice';
    if (i.id.startsWith('card:')) return '/flashcards?target=' + encodeURIComponent(i.id.slice(5));
    if (i.id.startsWith('ono:') && !i.href.includes('target='))
      return i.href + '&target=' + encodeURIComponent(i.id.slice(4));
    return i.href;
  }
  const testLink = (id: string) =>
    '/learn/onomatopoeia?lesson=' + encodeURIComponent(id.slice(4)) + '&mode=quiz';
  if (!ready)
    return (
      <p role="status" className="p-4">
        Đang đọc tiến độ trên thiết bị…
      </p>
    );
  const nextAction = reviews.length
    ? link(reviews[0])
    : followUps.length
      ? testLink(followUps[0].id)
      : active?.href || suggestion.href;
  const resume = (
    <section className="study-banner space-y-3">
      <p className="eyebrow flex gap-2 items-center">
        <BookmarkCheck size={17} />
        {active ? 'Học tiếp · ' + active.topic : 'Gợi ý cho bạn · ' + level}
      </p>
      {active ? (
        <>
          <h2>{active.title}</h2>
          <p>
            {modeNames[active.mode] || active.mode} ·{' '}
            {active.total
              ? Math.min(active.position + 1, active.total) + '/' + active.total
              : active.position + ' câu đã trả lời'}
          </p>
          <Link href={active.href} className="study-primary">
            Tiếp tục học <ArrowRight />
          </Link>
          {sessions.length > 1 && (
            <details>
              <summary>Các phiên khác ({sessions.length - 1})</summary>
              <ul className="mt-3 space-y-2">
                {sessions.slice(1).map((s) => (
                  <li key={s.id}>
                    <Link className="study-back" href={s.href}>
                      {s.topic} · {s.title} · {modeNames[s.mode] || s.mode}
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      ) : (
        <>
          <h2>{suggestion.title}</h2>
          <p>{suggestion.description}</p>
          <div className="flex flex-wrap gap-2">
            <Link href={suggestion.href} className="study-primary">
              Bắt đầu học <ArrowRight />
            </Link>
            <Link className="study-secondary" href="/learn">
              Chọn bài khác
            </Link>
          </div>
        </>
      )}
    </section>
  );
  const review = (
    <section className="study-surface space-y-3">
      <h2 className="flex items-center gap-2">
        <RotateCcw size={19} />
        Ôn tập hôm nay
      </h2>
      {reviews.length > 0 && <p>{reviews.length} mục cần củng cố hoặc đến hạn ôn.</p>}
      {followUps.length > 0 && <p>{followUps.length} bài cần kiểm tra lại để cập nhật mức độ nắm bài.</p>}
      {reviews.length > 0 && (
        <p className="text-sm text-slate-600 line-clamp-2">Ưu tiên · {reviews[0].label}</p>
      )}
      <Link className="study-primary" href={nextAction}>
        {reviews.length ? 'Ôn ngay' : 'Kiểm tra lại'} <ArrowRight />
      </Link>
      <Link className="study-back ml-3" href="/review">
        Xem tất cả
      </Link>
    </section>
  );
  const plan = (
    <StudyPlan
      data={data}
      showStreak={variant !== 'home'}
      href={nextAction}
      action={total ? 'Ôn tập' : active ? 'Học tiếp' : 'Học bài mới'}
    />
  );
  const retestList = followUps.map((l) => (
    <li key={l.id} className="review-row">
      <div>
        <strong>{title(l.id)}</strong>
        <p className="text-sm">Đã ôn từ, cần kiểm tra lại mức độ nắm bài.</p>
      </div>
      <Link className="study-secondary" href={testLink(l.id)}>
        Kiểm tra lại toàn bài
      </Link>
    </li>
  ));
  return (
    <div className="space-y-6">
      {storageError && (
        <p role="alert">
          Không lưu được dữ liệu trên trình duyệt này. Giữ trang mở để tránh mất phiên hiện tại.
        </p>
      )}
      {variant === 'home' && (
        <>
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1 basis-72">
              <h1 className="break-words">{user ? `Chào ${user.name}!` : 'Góc học tập của bạn'}</h1>
              <p className="mt-1 text-slate-600">
                {user?.goal || 'Chọn cấp độ để nhận gợi ý bài học hôm nay.'}
              </p>
            </div>
            <StudyLevelPicker level={level} />
          </header>
          <StudyCalendar data={data} />
          <div className="grid gap-4 md:grid-cols-2">
            {total && !active ? review : resume}
            {total && active ? review : plan}
          </div>
          {!!total && !!active && plan}
        </>
      )}
      {variant === 'progress' && (
        <div className={'grid gap-4 ' + (total || active ? 'md:grid-cols-2' : '')}>
          {plan}
          {total ? review : active ? resume : null}
        </div>
      )}
      {variant === 'home' && catalog && <LearningCards catalog={catalog} data={data} />}
      {variant === 'review' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2>Việc cần ôn hôm nay</h2>
            <Link href="/flashcards" className="study-secondary">
              Flashcard cá nhân
            </Link>
          </div>
          {topics.length > 1 && (
            <div className="flex gap-2 flex-wrap">
              {['Tất cả', ...topics].map((t) => (
                <button
                  key={t}
                  aria-pressed={selected === t}
                  className={selected === t ? 'study-primary' : 'study-secondary'}
                  onClick={() => setFilter(t)}
                >
                  {t}
                </button>
              ))}
            </div>
          )}
          {total ? (
            <ul className="study-surface divide-y">
              {(selected === 'Tất cả' || selected === 'Tượng hình – tượng thanh') && retestList}
              {visible.map((i) => (
                <li key={i.id} className="review-row">
                  <div>
                    <p className="font-semibold">{i.label}</p>
                    <p className="text-sm text-slate-600">
                      {i.topic} · {i.correct === true ? 'Đến hạn ôn' : 'Cần củng cố'}
                    </p>
                  </div>
                  <Link href={link(i)} className="study-secondary">
                    Ôn ngay
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="study-banner">
              Hôm nay chưa có mục cần ôn.{' '}
              <Link className="study-back" href="/learn">
                Chọn bài mới <ArrowRight />
              </Link>
            </div>
          )}
        </section>
      )}
      {variant === 'progress' && (
        <>
          <section className="study-surface space-y-3">
            <h2>Mức độ nắm bài</h2>
            <p className="text-sm text-slate-600">
              Với từ tượng hình – tượng thanh, cần kiểm tra đủ bài và đạt ít nhất 80% số từ. Một từ chỉ đạt
              khi đúng ở mọi ngữ cảnh. Tự đánh giá thẻ không thay đổi điểm kiểm tra.
            </p>
            <ul className="divide-y">
              {Object.values(data.lessons)
                .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
                .map((l) => {
                  const due = reviews.find((i) => i.lessonId === l.id);
                  const weak = Object.entries(l.answers || {})
                    .filter(([, ok]) => !ok)
                    .map(([id]) => data.items['ono:' + id]?.label)
                    .filter(Boolean);
                  return (
                    <li key={l.id} className="review-row">
                      <div>
                        <strong>
                          {title(l.id)} · {lessonStatus(data, l.id)}
                        </strong>
                        {l.accuracy !== undefined && (
                          <p className="text-sm">
                            {l.questions
                              ? 'Lần kiểm tra toàn bài ' + l.score + '/' + l.questions + ' câu · '
                              : ''}
                            Hiện đạt{' '}
                            {l.answers
                              ? Object.values(l.answers).filter(Boolean).length +
                                '/' +
                                Object.keys(l.answers).length +
                                ' từ · '
                              : ''}
                            {Math.round(l.accuracy * 100)}%
                          </p>
                        )}
                        {!!weak.length && (
                          <p className="text-amber-800 text-sm">Cần kiểm tra lại · {weak.join('、')}</p>
                        )}
                      </div>
                      {due ? (
                        <Link className="study-secondary" href={link(due)}>
                          Ôn ngay
                        </Link>
                      ) : lessonStatus(data, l.id) === 'Cần ôn' && l.id.startsWith('ono:') ? (
                        <Link className="study-secondary" href={testLink(l.id)}>
                          Kiểm tra lại
                        </Link>
                      ) : null}
                    </li>
                  );
                })}
            </ul>
            {!Object.keys(data.lessons).length && <p>Kết quả sẽ xuất hiện khi bạn hoàn thành một bài học.</p>}
          </section>
          {!!repeated.length && (
            <section className="study-surface">
              <h2>Hay trả lời sai</h2>
              <ul className="divide-y">
                {repeated.map((i) => (
                  <li className="review-row" key={i.id}>
                    <Link className="study-back" href={link(i)}>
                      {i.label}
                    </Link>
                    <span>{i.mistakes} lần sai</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {Object.keys(data.days).length > 0 && (
            <details className="study-surface">
              <summary>Hoạt động theo ngày</summary>
              <ul className="divide-y">
                {Object.entries(data.days)
                  .sort(([a], [b]) => b.localeCompare(a))
                  .slice(0, 14)
                  .map(([day, d]) => (
                    <li key={day} className="review-row">
                      <span>{day}</span>
                      <span>
                        {Math.floor(d.seconds / 60)} phút · {d.learned.length} mục mới · {d.reviewed.length}{' '}
                        đã ôn{d.lessons?.length ? ` · ${d.lessons.length} bài đã học` : ''}
                      </span>
                    </li>
                  ))}
              </ul>
            </details>
          )}
        </>
      )}
    </div>
  );
}
