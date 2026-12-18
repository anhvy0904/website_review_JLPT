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

test('invalid saved settings never enable audio, looping or zero-duration playback', () => {
  for (const options of [null, { seconds: 0, loop: 'true', sound: 'false' }, { seconds: Infinity }]) {
    assert.deepEqual({ ...playbackOptions(options) }, { seconds: 5, loop: false, sound: false });
  }
  const custom = { seconds: 8, loop: true, sound: true };
  assert.deepEqual({ ...playbackOptions(custom) }, custom);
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
