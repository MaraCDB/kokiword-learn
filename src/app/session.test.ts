import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AudioPlayer } from '../audio/player';
import { SUITCASES } from '../suitcases';
import { createHintMemory } from './hint-memory';
import { openSuitcase } from './session';

const [PARCO, TEATRO] = SUITCASES;

function createAudio(): AudioPlayer {
  return {
    unlock: vi.fn(),
    preload: vi.fn(() => Promise.resolve()),
    play: vi.fn(() => Promise.resolve('ended' as const)),
    stop: vi.fn(),
  };
}

function open(root: HTMLElement, content = PARCO) {
  const audio = createAudio();
  const onLanguage = vi.fn();
  const onHome = vi.fn();
  const session = openSuitcase(root, content, { audio, assetBase: '/', language: 'it', onLanguage, onHome, hint: createHintMemory() });
  return { session, audio, onLanguage, onHome };
}

describe('openSuitcase', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('appends the frame and resolves opened when the opening is over', async () => {
    const root = document.createElement('div');
    const { session } = open(root, TEATRO);
    const frame = root.querySelector('.kw-frame');
    expect(frame).not.toBeNull();
    expect(root.querySelectorAll('.kw-icon')).toHaveLength(10);
    expect(frame?.classList.contains('kw-opened')).toBe(false);
    await vi.runAllTimersAsync();
    await session.opened;
    expect(frame?.classList.contains('kw-opened')).toBe(true);
  });

  it('removes the frame and stops the sound on close', async () => {
    const root = document.createElement('div');
    const { session, audio } = open(root);
    await vi.runAllTimersAsync();
    session.close();
    expect(root.querySelector('.kw-frame')).toBeNull();
    expect(audio.stop).toHaveBeenCalled();
  });

  it('closes in the middle of the opening without errors', async () => {
    const root = document.createElement('div');
    const { session, audio } = open(root);
    await vi.advanceTimersByTimeAsync(600);
    expect(() => session.close()).not.toThrow();
    expect(root.querySelector('.kw-frame')).toBeNull();
    expect(audio.stop).toHaveBeenCalled();
    await expect(vi.runAllTimersAsync()).resolves.toBeDefined();
  });

  it('forwards the home button and the language change', () => {
    const root = document.createElement('div');
    const { onHome, onLanguage } = open(root);
    root.querySelector<HTMLElement>('.kw-home-button')?.click();
    expect(onHome).toHaveBeenCalledTimes(1);
    root.querySelectorAll<HTMLElement>('.kw-flag')[4].click();
    expect(onLanguage).toHaveBeenCalledWith('de');
  });
});
