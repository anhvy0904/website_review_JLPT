'use client';
import { progressPercent } from '@/lib/study';
import { spokenReading } from '@/lib/vocabulary';
import { learnerStorage } from '@/lib/learnerStorage';

import { useEffect, useState } from 'react';
import { BookOpen, Check, Volume2 } from 'lucide-react';
import { useSessionSnapshot } from './useStudy';

type Entry = {
  id: string;
  word: string;
  reading: string;
  meaning: string;
  explanation: string;
  conversations: { context: string; dialogues: { speaker: string; ja: string; vi: string }[] }[];
};
const normalize = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');

function Japanese({ text, furigana }: { text: string; furigana: boolean }) {
  return (
    <span lang="ja" className="font-japanese leading-[2.4]">
      {text.split(/(_[^_]+_)/g).map((segment, i) => {
        const emphasized = segment.startsWith('_') && segment.endsWith('_');
        const content = (emphasized ? segment.slice(1, -1) : segment)
          .split(/(\[[^\]]+\]\([^)]+\))/g)
          .map((part, j) => {
            const match = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
            return match ? (
              furigana ? (
                <ruby key={j}>
                  {match[1]}
                  <rt className="text-xs">{match[2]}</rt>
                </ruby>
              ) : (
                match[1]
              )
            ) : (
              part
            );
          });
        return emphasized ? (
          <strong key={i} className="text-emerald-800">
            {content}
          </strong>
        ) : (
          <span key={i}>{content}</span>
        );
      })}
    </span>
  );
}

