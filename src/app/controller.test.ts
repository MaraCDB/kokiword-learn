import { describe, expect, it, vi } from 'vitest';
import type { AnimalId } from '../content/animals';
import type { PlayResult } from '../audio/player';
import type { SceneView } from '../scene/view';
import { createController } from './controller';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function createHarness() {
  const calls: string[] = [];
  const leaps = new Map<AnimalId, ReturnType<typeof deferred<void>>>();
  const plays: ReturnType<typeof deferred<PlayResult>>[] = [];
  const scene = {
    showAnimal: vi.fn((animal: AnimalId) => {
      calls.push(`leap:${animal}`);
      const leap = deferred<void>();
      leaps.set(animal, leap);
      return leap.promise;
    }),
    setSinging: vi.fn((animal: AnimalId, singing: boolean) => {
      calls.push(`sing:${animal}:${singing}`);
    }),
  } as unknown as SceneView;
  const audio = {
    unlock: vi.fn(),
    preload: vi.fn(),
    stop: vi.fn(),
    play: vi.fn((clips: readonly string[]) => {
      calls.push(`play:${clips.join('+')}`);
      const playing = deferred<PlayResult>();
      plays.push(playing);
      return playing.promise;
    }),
  };
  const iconRect = { left: 1, top: 2, width: 3, height: 4 } as DOMRect;
  const rails = {
    setLanguage: vi.fn(),
    markPlaced: vi.fn(),
    iconRect: vi.fn(() => iconRect),
  };
  const controller = createController({ scene, audio, rails });
  return { controller, scene, audio, rails, iconRect, calls, leaps, plays };
}

async function flushMicrotasks(): Promise<void> {
  for (let turn = 0; turn < 5; turn++) await Promise.resolve();
}

describe('createController', () => {
  it('awaits the leap before playing the animal sound', async () => {
    const { controller, scene, rails, iconRect, calls, leaps } = createHarness();
    controller.handle({ type: 'tapIcon', animal: 'cat' });
    expect(scene.showAnimal).toHaveBeenCalledWith('cat', iconRect);
    expect(rails.markPlaced).toHaveBeenCalledWith('cat');
    expect(calls).toEqual(['leap:cat']);
    leaps.get('cat')?.resolve();
    await flushMicrotasks();
    expect(calls).toEqual(['leap:cat', 'sing:cat:true', 'play:sound/cat']);
  });

  it('turns off the interrupted singer and ignores the late end of the first sequence', async () => {
    const { controller, calls, plays } = createHarness();
    controller.handle({ type: 'tapAnimal', animal: 'cat' });
    controller.handle({ type: 'tapAnimal', animal: 'dog' });
    expect(calls).toEqual([
      'sing:cat:true',
      'play:sound/cat+name/it/cat',
      'sing:cat:false',
      'sing:dog:true',
      'play:sound/dog+name/it/dog',
    ]);
    plays[0].resolve('interrupted');
    await flushMicrotasks();
    expect(calls).not.toContain('sing:dog:false');
    plays[1].resolve('ended');
    await flushMicrotasks();
    expect(calls.at(-1)).toBe('sing:dog:false');
  });

  it('does not leap a second time while the animal is leaping', async () => {
    const { controller, scene, calls, leaps, plays } = createHarness();
    controller.handle({ type: 'tapIcon', animal: 'cat' });
    controller.handle({ type: 'tapIcon', animal: 'cat' });
    expect(scene.showAnimal).toHaveBeenCalledTimes(1);
    expect(calls).toEqual(['leap:cat', 'sing:cat:true', 'play:sound/cat+name/it/cat']);
    leaps.get('cat')?.resolve();
    await flushMicrotasks();
    expect(plays).toHaveLength(1);
  });

  it('switches language and plays the welcome', () => {
    const { controller, rails, audio } = createHarness();
    controller.handle({ type: 'tapFlag', language: 'de' });
    expect(rails.setLanguage).toHaveBeenCalledWith('de');
    expect(audio.play).toHaveBeenCalledWith(['welcome/de']);
  });

  it('uses the chosen language for the animal name', () => {
    const { controller, audio } = createHarness();
    controller.handle({ type: 'tapFlag', language: 'fr' });
    controller.handle({ type: 'tapAnimal', animal: 'cow' });
    expect(audio.play).toHaveBeenLastCalledWith(['sound/cow', 'name/fr/cow']);
  });

  it('turns off the singer when a flag tap interrupts the sequence', () => {
    const { controller, calls } = createHarness();
    controller.handle({ type: 'tapAnimal', animal: 'cat' });
    controller.handle({ type: 'tapFlag', language: 'en' });
    expect(calls.slice(-2)).toEqual(['sing:cat:false', 'play:welcome/en']);
  });
});
