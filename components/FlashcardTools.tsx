'use client';
import { useEffect, useState } from 'react';
import { Clock3, Eye, EyeOff } from 'lucide-react';
import { getHanViet } from '@/lib/hanviet';
import { learnerStorage } from '@/lib/learnerStorage';
import { calculateNextReview, intervalLabel, type FlashcardRating, type ReviewCalculationResult } from '@/lib/storage';

const preference = 'jlptn3:v2:hanviet';
export function useHanViet() {
  const [visible, show] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    try { show(learnerStorage.getItem(preference) === '1'); } catch { setError(true); }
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
        className="flex items-center gap-2 text-sm font-bold text-emerald-900 rounded-xl px-3 border bg-white aria-pressed:bg-emerald-50">
        <Icon size={17} /> Hán Việt
        <span className="text-xs">{visible ? 'Bật' : 'Tắt'}</span>
      </button>
      {error && <span className="text-sm" role="alert">Chỉ áp dụng trong lần xem này.</span>}
    </div>,
  };
}

export function hanViet(word: string, saved?: string) {
  const value = saved && !/[一-龯]/.test(saved) ? saved : getHanViet(word);
  return /[一-龯]/.test(value) ? '' : value;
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

type Source = { id: string; author: string };
type Example = { ja: string; vi?: string; source?: Source };
type Context = { related?: boolean; example?: Example; phrases: {text:string; source?: Source}[] };
type Lookup = Record<string, Context>;
let pending: Promise<Lookup> | undefined;

export function CardContext({ word, example, sense }: { word: string; example?: Example; sense?: string }) {
  const [data, setData] = useState<Lookup>();
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    pending ??= fetch('/data/flashcard-context.json').then(res => {
      if (!res.ok) throw Error('Context unavailable');
      return res.json();
    });
    pending.then(value => { if (active) setData(value); }).catch(() => {
      pending = undefined;
      if (active) setError(true);
    });
    return () => { active = false; };
  }, []);
  const keys = [sense || '', word, ...word.replace('［ぉ］','').replace(/[［］\[\]\s]/g,'').replace(/（[^）]*）/g,'').split(/[・／/]/)];
  const context = keys.map(k => data?.[k]).find(c => c?.example || c?.phrases?.length);
  const sentence = example || context?.example;
  const phrases = context?.phrases || [];
  const sources = new Map<string, Source>();
  for (const s of [sentence?.source, ...phrases.map(p => p.source)]) if (s) sources.set(s.id,s);
  if (!sentence && !phrases.length && !error) return null;
  return <div className="text-left rounded-2xl bg-white border border-emerald-100 p-3 sm:p-4 space-y-3 text-slate-800 font-medium text-sm">
    {sentence && <div>
      <p className="font-extrabold text-emerald-800 mb-1">{!example && context?.related ? 'Ví dụ ngữ pháp từ cùng câu hỏi' : 'Ví dụ'}</p>
      <p className="font-japanese text-base leading-relaxed" lang="ja">{sentence.ja}</p>
      {sentence.vi && <p className="text-slate-600 mt-1">{sentence.vi}</p>}
    </div>}
    {!!phrases.length && <div>
      <p className="font-extrabold text-emerald-800 mb-1">{context?.related ? 'Mẫu câu trong đề' : 'Cụm từ liên quan'}</p>
      <div lang="ja" className="flex flex-wrap gap-2 font-japanese">
        {phrases.map(p => <span key={p.text} className="rounded-lg px-2 py-1 bg-lime-50">{p.text}</span>)}
      </div>
    </div>}
    {!!sources.size && <div className="flex flex-wrap gap-x-2 text-xs text-slate-500" onClick={e=>e.stopPropagation()}>
      Tatoeba · Câu và trích đoạn
      {Array.from(sources.values()).map(s => <a key={s.id} target="_blank" rel="noreferrer" className="underline"
        href={'https://tatoeba.org/vi/sentences/show/' + s.id}>{s.author} #{s.id}</a>)}
      <a target="_blank" rel="noreferrer" className="underline" href="https://creativecommons.org/licenses/by/2.0/fr/">CC BY 2.0 FR</a>
    </div>}
    {error && <p role="status">Chưa tải được nội dung bổ sung. Lật lại thẻ để thử lại.</p>}
  </div>;
}
