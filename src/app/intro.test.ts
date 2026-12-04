import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SceneView } from '../scene/view';
import { createIntro } from './intro';

function createHarness() {
  const closed = document.createElement('div');
  const stage = document.createElement('div');
  const frame = document.createElement('div');
  const scene: Pick<SceneView, 'revealProps'> = { revealProps: vi.fn(() => Promise.resolve()) };
  const intro = createIntro({ closed, stage, frame, scene });
  return { closed, stage, frame, scene, intro };
}

describe('createIntro', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('follows the shake, lift, reveal and open timeline', async () => {
    const { closed, stage, frame, scene, intro } = createHarness();
    const played = intro.play();
    expect(closed.classList.contains('kw-shake')).toBe(true);
    await vi.advanceTimersByTimeAsync(500);
    expect(closed.classList.contains('kw-gone')).toBe(true);
    expect(stage.classList.contains('kw-lifted')).toBe(true);
    expect(scene.revealProps).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(800);
    expect(stage.classList.contains('kw-settled')).toBe(true);
    expect(scene.revealProps).toHaveBeenCalledTimes(1);
    expect(frame.classList.contains('kw-opened')).toBe(false);
    await vi.advanceTimersByTimeAsync(300);
    expect(frame.classList.contains('kw-opened')).toBe(true);
    await played;
  });

  it('plays the whole opening on every call, also on a new frame', async () => {
    for (let round = 0; round < 2; round++) {
      const { closed, stage, frame, scene, intro } = createHarness();
      const played = intro.play();
      await vi.runAllTimersAsync();
      await played;
      expect(closed.classList.contains('kw-shake')).toBe(true);
      expect(closed.classList.contains('kw-gone')).toBe(true);
      expect(stage.classList.contains('kw-lifted')).toBe(true);
      expect(stage.classList.contains('kw-settled')).toBe(true);
      expect(scene.revealProps).toHaveBeenCalledTimes(1);
      expect(frame.classList.contains('kw-opened')).toBe(true);
    }
  });
});
