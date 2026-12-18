export const faceDurations = [1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 30] as const;
export const speechRates = [0.5, 0.75, 0.9, 1, 1.1, 1.25, 1.5] as const;
export const playCounts = [0, 1, 2, 3, 4, 5] as const;
type Tracks = Record<'word' | 'phrases' | 'example', number>;
export type PlaybackOptions = Tracks & {
  front: number;
  back: number;
  loop: boolean;
  speed: number;
};
type SavedOptions = Partial<Omit<PlaybackOptions, keyof Tracks>> &
  Partial<Record<keyof Tracks, boolean | number>> & { seconds?: number; sound?: boolean };

export function playbackOptions(value?: SavedOptions | null): PlaybackOptions {
  const duration = (n?: number) => faceDurations.find(seconds => seconds === n);
  const previous = duration(value?.seconds) ?? 5;
  // Earlier versions stored a checkbox per track. Zero now means muted.
  const count = (n?: boolean | number) => n === true ? 1 : playCounts.find(times => times === n) ?? 0;
  return {
    front: duration(value?.front) ?? previous,
    back: duration(value?.back) ?? previous,
    loop: value?.loop === true,
    speed: speechRates.find(rate => rate === value?.speed) ?? 1,
    word: count(value?.word ?? value?.sound),
    phrases: count(value?.phrases),
    example: count(value?.example),
  };
}

export type Frame = { index: number; back: boolean; status: 'playing' | 'paused' | 'finished' };
export const startFrame: Frame = { index: 0, back: false, status: 'playing' };

export function advanceFrame(frame: Frame, count: number, loop: boolean): Frame {
  if (frame.status !== 'playing' || count < 1) return frame;
  if (!frame.back) return { ...frame, back: true };
  if (frame.index + 1 < count) return { ...startFrame, index: frame.index + 1 };
  return loop ? startFrame : { ...frame, status: 'finished' };
}

type Contents = { phrases?: { text: string; speech?: string }[]; example?: { ja: string; speech?: string } };
export type SpeechLine = { key: string; text: string; pass: number; total: number };

export function speechLines(options: Tracks, back: boolean, reading: string, contents: Contents) {
  const lines: SpeechLine[] = [];
  function add(key: string, value: string, total: number) {
    const text = value.trim();
    if (!text) return;
    for (let pass = 1; pass <= total; pass++) lines.push({ key, text, pass, total });
  }
  if (!back) {
    add('word', reading, options.word);
    return lines;
  }
  const seen = new Set<string>();
  contents.phrases?.forEach((p, i) => {
    const text = p.text.trim();
    if (!text || seen.has(text)) return;
    seen.add(text);
    add('phrase-' + i, p.speech || text, options.phrases);
  });
  const example = contents.example;
  if (example?.ja && (!options.phrases || !seen.has(example.ja.trim()))) {
    add('example', example.speech || example.ja, options.example);
  }
  return lines;
}

// A face has two independent completion conditions. A cancelled or failed
// utterance never counts as finishing the queue.
export async function playFace(seconds: number, lines: SpeechLine[], signal: AbortSignal,
  speak: (line: SpeechLine, signal: AbortSignal) => Promise<void>) {
  signal.throwIfAborted();
  let timer: ReturnType<typeof setTimeout>;
  const elapsed = new Promise<void>(resolve => { timer = setTimeout(resolve, seconds * 1000); });
  let cancel: () => void;
  const cancelled = new Promise<never>((_, reject) => { cancel = () => reject(signal.reason); });
  signal.addEventListener('abort', cancel!, { once: true });
  async function read() {
    for (const line of lines) {
      signal.throwIfAborted();
      await speak(line, signal);
    }
  }
  try {
    await Promise.race([Promise.all([elapsed, read()]), cancelled]);
    signal.throwIfAborted();
  } finally {
    clearTimeout(timer!);
    signal.removeEventListener('abort', cancel!);
  }
}

export function speakJapanese(text: string, signal: AbortSignal, speed = 1) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      reject(new Error('Trình duyệt chưa hỗ trợ phát âm tiếng Nhật.'));
      return;
    }
    const synth = window.speechSynthesis;
    const voices = synth.getVoices();
    const japanese = voices.find(v => /^ja(?:[-_]|$)/i.test(v.lang));
    if (voices.length && !japanese) {
      reject(new Error('Thiết bị chưa có giọng đọc tiếng Nhật.'));
      return;
    }
    const voice = new SpeechSynthesisUtterance(text);
    voice.lang = 'ja-JP';
    voice.rate = speed;
    if (japanese) voice.voice = japanese;
    function cleanup() {
      signal.removeEventListener('abort', abort);
      voice.onend = null;
      voice.onerror = null;
    }
    function abort() {
      cleanup();
      synth.cancel();
      reject(signal.reason);
    }
    signal.addEventListener('abort', abort, { once: true });
    voice.onend = () => { cleanup(); resolve(); };
    voice.onerror = () => { cleanup(); reject(new Error('Chưa phát được giọng Nhật.')); };
    try { synth.speak(voice); }
    catch (error) { cleanup(); reject(error); }
  });
}
