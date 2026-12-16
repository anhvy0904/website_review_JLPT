'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, RotateCcw, Volume2 } from 'lucide-react';
import { findWords, lessonKey, lessonPath, meaningChoices, wordKey, type MimiLesson, type MimiWord } from '@/lib/mimikara';
import { recordLesson, recordStudyItem, type StudyData } from '@/lib/study';
import { Frog } from './Frog';
import { useStudyData, useStudySession } from './useStudy';
import { useTangoAudio } from './useTangoAudio';

const modes = { list: 'Danh sách', flashcards: 'Flashcard', quiz: 'Trắc nghiệm' };
type Mode = keyof typeof modes;
type Props = { lesson: MimiLesson; hasNext: boolean };

export default function MimikaraPractice({ lesson, hasNext }: Props) {
  const params = useSearchParams();
  const selected = params.get('mode');
  const mode = selected === 'quiz' || selected === 'flashcards' ? selected : 'list';
  const target = lesson.words.find(w => w.id === Number(params.get('target')));
  const { data, ready } = useStudyData();
  const href = lessonPath(lesson.id);
  const count = lesson.words.filter(w => data.items[wordKey(w.id)]).length;

  return (
    <div className="study-page space-y-4">
      <Link className="study-back" href="/learn/mimikara"><ArrowLeft size={16} /> Mimikara N3</Link>
      <header className="flex items-center justify-between gap-2">
        <div>
          <p className="eyebrow">Bài {lesson.id} · <span lang="ja">{lesson.ja}</span></p>
          <h1>{lesson.title}</h1>
          {ready && <p className="text-sm text-emerald-800">Đã luyện {count}/{lesson.words.length} từ</p>}
        </div>
        <Frog pose={mode === 'quiz' ? 'think' : 'read'} className="w-20 shrink-0" />
      </header>
      <nav className="flex gap-2 flex-wrap" aria-label="Cách học">
        {(Object.keys(modes) as Mode[]).map(m => (
          <Link key={m} scroll={false} href={m === 'list' ? href : href + '?mode=' + m}
            aria-current={m === mode && !target ? 'page' : undefined}
            className={m === mode && !target ? 'study-primary' : 'study-secondary'}>{modes[m]}</Link>
        ))}
      </nav>
      {!ready ? <p role="status">Đang đọc tiến độ…</p> : mode === 'list' ? (
        <WordList lesson={lesson} data={data} key={lesson.id} />
      ) : (
        <Practice key={[lesson.id, mode, target?.id].join(':')} lesson={lesson} mode={mode}
          data={data} target={target} hasNext={hasNext} />
      )}
    </div>
  );
}

function useReading() {
  const { playReading, status, stop } = useTangoAudio();
  const [played, setPlayed] = useState(false);
  function listen(w: MimiWord) {
    return (
      <button type="button" className="study-secondary !p-3 shrink-0" aria-label={'Nghe cách đọc từ số ' + w.id}
        onClick={() => { setPlayed(true); playReading(w.reading.replaceAll('・', '、'), 0.9); }}>
        <Volume2 size={18} />
      </button>
    );
  }
  const message = played && <p role="status" className="text-sm text-slate-600">
    {status.split(' · ')[0]}
  </p>;
  return { listen, message, stop: () => { stop(); setPlayed(false); } };
}