export default function OnomatopoeiaList({
  entries: source,
  lessonId,
  dueIds,
}: {
  entries: Entry[];
  lessonId: string;
  dueIds: string[];
}) {
  const course = lessonId.split(':')[0];
  const storageKey = 'jlptn3:v1:' + (course === 'ono' ? 'onomatopoeia' : course) + '-learned';
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [learned, setLearned] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [furigana, setFurigana] = useState(true);
  const [meaningVisible, setMeaningVisible] = useState(true);
  const [notice, setNotice] = useState('');
  const snapshot = { query, filter, furigana, meaningVisible };
  const persisted = useSessionSnapshot(
    'jlptn3:v2:session:' + lessonId + ':list',
    snapshot,
    (s) => {
      setQuery(s.query);
      setFilter(s.filter);
      setFurigana(s.furigana);
      setMeaningVisible(s.meaningVisible);
    },
    (value): value is typeof snapshot => {
      const s = value as typeof snapshot;
      return (
        !!s &&
        typeof s.query === 'string' &&
        ['all', 'new', 'learned', 'due'].includes(s.filter) &&
        typeof s.furigana === 'boolean' &&
        typeof s.meaningVisible === 'boolean'
      );
    },
  );
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(learnerStorage.getItem(storageKey) || '[]');
      if (Array.isArray(saved)) setLearned(saved.filter((id): id is string => typeof id === 'string'));
    } catch {
      setNotice('Không đọc được tiến độ đã lưu. Bạn vẫn có thể học trong phiên này.');
    }
    setReady(true);
    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, [storageKey]);
  function toggleLearned(id: string) {
    const next = learned.includes(id) ? learned.filter((item) => item !== id) : [...learned, id];
    setLearned(next);
    try {
      learnerStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      setNotice('Không lưu được tiến độ trên trình duyệt này.');
    }
  }
  function speak(word: string) {
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
      setNotice('Trình duyệt chưa hỗ trợ đọc tiếng Nhật.');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = 'ja-JP';
    utterance.rate = 0.8;
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find((v) => /^ja\b/i.test(v.lang));
    if (voices.length && !voice) {
      setNotice('Thiết bị chưa cài giọng tiếng Nhật. Hãy cài giọng Nhật để nghe phát âm.');
      return;
    }
    if (voice) utterance.voice = voice;
    utterance.onerror = () =>
      setNotice('Không phát được âm thanh. Hãy kiểm tra giọng tiếng Nhật trên thiết bị.');
    setNotice('Phát âm bằng giọng tiếng Nhật của thiết bị.');
    window.speechSynthesis.speak(utterance);
  }
  const entries = source.filter(
    (entry) =>
      (normalize(`${entry.word} ${entry.reading} ${entry.meaning}`).includes(normalize(query.trim())) ||
        (course === 'mimikara' && entry.id === query.trim())) &&
      (filter === 'all' ||
        (filter === 'due'
          ? dueIds.includes(entry.id)
          : filter === 'learned'
            ? learned.includes(entry.id)
            : !learned.includes(entry.id))),
  );
  const group = Math.max(0, Math.min(page, Math.ceil(entries.length / 10) - 1));
  return (
    <section className="space-y-3">
      <p className="text-sm font-semibold text-emerald-800">
        Tự đánh giá đã nhớ · {progressPercent(source.filter(e => learned.includes(e.id)).length, source.length)}
      </p>
      {persisted.error && <p role="alert">{persisted.error}</p>}
      <details className="rounded-xl border bg-white px-4 pb-2 space-y-3">
        <summary className="text-sm py-2 cursor-pointer font-semibold">
          Tìm và lọc · {entries.length}/{source.length} từ {query && '· ' + query}
        </summary>
        <div className="grid sm:grid-cols-[1fr_220px] gap-4">
          <label className="text-sm font-semibold text-slate-700">
            Tìm từ hoặc nghĩa tiếng Việt
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
              placeholder="Từ, cách đọc hoặc nghĩa tiếng Việt…"
              className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-base font-normal"
            />
          </label>
          <label className="text-sm font-semibold text-slate-700">
            Trạng thái
            <select
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setPage(0);
              }}
              className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-3 text-base font-normal"
            >
              <option value="all">Tất cả</option>
              <option value="due">Cần ôn</option>
              <option value="new">Chưa đánh dấu nhớ</option>
              <option value="learned">Tự đánh giá đã nhớ</option>
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-5 text-sm text-slate-700">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={furigana} onChange={(e) => setFurigana(e.target.checked)} />
            Hiện furigana
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={meaningVisible}
              onChange={(e) => setMeaningVisible(e.target.checked)}
            />
            Hiện nghĩa và bản dịch
          </label>
          <span aria-live="polite">{entries.length} kết quả</span>
          <span>
            Tự đánh giá đã nhớ {source.filter((entry) => learned.includes(entry.id)).length}/{source.length}{' '}
            từ trong phần này
          </span>
        </div>
        <p className="text-sm text-slate-500">
          Tiến độ được lưu trên trình duyệt này. Tự đánh giá không thay đổi điểm trắc nghiệm.
        </p>
      </details>
      {notice && (
        <p role="status" className="text-sm text-amber-800">
          {notice}
        </p>
      )}
      {entries.length > 10 && (
        <div className="flex gap-2 flex-wrap">
          {Array.from({ length: Math.ceil(entries.length / 10) }, (_, i) => (
            <button
              key={i}
              aria-pressed={i === group}
              className={i === group ? 'study-primary' : 'study-secondary'}
              onClick={() => setPage(i)}
            >
              Nhóm {i + 1}
            </button>
          ))}
        </div>
      )}
      {entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-10 text-center">
          <p>Không có từ phù hợp với bộ lọc.</p>
          <button
            onClick={() => {
              setQuery('');
              setFilter('all');
              setPage(0);
            }}
            className="mt-4 font-semibold text-emerald-800 underline"
          >
            Xem tất cả từ
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5 items-start">
          {entries.slice(group * 10, group * 10 + 10).map((entry) => (
            <article
              key={entry.id}
              className="rounded-2xl border border-emerald-100 bg-white p-5 sm:p-6 shadow-sm space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 lang="ja" className="font-japanese text-2xl font-bold text-emerald-950 break-words">
                    {entry.word}
                  </h2>
                  {furigana && entry.reading !== entry.word && (
                    <p lang="ja" className="text-slate-600">
                      {entry.reading}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => speak(spokenReading(entry.reading))}
                  aria-label={`Nghe ${entry.word}`}
                  className="rounded-full bg-emerald-50 p-3 text-emerald-800 hover:bg-emerald-100"
                >
                  <Volume2 className="h-5 w-5" />
                </button>
              </div>
              {meaningVisible && <p className="text-base font-medium text-slate-700">{entry.meaning}</p>}
              <button
                disabled={!ready}
                onClick={() => toggleLearned(entry.id)}
                aria-pressed={learned.includes(entry.id)}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold disabled:opacity-50 ${learned.includes(entry.id) ? 'bg-emerald-100 text-emerald-900 border-emerald-300' : 'text-slate-600 border-slate-200 hover:bg-slate-50'}`}
              >
                <Check className="h-4 w-4" />
                {learned.includes(entry.id) ? 'Tự đánh giá đã nhớ' : 'Tôi đã nhớ'}
              </button>
              {!!entry.conversations.length && <details className="border-t pt-4">
                <summary className="cursor-pointer font-semibold text-emerald-800">
                  <BookOpen className="mr-2 inline h-4 w-4" />
                  {course === 'tango' ? 'Câu ví dụ' : 'Cách dùng và hội thoại'}
                </summary>
                <div className="mt-4 space-y-5">
                  <p className="whitespace-pre-line text-base leading-relaxed text-slate-700">
                    {entry.explanation}
                  </p>
                  {entry.conversations.map((conversation, index) => (
                    <section key={index} className="rounded-xl bg-slate-50 p-4 space-y-3">
                      <h3 className="text-sm font-bold text-slate-600">{conversation.context}</h3>
                      {conversation.dialogues.map((line, i) => (
                        <div key={i} className="text-base">
                          <p>
                            {line.speaker && (
                              <span className="mr-2 font-semibold text-slate-500">{line.speaker}:</span>
                            )}
                            <Japanese text={line.ja} furigana={furigana} />
                          </p>
                          {meaningVisible && <p className="mt-1 text-slate-600 leading-relaxed">{line.vi}</p>}
                        </div>
                      ))}
                    </section>
                  ))}
                </div>
              </details>}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
