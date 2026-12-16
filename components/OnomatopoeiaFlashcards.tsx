'use client';
import { progressPercent } from '@/lib/study';
import { useState } from 'react';
import { useSessionSnapshot, useStudySession } from './useStudy';
import { recordLesson, recordStudyItem } from '@/lib/study';
import { RotateCcw } from 'lucide-react';
import type { StudyEntry } from '@/lib/onomatopoeia';

import { vocabulary, type Course } from '@/lib/vocabulary';
import StudyBreak from './StudyBreak';

export default function OnomatopoeiaFlashcards({
  entries,
  lessonId,
  lessonTitle,
  course,
  reviewMode,
  href,
  target,
  endControls,
}: {
  entries: StudyEntry[];
  lessonId: string;
  lessonTitle: string;
  course: Course;
  reviewMode: boolean;
  href: string;
  target: string;
  endControls: React.ReactNode;
}) {
  const { prefix, title: topic, path } = vocabulary[course];
  const sessionId =
    lessonId + ':' + 'flashcards' + (reviewMode ? (target ? ':' + target : '') + ':review' : '');
  const [paused, setPaused] = useState(false);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [finished, setFinished] = useState(false);
  const [review, setReview] = useState<StudyEntry[]>([]);
  const [queue, setQueue] = useState(entries);
  const card = queue[index];
  const snapshot = { index, flipped, finished, review, queue };
  const scope = reviewMode && !target ? sessionId + ':' + entries.map((e) => e.id).join(',') : sessionId;
  const persisted = useSessionSnapshot(
    'jlptn3:v2:session:' + scope,
    snapshot,
    (saved) => {
      if (saved.finished) return;
      setIndex(saved.index);
      setFlipped(saved.flipped);
      setFinished(saved.finished);
      setReview(saved.review);
      setQueue(saved.queue);
    },
    (value): value is typeof snapshot => {
      const v = value as typeof snapshot;
      return (
        !!v &&
        Array.isArray(v.queue) &&
        v.queue.length > 0 &&
        v.queue.every((q) => entries.some((e) => e.id === q.id)) &&
        Array.isArray(v.review) &&
        Number.isInteger(v.index) &&
        v.index >= 0 &&
        v.index < v.queue.length &&
        typeof v.flipped === 'boolean' &&
        typeof v.finished === 'boolean'
      );
    },
  );
  const touch = useStudySession(
    {
      id: sessionId,
      topic,
      title: lessonTitle,
      mode: 'flashcards',
      href,
      position: finished ? queue.length : index,
      total: queue.length,
      finished,
    },
    persisted.ready && !!queue.length,
  );
  function rate(remembered: boolean | null) {
    if (!flipped) return;
    touch();
    recordStudyItem({
      id: prefix + card.id,
      topic,
      lessonId,
      label: card.word,
      href:
        path + '?lesson=' +
        encodeURIComponent(lessonId.slice(course.length + 1)) +
        '&mode=flashcards&review=1&target=' +
        encodeURIComponent(card.id),
      correct: remembered,
    });
    if (!remembered) setReview((previous) => [...previous, card]);
    if (index + 1 === queue.length) {
      setFinished(true);
      recordLesson(lessonId, undefined, undefined, false, lessonTitle);
    } else {
      if ((index + 1) % 10 === 0) setPaused(true);
      setIndex(index + 1);
      setFlipped(false);
    }
  }
  function restart(items: StudyEntry[]) {
    touch();
    setQueue(items);
    setIndex(0);
    setFlipped(false);
    setFinished(false);
    setReview([]);
  }
  if (!persisted.ready) return <p role="status">Đang khôi phục thẻ…</p>;
  if (!entries.length) return <p className="rounded-2xl bg-white p-8">Bài này chưa có từ vựng.</p>;
  if (paused)
    return (
      <StudyBreak
        position={index}
        total={queue.length}
        onContinue={() => {
          touch();
          setPaused(false);
        }}
      />
    );
  if (finished)
    return (
      <section className="rounded-3xl bg-white border p-8 text-center space-y-4">
        <h2 className="text-2xl font-bold text-emerald-900">Đã ôn hết flashcard · 100%</h2>
        <p>
          Bạn đã nhớ {queue.length - review.length}/{queue.length} thẻ trong lượt này.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            onClick={() => restart(entries)}
            className="rounded-xl bg-emerald-700 px-5 py-3 text-white font-semibold"
          >
            Ôn tất cả
          </button>
          {review.length > 0 && (
            <button
              onClick={() => restart(review)}
              className="rounded-xl border px-5 py-3 font-semibold text-emerald-800"
            >
              Ôn {review.length} thẻ chưa nhớ
            </button>
          )}
        </div>
        {endControls}
      </section>
    );
  return (
    <section className="rounded-3xl border bg-white p-3 sm:p-6 space-y-3">
      <div className="flex justify-between text-sm text-slate-600">
        <span>
          Thẻ {index + 1} / {queue.length} · {progressPercent(index, queue.length)}
        </span>
        <button onClick={() => restart(entries)} className="flex items-center gap-2">
          <RotateCcw className="h-4 w-4" />
          Ôn lại từ đầu
        </button>
      </div>
      {persisted.error && <p role="alert">{persisted.error}</p>}
      <progress
        aria-label="Tiến độ flashcard"
        value={index}
        max={queue.length}
        className="w-full h-2 accent-emerald-600"
      />
      <button
        onClick={() => {
          touch();
          setFlipped(!flipped);
        }}
        aria-label={flipped ? 'Lật về mặt từ tiếng Nhật' : 'Lật thẻ xem nghĩa'}
        className={`min-h-44 sm:min-h-64 w-full rounded-2xl border-2 p-4 text-center transition-colors ${flipped ? 'border-emerald-300 bg-emerald-50' : 'border-sky-200 bg-sky-50'}`}
      >
        <span className="block text-sm text-slate-500 mb-5">
          {flipped ? 'NGHĨA & CÁCH ĐỌC' : 'BẠN CÓ NHỚ TỪ NÀY?'}
        </span>
        <span className="block text-3xl font-bold text-emerald-950" lang={flipped ? 'vi' : 'ja'}>
          {flipped ? card.meaning : card.word}
        </span>
        {flipped && (
          <span lang="ja" className="mt-4 block text-lg text-emerald-800">
            {card.reading}
          </span>
        )}
        <span className="block mt-7 text-sm text-slate-500">Bấm thẻ hoặc nhấn Enter để lật</span>
      </button>
      <div className="grid grid-cols-3 gap-2 text-sm">
        <button
          disabled={!flipped}
          onClick={() => rate(false)}
          className="rounded-xl border border-amber-300 bg-amber-50 py-3 font-semibold text-amber-900 disabled:opacity-40"
        >
          Chưa nhớ
        </button>
        <button
          disabled={!flipped}
          onClick={() => rate(null)}
          className="rounded-xl border font-semibold disabled:opacity-40"
        >
          Phân vân
        </button>
        <button
          disabled={!flipped}
          onClick={() => rate(true)}
          className="rounded-xl bg-emerald-700 py-3 font-semibold text-white disabled:opacity-40"
        >
          Đã nhớ
        </button>
      </div>
      <p className="text-sm text-slate-500 text-center">
        Lật thẻ trước khi tự đánh giá. Đánh giá này giúp chọn từ cần ôn, không thay thế bài kiểm tra.
      </p>
    </section>
  );
}
