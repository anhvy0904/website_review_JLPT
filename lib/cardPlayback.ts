export const faceDurations = [2, 3, 5, 8, 10, 15] as const;
export type PlaybackOptions = { seconds: number; loop: boolean; sound: boolean };
export function playbackOptions(value?: Partial<PlaybackOptions> | null): PlaybackOptions {
  return {
    seconds: faceDurations.find(n => n === value?.seconds) ?? 5,
    loop: value?.loop === true,
    sound: value?.sound === true,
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
