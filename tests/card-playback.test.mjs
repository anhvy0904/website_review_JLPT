import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function load(path, globals = {}) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, ...globals });
  return exports;
}
const { advanceFrame, startFrame, playbackOptions } = load('../lib/cardPlayback.ts');

test('automatic playback shows both faces of every card and stops on the last answer', () => {
  for (const size of [1, 2, 26, 100]) {
    let frame = startFrame;
    for (let index = 0; index < size; index++) {
      for (const back of [false, true]) {
        assert.equal(frame.index, index);
        assert.equal(frame.back, back);
        assert.equal(frame.status, 'playing');
        frame = advanceFrame(frame, size, false);
      }
    }
    assert.equal(frame.status, 'finished');
    assert.equal(frame.index, size - 1);
    assert.equal(frame.back, true);
    assert.equal(advanceFrame(frame, size, true), frame);
  }
});

test('looping includes single-card decks and pause blocks any pending tick', () => {
  for (const count of [1, 5]) {
    let frame = startFrame;
    for (let i = 0; i < 6 * count; i++) {
      const paused = { ...frame, status: 'paused' };
      assert.equal(advanceFrame(paused, count, true), paused);
      frame = advanceFrame(frame, count, true);
    }
    assert.equal(frame, startFrame);
  }
  assert.equal(advanceFrame(startFrame, 0, true), startFrame);
});

test('old timing and word audio migrate without enabling other tracks', () => {
  const defaults = { front: 5, back: 5, loop: false, speed: 1, word: 0, phrases: 0, example: 0 };
  for (const options of [null, { seconds: 0, loop: 'true', sound: 'false' }, { front: Infinity, back: -1, word: 99, example: -2, phrases: 1.2, speed: 0 }]) {
    assert.deepEqual({ ...playbackOptions(options) }, defaults);
  }
  assert.deepEqual({ ...playbackOptions({ seconds: 8, loop: true, sound: true }) },
    { ...defaults, front: 8, back: 8, loop: true, word: 1 });
  assert.deepEqual({ ...playbackOptions({ word: false, phrases: true, example: true }) },
    { ...defaults, phrases: 1, example: 1 });
  const custom = { ...defaults, front: 2, back: 15, speed: 0.75, word: 5, phrases: 2, example: 3 };
  assert.deepEqual({ ...playbackOptions(custom) }, custom);
});

test('all eight audio combinations respect the face, order and Japanese-only text', () => {
  const { speechLines } = load('../lib/cardPlayback.ts');
  const contents = {
    phrases: [{ text: '本を開く', vi: 'mở sách' }, { text: '店を開く' }, { text: ' 本を開く ' }],
    example: { ja: '本を開いてください。', vi: 'Hãy mở sách.' },
  };
  for (let flags = 0; flags < 8; flags++) {
    const opts = playbackOptions({ word: !!(flags & 1), phrases: !!(flags & 2), example: !!(flags & 4) });
    const lines = back => Array.from(speechLines(opts, back, 'ひらく', contents), l => l.text);
    assert.deepEqual(lines(false), opts.word ? ['ひらく'] : []);
    assert.deepEqual(lines(true), [...(opts.phrases ? ['本を開く','店を開く'] : []),
      ...(opts.example ? ['本を開いてください。'] : [])]);
    assert.equal(speechLines(opts, true, 'ひらく', {}).length, 0);
  }
});

test('repetitions stay together per item, using the spoken form without changing the display', () => {
  const { speechLines } = load('../lib/cardPlayback.ts');
  const options = playbackOptions({ word: 3, phrases: 2, example: 1 });
  const contents = {
    phrases: [{ text: '本を開く', speech: '本をひらく' }, { text: '本を開く' }, { text: '店を開く', speech: '店をひらく' }],
    example: { ja: '店を開く予定だ。', speech: '店をひらく予定だ。' },
  };
  const queue = back => Array.from(speechLines(options, back, 'ひらく', contents),
    l => [l.key, l.text, l.pass, l.total]);
  assert.deepEqual(queue(false), [1, 2, 3].map(i => ['word', 'ひらく', i, 3]));
  assert.deepEqual(queue(true), [
    ['phrase-0', '本をひらく', 1, 2], ['phrase-0', '本をひらく', 2, 2],
    ['phrase-2', '店をひらく', 1, 2], ['phrase-2', '店をひらく', 2, 2],
    ['example', '店をひらく予定だ。', 1, 1],
  ]);
  assert.equal(contents.example.ja, '店を開く予定だ。');
});

