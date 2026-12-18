'use client';
import { useEffect, useState } from 'react';
import { Clock3, Eye, EyeOff, RotateCw, Volume2 } from 'lucide-react';
import { getHanViet } from '@/lib/hanviet';
import { readingNote } from '@/lib/vocabulary';
import { learnerStorage } from '@/lib/learnerStorage';
import { calculateNextReview, intervalLabel, type FlashcardRating, type ReviewCalculationResult } from '@/lib/storage';

const preference = 'jlptn3:v2:hanviet';
export function useHanViet() {
  const [visible, show] = useState(true);
  const [error, setError] = useState(false);
  useEffect(() => {
    try { show(learnerStorage.getItem(preference) !== '0'); } catch { setError(true); }
  }, []);
  function toggle() {
    show(!visible);
    try { learnerStorage.setItem(preference, visible ? '0' : '1'); } catch { setError(true); }
  }
  const Icon = visible ? Eye : EyeOff;
  return {
    visible,
    control: <div className="flex items-center flex-wrap gap-2">
      <button type="button" aria-pressed={visible} onClick={toggle}
        className="flex items-center gap-2 text-sm font-bold text-emerald-900 rounded-xl px-3 min-h-11 border bg-white aria-pressed:bg-violet-50 aria-pressed:text-violet-800">
        <Icon size={17} /> {visible ? 'Ẩn' : 'Hiện'} Hán Việt
      </button>
      {error && <span className="text-sm" role="alert">Chỉ áp dụng trong lần xem này.</span>}
    </div>,
  };
}

export function hanViet(word: string, saved?: string) {
  const readings = word.replace(/（([^）]+)）$/, '・$1').split(/[・／/]/).map(part => getHanViet(part)).filter(Boolean);
  const value = Array.from(new Set(readings)).join(' · ') || saved?.trim() || '';
  return /[一-龯ぁ-ヿ]/.test(value) ? '' : value;
}

const ratings = [
  ['again', 'Quên', 'border-red-200 bg-red-50 text-red-800'],
  ['hard', 'Khó', 'border-amber-300 bg-amber-50 text-amber-900'],
  ['good', 'Nhớ', 'border-emerald-800 bg-emerald-800 text-white'],
  ['easy', 'Dễ', 'border-sky-200 bg-sky-50 text-sky-900'],
] as const;
export function RatingButtons({ schedule, rate }: {
  schedule?: Partial<Omit<ReviewCalculationResult, 'lastReviewed'>>;
  rate: (rating: FlashcardRating) => void;
}) {
  return <div className="grid grid-cols-4 gap-1.5 sm:gap-3" role="group" aria-label="Hẹn lần ôn tiếp theo">
    {ratings.map(([key,label,style]) => (
      <button type="button" key={key} onClick={() => rate(key)}
        className={'rounded-xl border py-2 font-extrabold text-sm sm:text-base hover:shadow-md ' + style}>
        {label}
        <span className="block text-xs font-semibold">{intervalLabel(calculateNextReview(schedule || {}, key))}</span>
      </button>
    ))}
  </div>;
}

// Wake only at the next deadline. Keep ticking seconds local to the countdown.
export function useDueClock(deadline: number) {
  const [tick, refresh] = useState(0);
  useEffect(() => {
    function check() { refresh(n => n + 1); }
    const timer = Number.isFinite(deadline) ? window.setTimeout(check, Math.max(0, deadline - Date.now())) : undefined;
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [deadline, tick]);
  return tick;
}

export function Countdown({ at }: { at: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.ceil((at - now) / 1000));
  return <span className="inline-flex items-center gap-2 text-sm font-bold text-emerald-900 tabular-nums">
    <Clock3 size={16} /> Ôn lại sau {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2,'0')}
  </span>;
}

type Example = { ja: string; vi?: string };
type Context = { example: Required<Example>; phrases: { text: string; vi: string }[] };
type Lookup = Record<string, Context>;
let pending: Promise<Lookup> | undefined;