function WordList({ lesson, data }: { lesson: MimiLesson; data: StudyData }) {
  const [search, setSearch] = useState('');
  const { listen, message } = useReading();
  const shown = findWords(lesson.words, search);
  return (
    <section className="study-surface space-y-3">
      <input type="search" className="study-select" aria-label="Tìm từ trong bài"
        placeholder="Tìm số thứ tự, từ, cách đọc hoặc nghĩa…" value={search} onChange={e => setSearch(e.target.value)} />
      {message}
      {!shown.length && <p>Không tìm thấy từ trong bài này.</p>}
      <ul className="divide-y">
        {shown.map(w => {
          const item = data.items[wordKey(w.id)];
          return (
            <li key={w.id} className="flex gap-3 py-3 items-center">
              <span className="text-sm w-7 shrink-0 text-slate-500">{w.id}</span>
              <div className="grid sm:grid-cols-2 gap-1 flex-1 min-w-0 items-center break-words">
                <div lang="ja">
                  <p className="font-bold text-lg">{w.word}</p>
                  {w.reading !== w.word && <p className="text-sm text-slate-600">{w.reading}</p>}
                </div>
                <div>
                  <p>{w.meaning}</p>
                  {item && <Link className="study-back text-sm" href={item.href}>
                    {item.correct ? 'Luyện lại' : 'Cần ôn'} <ArrowRight size={14} />
                  </Link>}
                </div>
              </div>
              {listen(w)}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Practice({ lesson, hasNext, data, mode, target }: Props & {
  data: StudyData; mode: Exclude<Mode, 'list'>; target?: MimiWord;
}) {
  const { listen, message, stop } = useReading();
  const words = target ? [target] : lesson.words;
  const lessonId = lessonKey(lesson.id);
  const id = lessonId + ':' + mode;
  const title = 'Bài ' + lesson.id + ' · ' + lesson.title;
  const href = lessonPath(lesson.id) + '?mode=' + mode;
  const saved = data.sessions[id];
  const [index, setIndex] = useState(() =>
    !target && saved && !saved.finished && saved.position >= 0 &&
    Number.isInteger(saved.position) && saved.position < words.length ? saved.position : 0);
  const [revealed, setRevealed] = useState(false);
  const [answer, setAnswer] = useState<string>();
  const [choices, setChoices] = useState(() => meaningChoices(words[index], lesson.words));
  const word = words[index];
  const answered = answer !== undefined;
  const position = index + Number(answered);
  const touch = useStudySession({
    id, mode, title, topic: 'Mimikara N3', href, position, total: words.length, finished: position >= words.length,
  }, !target);

  function advance(next: number) {
    stop();
    setRevealed(false);
    setAnswer(undefined);
    setIndex(next);
    if (words[next]) setChoices(meaningChoices(words[next], lesson.words));
  }
  function grade(correct: boolean, choice?: string) {
    if (answered || !word) return;
    if (!target) touch();
    recordStudyItem({
      id: wordKey(word.id), topic: 'Mimikara N3', lessonId, correct,
      label: word.word + ' · Bài ' + lesson.id,
      href: lessonPath(lesson.id) + '?mode=quiz&target=' + word.id,
    });
    if (!target && index + 1 === words.length) {
      recordLesson(lessonId, undefined, undefined, false, 'Mimikara N3 · ' + title);
    }
    if (choice !== undefined) setAnswer(choice);
    else advance(index + 1);
  }
  if (!word) {
    const wrong = words.filter(w => data.items[wordKey(w.id)]?.correct === false);
    return (
      <section className="study-banner text-center space-y-4">
        <Frog pose={wrong.length ? 'wave' : 'cheer'} className="w-24 mx-auto" />
        <h2>{target ? 'Đã ôn xong từ này' : 'Hoàn thành bài ' + lesson.id}</h2>
        {wrong.length > 0 && <p>Cần ôn thêm {wrong.length} từ.</p>}
        <div className="flex flex-wrap gap-3 justify-center">
          {target ? <Link className="study-primary" href="/review">Về Ôn tập</Link> :
            hasNext && <Link className="study-primary" href={lessonPath(lesson.id + 1)}>Bài tiếp theo <ArrowRight /></Link>}
          <button className="study-secondary" onClick={() => advance(0)}><RotateCcw size={16} /> Học lại</button>
        </div>
      </section>
    );
  }
  const quiz = mode === 'quiz';
  const correct = answer === word.meaning;
  return (
    <section className="study-surface text-center space-y-5">
      <div className="flex justify-between text-sm font-bold text-emerald-800">
        <span>{target ? 'Ôn từ' : modes[mode]} · #{word.id}</span>
        <span>{index + 1}/{words.length}</span>
      </div>
      <progress value={position} max={words.length} className="block w-full" aria-label="Tiến độ phiên học" />
      <div className="flex justify-center gap-3 items-center">
        <strong className="text-3xl break-words" lang="ja">{word.word}</strong>
        {listen(word)}
      </div>
      {message}
      {(revealed || answered) && (
        <div className="space-y-1">
          {word.reading !== word.word && <p lang="ja" className="text-xl">{word.reading}</p>}
          <p className="text-lg font-bold text-emerald-800">{word.meaning}</p>
        </div>
      )}
      {quiz ? (
        <>
          <p className="font-bold">Chọn nghĩa đúng của từ</p>
          <div className="grid sm:grid-cols-2 gap-3">
            {choices.map(choice => (
              <button key={choice} disabled={answered}
                className={'study-secondary !whitespace-normal ' + (answered && choice === word.meaning ?
                  '!bg-emerald-100 !border-emerald-600' : answer === choice ? '!bg-red-50 !border-red-500' : '')}
                onClick={() => grade(choice === word.meaning, choice)}>{choice}</button>
            ))}
          </div>
          {answered && (
            <div className="flex flex-wrap justify-center items-center gap-3">
              <Frog pose={correct ? 'cheer' : 'think'} className="w-16" />
              <p role="status">{correct ? 'Chính xác!' : 'Chưa đúng. Đã lưu vào Ôn tập.'}</p>
              <button className="study-primary" onClick={() => advance(index + 1)}>
                {index + 1 === words.length ? 'Hoàn thành' : 'Từ tiếp theo'} <ArrowRight size={16} />
              </button>
            </div>
          )}
        </>
      ) : revealed ? (
        <div className="flex gap-3 flex-wrap justify-center">
          <button className="study-secondary" onClick={() => grade(false)}>Cần ôn</button>
          <button className="study-primary" onClick={() => grade(true)}>Đã nhớ</button>
        </div>
      ) : <button className="study-primary" onClick={() => setRevealed(true)}>Lật thẻ</button>}
    </section>
  );
}
