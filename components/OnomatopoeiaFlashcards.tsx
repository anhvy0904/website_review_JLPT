'use client';

import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useSessionSnapshot, useStudySession } from './useStudy';
import { dayKey, progressPercent, recordLesson, recordStudyItem, type StudyItem } from '@/lib/study';
import { calculateNextReview, intervalLabel, type FlashcardRating } from '@/lib/storage';
import { plainJapanese, type StudyEntry } from '@/lib/onomatopoeia';
import { vocabulary, type Course } from '@/lib/vocabulary';
import { CardContext, Countdown, hanViet, RatingButtons, useDueClock, useHanViet } from './FlashcardTools';
import { Frog } from './Frog';
import StudyBreak from './StudyBreak';

export default function OnomatopoeiaFlashcards({
  entries, items, lessonId, lessonTitle, course, reviewMode, href, target, endControls,
}: {
  entries: StudyEntry[];
  items: Record<string, StudyItem>;
  lessonId: string;
  lessonTitle: string;
  course: Course;
  reviewMode: boolean;
  href: string;
  target: string;
  endControls: React.ReactNode;
}) {
  const { prefix, title: topic, path } = vocabulary[course];
  const sessionId = lessonId + ':flashcards' + (reviewMode ? (target ? ':' + target : '') + ':review' : '');
  const scope = reviewMode && !target ? sessionId + ':' + entries.map(e => e.id).join(',') : sessionId;
  const [paused, setPaused] = useState(false);
  const [active, setActive] = useState('');
  const [flipped, setFlipped] = useState(false);
  const [extra, setExtra] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const hv = useHanViet();
  const snapshot = { active, flipped, extra };
  type Saved = typeof snapshot | { finished: boolean; queue: StudyEntry[]; index: number; flipped: boolean };
  const persisted = useSessionSnapshot<Saved>(
    'jlptn3:v2:session:' + scope,
    snapshot,
    saved => {
      // Retain the position of a legacy session without keeping copies of the book.
      if ('queue' in saved && saved.finished) return;
      setActive('queue' in saved ? saved.queue[saved.index].id : saved.active);
      setFlipped(saved.flipped);
      setExtra('extra' in saved ? saved.extra : []);
    },
    (value): value is Saved => {
      const v = value as Saved;
      if (!v || typeof v !== 'object' || typeof v.flipped !== 'boolean') return false;
      if ('queue' in v) return Array.isArray(v.queue) && Number.isInteger(v.index) &&
        typeof v.queue[v.index]?.id === 'string';
      return typeof v.active === 'string' && Array.isArray(v.extra) && v.extra.every(id => typeof id === 'string');
    },
  );
  const now = Date.now();
  const today = dayKey();
  const schedule = (entry: StudyEntry) => items[prefix + entry.id]?.flashcard;
  const upcoming = entries.map(e => schedule(e)?.dueAt).filter((at): at is number => !!at && at > now);
  const deadline = Math.min(...upcoming);
  useDueClock(deadline);
  const ready = entries.filter(e => {
    const s = schedule(e);
    if (!s || extra.includes(e.id)) return true;
    const result = items[prefix + e.id];
    if (reviewMode && result.updatedAt > s.lastReviewed && result.correct === false) return true;
    return s.dueAt ? s.dueAt <= now : s.dueDate <= today;
  });
  const urgent = ready.filter(e => schedule(e)?.dueAt && schedule(e)!.dueAt! <= now)
    .sort((a,b) => schedule(a)!.dueAt! - schedule(b)!.dueAt!);
  const card = ready.find(e => e.id === active) || urgent[0] || ready.find(e => schedule(e)) || ready[0];
  // A deadline never replaces a card while the learner is reading it.
  useEffect(() => {
    if (persisted.ready && active !== (card?.id || '')) {
      setActive(card?.id || '');
      setFlipped(false);
    }
  }, [persisted.ready, card?.id, active]);
  const seen = entries.filter(e => schedule(e) && !extra.includes(e.id)).length;
  const touch = useStudySession({
    id: sessionId, topic, title: lessonTitle, mode: 'flashcards', href,
    position: seen, total: entries.length, finished: !card && !upcoming.length,
  }, persisted.ready && !!entries.length);

  function rate(rating: FlashcardRating) {
    if (!flipped || !card) return;
    touch();
    const next = calculateNextReview(schedule(card) || {}, rating);
    const count = seen + Number(!schedule(card) || extra.includes(card.id));
    recordStudyItem({
      id: prefix + card.id, topic, lessonId, label: card.word,
      href: path + '?lesson=' + encodeURIComponent(lessonId.slice(course.length + 1)) +
        '&mode=flashcards&review=1&target=' + encodeURIComponent(card.id),
      correct: rating === 'again' ? false : rating === 'hard' ? null : true,
      flashcard: next,
    });
    setPaused(false);
    setMessage(card.word + ' · Ôn sau ' + intervalLabel(next));
    setExtra(previous => previous.filter(id => id !== card.id));
    setActive('');
    setFlipped(false);
    if (count === entries.length && count > seen) recordLesson(lessonId, undefined, undefined, false, lessonTitle);
    if (count < entries.length && count > seen && count % 10 === 0) setPaused(true);
  }
  function restart() {
    touch();
    setExtra(entries.map(e => e.id));
    setActive(entries[0].id);
    setFlipped(false);
    setMessage('');
  }
  if (!persisted.ready) return <p role="status">Đang khôi phục thẻ…</p>;
  if (!entries.length) return <p className="study-surface">Bài này chưa có từ vựng.</p>;
  if (paused && !urgent.length)
    return <StudyBreak position={seen} total={entries.length} onContinue={() => { touch(); setPaused(false); }} />;
  if (!card)
    return (
      <section className="study-surface space-y-4 text-center">
        <Frog pose={upcoming.length ? 'sleep' : 'cheer'} className="w-20 mx-auto" />
        <h2>{upcoming.length ? 'Đã xem hết lượt này' : 'Đã ôn hết thẻ đến hạn'}</h2>
        {upcoming.length > 0 && <div>
          <Countdown at={deadline} />
          <p className="text-sm">{upcoming.length} thẻ đang chờ. Thẻ đến hạn sẽ tự hiện ở đây.</p>
        </div>}
        {message && <p role="status">{message}</p>}
        {persisted.error && <p role="alert">{persisted.error}</p>}
        <button onClick={restart} className="study-secondary">Ôn tất cả ngay</button>
        {endControls}
      </section>
    );

  const reading = hv.visible && hanViet(card.word);
  const dialogue = card.conversations.flatMap(c => c.dialogues).find(d => d.ja.includes('_' + card.word) ||
    plainJapanese(d.ja).includes(card.word)) || card.conversations[0]?.dialogues[0];
  return (
    <section className="rounded-3xl border bg-white p-3 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
        {hv.control}
        <button onClick={restart} className="flex items-center gap-2">
          <RotateCcw size={16} /> Ôn lại từ đầu
        </button>
      </div>
      {persisted.error && <p role="alert">{persisted.error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-1 text-sm">
        <span>Đã xem {seen}/{entries.length} thẻ · {progressPercent(seen, entries.length)}</span>
        {upcoming.length > 0 && <Countdown at={deadline} />}
      </div>
      <progress aria-label="Tiến độ flashcard" value={seen} max={entries.length} className="w-full" />
      <div className={'rounded-2xl border p-3 sm:p-4 space-y-3 text-center ' +
        (flipped ? 'border-emerald-200 bg-emerald-50' : 'border-lime-200 bg-lime-50')}>
        <button type="button" className={'w-full space-y-2 ' + (flipped ? '' : 'min-h-48')}
          onClick={() => { touch(); setFlipped(!flipped); }} aria-expanded={flipped}>
          <span className="block text-sm text-emerald-900">
            {flipped ? 'Lật về mặt từ tiếng Nhật' : schedule(card)?.dueAt ? 'Ôn lại · Lật thẻ xem nghĩa' : 'Lật thẻ xem nghĩa'}
          </span>
          <span className="block text-3xl font-bold text-emerald-950 font-japanese" lang="ja">{card.word}</span>
          {reading && <span className="inline-block rounded-full px-3 py-1 bg-white text-sm font-bold text-emerald-800">{reading}</span>}
          {flipped && <>
            {card.reading !== card.word && <span lang="ja" className="block text-lg text-emerald-800">{card.reading}</span>}
            <span className="block text-xl font-extrabold">{card.meaning}</span>
          </>}
        </button>
        {flipped && <CardContext word={card.word} sense={prefix + card.id}
          example={dialogue && {ja:plainJapanese(dialogue.ja), vi:dialogue.vi}} />}
      </div>
      {flipped && <RatingButtons schedule={schedule(card)} rate={rate} />}
      <p role="status" className="text-sm text-center text-slate-600">
        {message || 'Lật thẻ rồi chọn mức độ nhớ để hẹn lần ôn tiếp theo.'}
      </p>
    </section>
  );
}