function CardContext({ word, reading, example, sense }: { word: string; reading: string; example?: Example; sense?: string }) {
  const [data, setData] = useState<Lookup>();
  const [error, setError] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    pending ??= fetch('/data/flashcard-context.json').then(res => {
      if (!res.ok) throw Error('Context unavailable');
      return res.json();
    }).catch(err => {
      pending = undefined;
      throw err;
    });
    pending.then(value => { if (active) setData(value); }).catch(() => {
      if (active) setError(true);
    });
    return () => { active = false; };
  }, [attempt]);

  const context = (sense ? data?.[sense] : undefined) ?? data?.['reading:' + word + ':' + reading] ?? data?.[word];
  const local = example?.ja && example.vi?.trim() ? example : undefined;
  // Keep the reviewed sentence and its phrase together. A dialogue can use a
  // different sense, or depend on another speaker's preceding line.
  const sentence = context?.example ?? (data || error ? local : undefined);
  return <div className="space-y-3 rounded-2xl bg-white p-4 text-left text-slate-800">
    {!!context?.phrases.length && <div>
      <h3 className="text-sm font-extrabold text-emerald-800">Cụm từ thường gặp</h3>
      <dl className="mt-1 divide-y divide-emerald-100">
        {context.phrases.map(p => <div key={p.text} className="grid gap-x-3 py-1 sm:grid-cols-2 sm:items-baseline">
          <dt lang="ja" className="font-japanese font-bold">{p.text}</dt>
          <dd className="text-slate-700">{p.vi}</dd>
        </div>)}
      </dl>
    </div>}
    {sentence?.vi && <div className="border-t border-emerald-100 pt-3">
      <h3 className="text-sm font-extrabold text-emerald-800">Ví dụ</h3>
      <p className="mt-1 font-japanese text-lg leading-relaxed" lang="ja">{sentence.ja}</p>
      <p className="mt-1 text-slate-700">{sentence.vi}</p>
    </div>}
    {error ? <p role="alert">Chưa tải được nội dung bổ sung.{' '}
      <button type="button" className="font-bold underline" onClick={() => { setError(false); retry(n => n + 1); }}>Thử lại</button>
    </p> : !data ? <p role="status">Đang tải cụm từ…</p> : !context &&
      <p className="text-sm text-slate-600">Chưa có cụm từ song ngữ cho thẻ này.</p>}
  </div>;
}

export function StudyCard({ card, flipped, flip, showHanViet, speak, example, sense }: {
  card: { word: string; reading: string; meaning: string; sinoVietnamese?: string };
  flipped: boolean;
  flip: () => void;
  showHanViet: boolean;
  speak: () => void;
  example?: Example;
  sense?: string;
}) {
  const hv = showHanViet && hanViet(card.word, card.sinoVietnamese);
  const note = flipped && readingNote(card.word, card.reading);
  return <section aria-label="Thẻ từ vựng" className="relative rounded-3xl border border-emerald-200 bg-emerald-50 p-3 text-center [overflow-wrap:anywhere] sm:p-5">
    <button type="button" onClick={flip} aria-expanded={flipped}
      className={'flex w-full flex-col items-center justify-center gap-3 rounded-xl pb-3 pt-2 ' + (flipped ? '' : 'min-h-64')}>
      <span className="inline-flex items-center gap-2 text-sm font-bold text-emerald-800">
        <RotateCw size={16} /> {flipped ? 'Về mặt trước' : 'Lật thẻ xem nghĩa'}
      </span>
      <span lang="ja" className={'max-w-full font-japanese font-bold text-emerald-950 ' +
        (flipped || card.word.length > 10 ? 'text-2xl sm:text-3xl' : 'text-4xl sm:text-5xl')}>{card.word}</span>
      {!flipped && hv && <span className="rounded-xl bg-violet-100 px-4 py-1 font-extrabold text-violet-800">
        <span className="sr-only">Hán Việt </span>{hv}
      </span>}
      {flipped && <>
        {card.reading && card.reading !== card.word && <span lang="ja" className="font-japanese text-lg text-emerald-800">{card.reading}</span>}
        <span className="text-xl font-extrabold text-slate-900">{card.meaning}</span>
        {note && <span className="max-w-prose rounded-xl bg-white px-3 py-2 text-left text-sm leading-relaxed text-slate-700">
          <strong className="text-emerald-800">Cách đọc </strong>{note}
        </span>}
      </>}
    </button>
    <button type="button" onClick={speak} aria-label="Nghe phát âm"
      className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full bg-white text-emerald-800 shadow-sm hover:bg-lime-100">
      <Volume2 size={20} />
    </button>
    {flipped && <CardContext word={card.word} reading={card.reading} sense={sense} example={example} />}
  </section>;
}