function playback() {
  const calls = [];
  let fire;
  let cancelled = 0;
  class Utterance { constructor(text) { this.text = text; } }
  const api = load('../lib/cardPlayback.ts', {
    setTimeout: (fn, ms) => { fire = fn; assert.equal(ms, 2000); return 1; },
    clearTimeout: () => { fire = undefined; },
    SpeechSynthesisUtterance: Utterance,
    window: { SpeechSynthesisUtterance: Utterance, speechSynthesis: {
      getVoices: () => [{ lang: 'ja-JP' }],
      speak: u => calls.push(u), cancel: () => cancelled++,
    } },
  });
  const controller = new AbortController();
  const run = (speed = 1, lines = [{ text: '空を見る' }, { text: '空は青い。' }]) => api.playFace(2, lines, controller.signal,
    (line, signal) => api.speakJapanese(line.text, signal, speed));
  return { calls, run, controller, elapsed: () => fire(), cancelled: () => cancelled };
}

test('each repetition uses the selected speed and waits for the previous utterance to finish', async () => {
  const { speechLines, speechRates } = load('../lib/cardPlayback.ts');
  for (const rate of speechRates) {
    const p = playback();
    const opts = playbackOptions({ example: 3, speed: rate });
    const lines = speechLines(opts, true, '', { example: { ja: '席が空く。', speech: '席があく。' } });
    const result = p.run(opts.speed, lines);
    p.elapsed();
    for (let i = 0; i < 3; i++) {
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(p.calls.length, i + 1);
      assert.equal(p.calls[i].rate, rate);
      assert.equal(p.calls[i].text, '席があく。');
      p.calls[i].onend();
    }
    await result;
  }
});

test('the timer cannot cut off a phrase or the last sentence', async () => {
  const p = playback();
  let done = false;
  const result = p.run().then(() => { done = true; });
  p.elapsed();
  assert.equal(p.calls.length, 1);
  assert.equal(p.calls[0].lang, 'ja-JP');
  p.calls[0].onend();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(p.calls[1].text, '空は青い。');
  assert.equal(done, false);
  p.calls[1].onend();
  await result;
  assert.equal(done, true);
});

test('finishing speech early still waits for the minimum duration', async () => {
  const p = playback();
  let done = false;
  const result = p.run().then(() => { done = true; });
  p.calls[0].onend();
  await new Promise(resolve => setImmediate(resolve));
  p.calls[1].onend();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(done, false);
  p.elapsed();
  await result;
  assert.equal(done, true);
});

test('interrupting playback or a speech error cannot advance or start the next line', async () => {
  for (const failure of [true, false]) {
    const p = playback();
    const result = p.run();
    if (failure) p.calls[0].onerror();
    else p.controller.abort();
    await assert.rejects(result);
    assert.equal(p.calls[0].onend, null);
    assert.equal(p.cancelled(), Number(!failure));
    assert.equal(p.calls.length, 1);
  }
});

test('a missing Japanese voice does not send kana to an unrelated installed voice', async () => {
  class Utterance {}
  const { speakJapanese } = load('../lib/cardPlayback.ts', {
    SpeechSynthesisUtterance: Utterance,
    window: { SpeechSynthesisUtterance: Utterance, speechSynthesis: {
      getVoices: () => [{ lang: 'en-US' }], speak: () => assert.fail('Unexpected voice'),
    } },
  });
  await assert.rejects(speakJapanese('ちちおや', new AbortController().signal), /chưa có giọng đọc tiếng Nhật/);
});

test('scroll frames include controls when possible and leave room for the exam header', () => {
  const window = {
    innerHeight: 700, scrollY: 40,
    matchMedia: () => ({ matches: true }),
    scrollTo({ top, behavior }) { window.top = top; assert.equal(behavior, 'instant'); },
  };
  const { revealActivity } = load('../components/activityScroll.ts', {
    requestAnimationFrame: fn => fn(), window,
  });
  const element = {
    isConnected: true, getBoundingClientRect: () => ({ top: 600, bottom: 1000 }),
    previousElementSibling: { hasAttribute: () => true, getBoundingClientRect: () => ({ top: 500 }) },
  };
  revealActivity(element);
  assert.equal(window.top, 440);
  element.getBoundingClientRect = () => ({ top: 600, bottom: 1400 });
  revealActivity(element, 60);
  assert.equal(window.top, 564);
});
