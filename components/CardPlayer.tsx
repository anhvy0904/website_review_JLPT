'use client';

import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, Repeat, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { learnerStorage } from '@/lib/learnerStorage';
import { advanceFrame, faceDurations, playbackOptions, startFrame, type PlaybackOptions } from '@/lib/cardPlayback';
import { spokenReading } from '@/lib/vocabulary';
import { StudyCard } from './FlashcardTools';
import { useTangoAudio } from './useTangoAudio';

type Slide = Pick<ComponentProps<typeof StudyCard>, 'card' | 'example' | 'sense'>;
const preference = 'jlptn3:v2:card-playback';

// Take a snapshot only on open. A newly due card must not reorder a running deck.
export default function CardPlayer<T>({ cards, current, slide, showHanViet }: {
  cards: T[];
  current?: T;
  slide: (item: T) => Slide;
  showHanViet: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [deck, setDeck] = useState<Slide[]>([]);
  function open() {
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
  const [frame, setFrame] = useState(startFrame);
  const { index, back, status } = frame;
  const { loop, sound, seconds } = options;
  const playing = status === 'playing';
  const done = status === 'finished';
  const slide = deck[index];
  const { playReading, stop, status: audioStatus } = useTangoAudio();
  const reading = spokenReading(slide.card.reading) || slide.card.word;
  const viewport = useRef<HTMLDivElement>(null);
  const repeat = useRef(loop);
  const previewSound = useRef(false);
  const toggle = useRef<HTMLButtonElement>(null);

  function configure(change: Partial<PlaybackOptions>) {
    const next = { ...options, ...change };
    repeat.current = next.loop;
    setOptions(next);
    try { learnerStorage.setItem(preference, JSON.stringify(next)); } catch { /* Session only. */ }
  }

  useEffect(() => {
    toggle.current?.focus({ preventScroll: true });
    const pause = () => {
      if (document.hidden) setFrame(f => f.status === 'playing' ? { ...f, status: 'paused' } : f);
    };
    document.addEventListener('visibilitychange', pause);
    return () => document.removeEventListener('visibilitychange', pause);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => setFrame(f => advanceFrame(f, deck.length, repeat.current)), seconds * 1000);
    return () => window.clearTimeout(timer);
  }, [index, back, playing, seconds, deck.length]);

  useEffect(() => { viewport.current?.scrollTo(0, 0); }, [index, back]);
  useEffect(() => {
    if (sound && (previewSound.current || (playing && !back))) playReading(reading);
    previewSound.current = false;
    return stop;
  }, [index, back, playing, sound, reading, playReading, stop]);

  function move(direction: number) {
    const next = (index + direction + deck.length) % deck.length;
    setFrame({ index: next, back: false, status: playing ? 'playing' : 'paused' });
  }
  const action = done ? 'Phát lại' : playing ? 'Tạm dừng' : 'Tiếp tục';
  const ActionIcon = done ? RotateCcw : playing ? Pause : Play;
  const SoundIcon = sound ? Volume2 : VolumeX;
  return <>
    <header className="flex items-center justify-between gap-2 px-4 py-1 font-extrabold text-emerald-950">
      <span aria-live="polite">{done ? 'Đã xem hết' : 'Tự động'} · {index + 1}/{deck.length} thẻ</span>
      <button type="button" aria-label="Đóng trình phát" className="player-icon" onClick={close}><X size={20}/></button>
    </header>
    <div className="flex flex-wrap items-center gap-2 px-3 pb-2 text-sm font-bold">
      <button type="button" className="player-option" aria-label="Lặp liên tục" aria-pressed={loop} onClick={() => configure({ loop: !loop })}>
        <Repeat size={16}/> <span>Lặp<span className="hidden sm:inline"> liên tục</span></span>
      </button>
      <button type="button" className="player-option" aria-pressed={sound} onClick={() => {
        previewSound.current = !sound;
        configure({ sound: !sound });
      }}>
        <SoundIcon size={17}/> Phát âm
      </button>
      <select className="player-option" aria-label="Thời gian mỗi mặt" value={seconds}
        onChange={e => configure({ seconds: Number(e.target.value) })}>
        {faceDurations.map(n => <option key={n} value={n}>{n} giây / mặt</option>)}
      </select>
    </div>
    <div className="player-time" aria-hidden="true">
      {playing && <span key={index + '-' + back + '-' + seconds} style={{ animationDuration: seconds + 's' }} />}
    </div>
    <div className="player-stage" ref={viewport}>
      <StudyCard {...slide} flipped={back} showHanViet={showHanViet}
        flip={() => setFrame({ index, back: !back, status: 'paused' })}
        speak={() => playReading(reading)} />
      {sound && /^(Chưa|Trình duyệt)/.test(audioStatus) && <p role="status" className="mt-4 text-sm text-amber-900">{audioStatus}</p>}
    </div>
    <div className="player-controls">
      <button type="button" className="player-icon" aria-label="Thẻ trước" disabled={!index && !loop} onClick={() => move(-1)}>
        <ChevronLeft/>
      </button>
      <button ref={toggle} type="button" className="play-cards min-w-36"
        onClick={() => setFrame(done ? startFrame : { ...frame, status: playing ? 'paused' : 'playing' })}>
        <ActionIcon size={18} fill={done ? 'none' : 'currentColor'}/> {action}
      </button>
      <button type="button" className="player-icon" aria-label="Thẻ tiếp theo" disabled={index === deck.length - 1 && !loop} onClick={() => move(1)}>
        <ChevronRight/>
      </button>
    </div>
  </>;
}
