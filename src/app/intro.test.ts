import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SceneView } from '../scene/view';
import { createIntro } from './intro';

function createHarness() {
  const closed = document.createElement('button');
  const stage = document.createElement('div');
  const frame = document.createElement('div');
  const scene = { revealProps: vi.fn(() => Promise.resolve()) } as unknown as SceneView;
  const onFirstTap = vi.fn();
  const started = createIntro({ closed, stage, frame, scene, onFirstTap }).start();
  return { closed, stage, frame, scene, onFirstTap, started };
}

describe('createIntro', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('runs onFirstTap synchronously inside the tap, before any timer', () => {
    const { closed, onFirstTap, frame } = createHarness();
    closed.click();
    expect(onFirstTap).toHaveBeenCalledTimes(1);
    expect(frame.classList.contains('kw-opened')).toBe(false);
  });

  it('starts only once on a double tap', async () => {
    const { closed, onFirstTap, scene, frame, started } = createHarness();
    closed.click();
    closed.click();
    await vi.runAllTimersAsync();
    await started;
    expect(onFirstTap).toHaveBeenCalledTimes(1);
    expect(scene.revealProps).toHaveBeenCalledTimes(1);
    expect(frame.classList.contains('kw-opened')).toBe(true);
  });

  it('follows the shake, lift, reveal and open timeline', async () => {
    const { closed, stage, frame, scene } = createHarness();
    closed.click();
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
  });

  it('removes the welcome bubbles once they have faded out after the opening', async () => {
    const { closed, frame, started } = createHarness();
    const welcomes = document.createElement('div');
    welcomes.className = 'kw-welcomes';
    frame.append(welcomes);
    closed.click();
    await vi.advanceTimersByTimeAsync(1600);
    expect(frame.classList.contains('kw-opened')).toBe(true);
    expect(frame.querySelector('.kw-welcomes')).not.toBeNull();
    await vi.advanceTimersByTimeAsync(500);
    expect(frame.querySelector('.kw-welcomes')).toBeNull();
    await started;
  });
});
