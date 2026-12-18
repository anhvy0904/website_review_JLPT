'use client';

import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, Repeat, RotateCcw, Settings2, X } from 'lucide-react';
import { learnerStorage } from '@/lib/learnerStorage';
import { advanceFrame, faceDurations, playbackOptions, playFace, speakJapanese, speechLines, startFrame, type Frame, type PlaybackOptions } from '@/lib/cardPlayback';
import { spokenReading } from '@/lib/vocabulary';
import { StudyCard, useCardContents } from './FlashcardTools';
import { useCardAudio } from './useCardAudio';

type Slide = Pick<ComponentProps<typeof StudyCard>, 'card' | 'example' | 'sense'>;
const preference = 'jlptn3:v2:card-playback';

// Take a snapshot only on open. A newly due card must not reorder a running deck.
export default function CardPlayer<T>({ cards, current, slide, showHanViet, onOpen }: {
  onOpen: () => void;
  cards: T[];
  current?: T;
  slide: (item: T) => Slide;
  showHanViet: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [deck, setDeck] = useState<Slide[]>([]);
  function open() {
    onOpen();
    const first = current ? Math.max(cards.indexOf(current), 0) : 0;
    setDeck([...cards.slice(first), ...cards.slice(0, first)].map(slide));
    dialog.current?.showModal();
  }
  return <>
    <button type="button" aria-haspopup="dialog" className="play-cards" onClick={open} disabled={!cards.length}>
      <Play size={16} fill="currentColor" /> Tự động
    </button>
    <dialog className="card-player" aria-label="Flashcard tự động" ref={dialog} onClose={() => setDeck([])}>
      {deck.length > 0 && <Player deck={deck} showHanViet={showHanViet} close={() => dialog.current?.close()} />}
    </dialog>
  </>;
}

function Player({ deck, showHanViet, close }: { deck: Slide[]; showHanViet: boolean; close: () => void }) {
  const [options, setOptions] = useState(() => {
    try { return playbackOptions(JSON.parse(learnerStorage.getItem(preference) || 'null')); }
    catch { return playbackOptions(); }
  });
  const [editing, setEditing] = useState(false);
  const [frame, setFrame] = useState(startFrame);
  const [speaking, setSpeaking] = useState('');
  const [notice, setNotice] = useState('');
  const { index, back, status } = frame;
  const playing = status === 'playing' && !editing;
  const done = status === 'finished';
  const slide = deck[index];
  const contents = useCardContents(slide);
  const seconds = back ? options.back : options.front;
  const reading = spokenReading(slide.card.reading) || slide.card.word;
  const viewport = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const running = useRef<AbortController | null>(null);
  const { speak, stop, error } = useCardAudio();
  const repeat = useRef(options.loop);

  function configure(next: PlaybackOptions) {
    repeat.current = next.loop;
    setOptions(next);
    try { learnerStorage.setItem(preference, JSON.stringify(next)); } catch { /* Session only. */ }
  }

  function change(next: Frame) {
    running.current?.abort();
    stop();
    setSpeaking('');
    setNotice('');
    setFrame(next);
  }

  useEffect(() => {
    if (!editing) toggle.current?.focus({ preventScroll: true });
  }, [editing]);
  useEffect(() => {
    const pause = () => {
      if (!document.hidden) return;
      running.current?.abort();
      setFrame(f => f.status === 'playing' ? { ...f, status: 'paused' } : f);
    };
    document.addEventListener('visibilitychange', pause);
    return () => document.removeEventListener('visibilitychange', pause);
  }, []);

  // Loading the back during the front must not reset the timer or repeat the word.
  const loading = back && contents.loading;
  const missing = back && contents.error && (options.phrases || options.example);
  const phrases = back ? contents.phrases : undefined;
  const sentence = back ? contents.example?.ja : undefined;
  const { word, phrases: readPhrases, example: readExample } = options;
  useEffect(() => {
    if (!playing || loading) return;
    if (missing) {
      setFrame(f => ({ ...f, status: 'paused' }));
      return;
    }
    const controller = new AbortController();
    running.current = controller;
    const { signal } = controller;
    const lines = speechLines({ word, phrases: readPhrases, example: readExample }, back, reading,
      { phrases, example: sentence ? { ja: sentence } : undefined });
    void playFace(seconds, lines, signal, async line => {
      setSpeaking(line.key);
      await speakJapanese(line.text, signal);
      if (!signal.aborted) setSpeaking('');
    }).then(() => {
      if (!signal.aborted) setFrame(f => advanceFrame(f, deck.length, repeat.current));
    }).catch(err => {
      if (signal.aborted) return;
      setSpeaking('');
      setNotice(err.message || 'Chưa phát được giọng Nhật.');
      setFrame(f => ({ ...f, status: 'paused' }));
    });
    return () => { controller.abort(); };
  }, [back, index, playing, seconds, loading, missing, deck.length, reading, word, readPhrases, readExample, phrases, sentence]);

  useEffect(() => { viewport.current?.scrollTo(0, 0); }, [index, back]);
  useEffect(() => {
    if (speaking) viewport.current?.querySelector('[data-speaking="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [speaking]);

  function move(direction: number) {
    const next = (index + direction + deck.length) % deck.length;
    change({ index: next, back: false, status: playing ? 'playing' : 'paused' });
  }
  const action = done ? 'Phát lại' : playing ? 'Tạm dừng' : 'Tiếp tục';
  const ActionIcon = done ? RotateCcw : playing ? Pause : Play;

  if (editing) return <Settings options={options} cancel={() => setEditing(false)} save={next => {
    configure(next);
    change(done ? startFrame : { ...frame, status: 'playing' });
    setEditing(false);
  }} />;
  return <>
    <header className="flex items-center justify-between gap-2 px-4 py-1 font-extrabold text-emerald-950">
      <span aria-live="polite">{done ? 'Đã xem hết' : 'Tự động'} · {index + 1}/{deck.length} thẻ</span>
      <button type="button" aria-label="Đóng trình phát" className="player-icon" onClick={close}><X size={20}/></button>
    </header>
    <div className="flex flex-wrap items-center gap-2 px-3 pb-2 text-sm font-bold">
      <button type="button" className="player-option" aria-label="Lặp liên tục" aria-pressed={options.loop}
        onClick={() => configure({ ...options, loop: !options.loop })}>
        <Repeat size={16}/> <span>Lặp<span className="hidden sm:inline"> liên tục</span></span>
      </button>
      <button type="button" className="player-option" onClick={() => {
        running.current?.abort();
        stop();
        setSpeaking('');
        setEditing(true);
      }}>
        <Settings2 size={17}/> Cài đặt
      </button>
      <span className="ml-auto text-xs text-emerald-900">{back ? 'Mặt sau' : 'Mặt trước'} · {seconds} giây</span>
    </div>
    <div className="player-time" aria-hidden="true">
      {playing && !loading && <span key={index + '-' + back + '-' + seconds} style={{ animationDuration: seconds + 's' }} />}
    </div>
    <div className="player-stage" ref={viewport}>
      <StudyCard {...slide} flipped={back} showHanViet={showHanViet} contents={contents} speaking={speaking}
        flip={() => change({ index, back: !back, status: 'paused' })}
        speak={() => {
          change({ ...frame, status: 'paused' });
          speak(reading);
        }} />
    </div>
    {(notice || error) && <div className="px-4 pb-2 text-center text-sm text-amber-900" role="alert">
      {notice || error} Thử lại hoặc{' '}
      <button type="button" className="font-bold underline" onClick={() => {
        configure({ ...options, word: false, phrases: false, example: false });
        change({ ...frame, status: 'playing' });
      }}>tiếp tục không âm thanh</button>.
    </div>}
    <div className="player-controls">
      <button type="button" className="player-icon" aria-label="Thẻ trước" disabled={deck.length === 1 || (!index && !options.loop)} onClick={() => move(-1)}>
        <ChevronLeft/>
      </button>
      <button ref={toggle} type="button" className="play-cards min-w-36"
        onClick={() => change(done ? startFrame : { ...frame, status: playing ? 'paused' : 'playing' })}>
        <ActionIcon size={18} fill={done ? 'none' : 'currentColor'}/> {action}
      </button>
      <button type="button" className="player-icon" aria-label="Thẻ tiếp theo" disabled={deck.length === 1 || (index === deck.length - 1 && !options.loop)} onClick={() => move(1)}>
        <ChevronRight/>
      </button>
    </div>
  </>;
}

function Settings({ options, save, cancel }: {
  options: PlaybackOptions;
  save: (next: PlaybackOptions) => void;
  cancel: () => void;
}) {
  const [draft, setDraft] = useState(options);
  return <form className="player-settings" onSubmit={e => { e.preventDefault(); save(draft); }}>
    <h2 className="flex gap-2 items-center"><Settings2 size={20} /> Cài đặt tự động</h2>
    <fieldset>
      <legend>Thời gian tối thiểu</legend>
      <div className="grid grid-cols-2 gap-3">
        {(['front', 'back'] as const).map(face => <label key={face} className="text-sm font-bold">
          {face === 'front' ? 'Mặt trước' : 'Mặt sau'}
          <select className="study-select mt-1" autoFocus={face === 'front'} value={draft[face]}
            onChange={e => setDraft({ ...draft, [face]: Number(e.target.value) })}>
            {faceDurations.map(n => <option key={n} value={n}>{n} giây</option>)}
          </select>
        </label>)}
      </div>
    </fieldset>
    <fieldset>
      <legend>Phát âm tiếng Nhật</legend>
      {([['word', 'Từ vựng'], ['phrases', 'Cụm từ'], ['example', 'Câu ví dụ']] as const).map(([key, label]) =>
        <label key={key} className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" checked={draft[key]} className="h-5 w-5 accent-emerald-800"
            onChange={e => setDraft({ ...draft, [key]: e.target.checked })} />
          {label}
          <small className="ml-auto text-slate-600">{key === 'word' ? 'Mặt trước' : 'Mặt sau'}</small>
        </label>)}
      <p className="mt-2 text-sm text-slate-600">Nếu hết giờ mà giọng đọc vẫn đang phát, thẻ sẽ chờ đọc xong mới chuyển.</p>
    </fieldset>
    <div className="flex justify-end gap-3">
      <button type="button" className="player-option" onClick={cancel}>Hủy</button>
      <button type="submit" className="play-cards"><Play size={16} fill="currentColor" /> Lưu và phát</button>
    </div>
  </form>;
}
