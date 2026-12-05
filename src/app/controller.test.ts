import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CharacterId, CharacterLabel } from '../content/characters';
import type { LanguageCode } from '../content/languages';
import type { PlayResult } from '../audio/player';
import type { SceneView } from '../scene/view';
import { SUITCASES } from '../suitcases';
import { createController } from './controller';

const [PARCO, TEATRO] = SUITCASES;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function createHarness(content = PARCO, language: LanguageCode = 'it') {
  const calls: string[] = [];
  const leaps = new Map<CharacterId, ReturnType<typeof deferred<void>>>();
  const exits = new Map<CharacterId, ReturnType<typeof deferred<void>>>();
  const plays: ReturnType<typeof deferred<PlayResult>>[] = [];
  const scene = {
    showCharacter: vi.fn((animal: CharacterId) => {
      calls.push(`leap:${animal}`);
      const leap = deferred<void>();
      leaps.set(animal, leap);
      return leap.promise;
    }),
    hideCharacter: vi.fn((animal: CharacterId) => {
      calls.push(`exit:${animal}`);
      const exit = deferred<void>();
      exits.set(animal, exit);
      return exit.promise;
    }),
    setSinging: vi.fn((animal: CharacterId, singing: boolean) => {
      calls.push(`sing:${animal}:${singing}`);
    }),
    showLabel: vi.fn((animal: CharacterId, label: CharacterLabel) => {
      calls.push(`label:${animal}:${label.word}${label.reading ? `/${label.reading}` : ''}`);
    }),
    hideLabel: vi.fn(() => {
      calls.push('label:hide');
    }),
  } as unknown as SceneView;
  const audio = {
    unlock: vi.fn(),
    preload: vi.fn(),
    stop: vi.fn(() => {
      calls.push('stop');
    }),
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
    markUnplaced: vi.fn(),
    iconRect: vi.fn(() => iconRect),
  };
  const onLanguage = vi.fn();
  const controller = createController({ scene, audio, rails, content, language, onLanguage });
  return { controller, scene, audio, rails, iconRect, calls, leaps, exits, plays, onLanguage };
}

async function flushMicrotasks(): Promise<void> {
  for (let turn = 0; turn < 5; turn++) await Promise.resolve();
}

describe('createController', () => {
  it('awaits the leap before playing the animal sound', async () => {
    const { controller, scene, rails, iconRect, calls, leaps } = createHarness();
    controller.handle({ type: 'tapIcon', character: 'cat' });
    expect(scene.showCharacter).toHaveBeenCalledWith('cat', iconRect);
    expect(rails.markPlaced).toHaveBeenCalledWith('cat');
    expect(calls).toEqual(['leap:cat']);
    leaps.get('cat')?.resolve();
    await flushMicrotasks();
    expect(calls).toEqual(['leap:cat', 'sing:cat:true', 'play:sound/cat']);
  });

  it('turns off the interrupted singer and ignores the late end of the first sequence', async () => {
    const { controller, calls, plays } = createHarness();
    controller.handle({ type: 'tapCharacter', character: 'cat' });
    controller.handle({ type: 'tapCharacter', character: 'dog' });
    expect(calls).toEqual([
      'sing:cat:true',
      'label:cat:gatto',
      'play:sound/cat+name/it/cat',
      'sing:cat:false',
      'sing:dog:true',
      'label:dog:cane',
      'play:sound/dog+name/it/dog',
    ]);
    plays[0].resolve('interrupted');
    await flushMicrotasks();
    expect(calls).not.toContain('sing:dog:false');
    plays[1].resolve('ended');
    await flushMicrotasks();
    expect(calls.at(-1)).toBe('sing:dog:false');
  });

  describe('sending an animal back to its icon', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    async function placeCat() {
      const harness = createHarness();
      harness.controller.handle({ type: 'tapIcon', character: 'cat' });
      harness.leaps.get('cat')?.resolve();
      await flushMicrotasks();
      harness.calls.length = 0;
      return harness;
    }

    it('silences a singing animal at once, leaps back, restores the icon and then pops', async () => {
      const { controller, scene, rails, iconRect, calls, exits, plays } = await placeCat();
      controller.handle({ type: 'tapCharacter', character: 'cat' });
      calls.length = 0;
      controller.handle({ type: 'tapIcon', character: 'cat' });
      expect(calls).toEqual(['stop', 'sing:cat:false', 'label:hide', 'exit:cat']);
      expect(scene.hideCharacter).toHaveBeenCalledWith('cat', iconRect);
      expect(rails.markUnplaced).not.toHaveBeenCalled();
      exits.get('cat')?.resolve();
      await flushMicrotasks();
      expect(rails.markUnplaced).toHaveBeenCalledWith('cat');
      expect(calls.at(-1)).toBe('play:pop');
      plays[0].resolve('interrupted');
      await flushMicrotasks();
      expect(calls).not.toContain('sing:cat:true');
    });

    it('does not let the interrupted playback bring the label or pose back', async () => {
      vi.useFakeTimers();
      const { controller, scene, exits, plays } = await placeCat();
      controller.handle({ type: 'tapCharacter', character: 'cat' });
      controller.handle({ type: 'tapIcon', character: 'cat' });
      plays[0].resolve('interrupted');
      await flushMicrotasks();
      vi.advanceTimersByTime(5000);
      expect(scene.hideLabel).toHaveBeenCalledTimes(1);
      exits.get('cat')?.resolve();
    });

    it('silences another animal that is speaking', async () => {
      const { controller, calls } = await placeCat();
      controller.handle({ type: 'tapCharacter', character: 'dog' });
      calls.length = 0;
      controller.handle({ type: 'tapIcon', character: 'cat' });
      expect(calls).toEqual(['stop', 'sing:dog:false', 'label:hide', 'exit:cat']);
    });

    it('brings the animal back like the first time when the icon is tapped again', async () => {
      const { controller, rails, calls, leaps, exits } = await placeCat();
      controller.handle({ type: 'tapIcon', character: 'cat' });
      exits.get('cat')?.resolve();
      await flushMicrotasks();
      controller.handle({ type: 'tapIcon', character: 'cat' });
      expect(rails.markPlaced).toHaveBeenCalledTimes(2);
      leaps.get('cat')?.resolve();
      await flushMicrotasks();
      expect(calls.slice(-2)).toEqual(['sing:cat:true', 'play:sound/cat']);
    });

    it('keeps the icon placed and skips the pop when the icon is tapped again during the exit leap', async () => {
      const { controller, rails, calls, leaps, exits } = await placeCat();
      controller.handle({ type: 'tapIcon', character: 'cat' });
      controller.handle({ type: 'tapIcon', character: 'cat' });
      exits.get('cat')?.resolve();
      await flushMicrotasks();
      expect(rails.markUnplaced).not.toHaveBeenCalled();
      expect(calls).not.toContain('play:pop');
      leaps.get('cat')?.resolve();
      await flushMicrotasks();
      expect(calls.at(-1)).toBe('play:sound/cat');
    });

    it('sends back an animal that is still leaping in and drops its sound', async () => {
      const { controller, rails, calls, leaps, exits } = createHarness();
      controller.handle({ type: 'tapIcon', character: 'cat' });
      controller.handle({ type: 'tapIcon', character: 'cat' });
      expect(calls).toEqual(['leap:cat', 'stop', 'exit:cat']);
      leaps.get('cat')?.resolve();
      exits.get('cat')?.resolve();
      await flushMicrotasks();
      expect(rails.markUnplaced).toHaveBeenCalledWith('cat');
      expect(calls).toEqual(['leap:cat', 'stop', 'exit:cat', 'play:pop']);
    });
  });

  it('switches language and plays the language name', () => {
    const { controller, rails, audio } = createHarness();
    controller.handle({ type: 'tapFlag', language: 'de' });
    expect(rails.setLanguage).toHaveBeenCalledWith('de');
    expect(audio.play).toHaveBeenCalledWith(['language/de']);
  });

  it('plays only the last tapped flag language name after three quick flag taps', () => {
    const { controller, audio, rails } = createHarness();
    controller.handle({ type: 'tapFlag', language: 'it' });
    controller.handle({ type: 'tapFlag', language: 'fr' });
    controller.handle({ type: 'tapFlag', language: 'ja' });
    expect(vi.mocked(audio.play).mock.calls.at(-1)).toEqual([['language/ja']]);
    expect(rails.setLanguage).toHaveBeenLastCalledWith('ja');
  });

  it('uses the chosen language for the animal name', () => {
    const { controller, audio } = createHarness();
    controller.handle({ type: 'tapFlag', language: 'fr' });
    controller.handle({ type: 'tapCharacter', character: 'cow' });
    expect(audio.play).toHaveBeenLastCalledWith(['sound/cow', 'name/fr/cow']);
  });

  it('turns off the singer when a flag tap interrupts the sequence', () => {
    const { controller, calls } = createHarness();
    controller.handle({ type: 'tapCharacter', character: 'cat' });
    controller.handle({ type: 'tapFlag', language: 'en' });
    expect(calls.slice(-3)).toEqual(['sing:cat:false', 'label:hide', 'play:language/en']);
  });
});

describe('createController written name', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the name in the chosen language when an animal is tapped', () => {
    const { controller, calls } = createHarness();
    controller.handle({ type: 'tapFlag', language: 'de' });
    controller.handle({ type: 'tapCharacter', character: 'horse' });
    expect(calls.slice(-2)).toEqual(['label:horse:Pferd', 'play:sound/horse+name/de/horse']);
  });

  it('shows hiragana and romaji in Japanese', () => {
    const { controller, calls } = createHarness();
    controller.handle({ type: 'tapFlag', language: 'ja' });
    controller.handle({ type: 'tapCharacter', character: 'cat' });
    expect(calls).toContain('label:cat:ねこ/neko');
  });

  it('shows the name when a placed animal is tapped, not on the first leap', async () => {
    const { controller, calls, leaps } = createHarness();
    controller.handle({ type: 'tapIcon', character: 'cow' });
    leaps.get('cow')?.resolve();
    await flushMicrotasks();
    expect(calls.some((call) => call.startsWith('label:'))).toBe(false);
    controller.handle({ type: 'tapCharacter', character: 'cow' });
    expect(calls.slice(-2)).toEqual(['label:cow:mucca', 'play:sound/cow+name/it/cow']);
  });

  it('replaces the name at once when another animal is tapped', () => {
    const { controller, calls } = createHarness();
    controller.handle({ type: 'tapCharacter', character: 'cat' });
    controller.handle({ type: 'tapCharacter', character: 'dog' });
    expect(calls.filter((call) => call.startsWith('label:'))).toEqual(['label:cat:gatto', 'label:dog:cane']);
  });

  it('hides the name at once when an unplaced icon is tapped, before the leap', () => {
    const { controller, calls } = createHarness();
    controller.handle({ type: 'tapCharacter', character: 'cat' });
    controller.handle({ type: 'tapIcon', character: 'dog' });
    expect(calls.slice(-2)).toEqual(['label:hide', 'leap:dog']);
  });

  it('hides the name on a flag tap', () => {
    const { controller, scene } = createHarness();
    controller.handle({ type: 'tapCharacter', character: 'cat' });
    controller.handle({ type: 'tapFlag', language: 'es' });
    expect(scene.hideLabel).toHaveBeenCalledTimes(1);
  });

  it('hides the name 1.5 s after the playback ends', async () => {
    vi.useFakeTimers();
    const { controller, scene, plays } = createHarness();
    controller.handle({ type: 'tapCharacter', character: 'bird' });
    vi.advanceTimersByTime(5000);
    expect(scene.hideLabel).not.toHaveBeenCalled();
    plays[0].resolve('ended');
    await flushMicrotasks();
    vi.advanceTimersByTime(1499);
    expect(scene.hideLabel).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(scene.hideLabel).toHaveBeenCalledTimes(1);
  });

  it('keeps the new name when a tap comes during the 1.5 s after the previous playback', async () => {
    vi.useFakeTimers();
    const { controller, scene, calls, plays } = createHarness();
    controller.handle({ type: 'tapCharacter', character: 'cat' });
    plays[0].resolve('ended');
    await flushMicrotasks();
    vi.advanceTimersByTime(1000);
    controller.handle({ type: 'tapCharacter', character: 'dog' });
    vi.advanceTimersByTime(5000);
    expect(scene.hideLabel).not.toHaveBeenCalled();
    expect(calls.filter((call) => call.startsWith('label:')).at(-1)).toBe('label:dog:cane');
  });

  it('does not hide the new name when the superseded playback ends late', async () => {
    vi.useFakeTimers();
    const { controller, scene, plays } = createHarness();
    controller.handle({ type: 'tapCharacter', character: 'cat' });
    controller.handle({ type: 'tapCharacter', character: 'dog' });
    plays[0].resolve('interrupted');
    await flushMicrotasks();
    vi.advanceTimersByTime(5000);
    expect(scene.hideLabel).not.toHaveBeenCalled();
  });
});

describe('createController per suitcase', () => {
  it('starts the rails in the language the controller is created with', () => {
    const { rails } = createHarness(PARCO, 'ja');
    expect(rails.setLanguage).toHaveBeenCalledWith('ja');
  });

  it('tells the owner which language was chosen', () => {
    const { controller, onLanguage } = createHarness();
    controller.handle({ type: 'tapFlag', language: 'de' });
    expect(onLanguage).toHaveBeenCalledWith('de');
  });

  describe('with the teatro', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('plays the clack without a singer when a number enters', async () => {
      const { controller, calls, leaps } = createHarness(TEATRO);
      controller.handle({ type: 'tapIcon', character: 'n3' });
      leaps.get('n3')?.resolve();
      await flushMicrotasks();
      expect(calls).toEqual(['leap:n3', 'play:clack']);
    });

    it('pops the first number that entered when a sixth arrives', async () => {
      const { controller, scene, rails, audio, calls, leaps, exits } = createHarness(TEATRO);
      for (const number of ['n1', 'n2', 'n3', 'n4', 'n5'] as const) {
        controller.handle({ type: 'tapIcon', character: number });
        leaps.get(number)?.resolve();
        await flushMicrotasks();
      }
      calls.length = 0;
      controller.handle({ type: 'tapIcon', character: 'n6' });
      expect(calls).toEqual(['stop', 'exit:n1']);
      exits.get('n1')?.resolve();
      await flushMicrotasks();
      leaps.get('n6')?.resolve();
      await flushMicrotasks();
      expect(calls).toEqual(['stop', 'exit:n1', 'play:pop', 'leap:n6', 'play:clack']);
      expect(rails.markUnplaced).toHaveBeenCalledWith('n1');
      const hideOrder = vi.mocked(scene.hideCharacter).mock.invocationCallOrder[0];
      const unplaceOrder = vi.mocked(rails.markUnplaced).mock.invocationCallOrder[0];
      const popOrder = vi.mocked(audio.play).mock.invocationCallOrder.at(-2);
      expect(hideOrder).toBeLessThan(unplaceOrder);
      expect(unplaceOrder).toBeLessThan(popOrder ?? 0);
    });

    it('keeps the stage in sync when a sixth number is tapped twice during the forced exit', async () => {
      const { controller, scene, rails, calls, leaps, exits } = createHarness(TEATRO);
      for (const number of ['n1', 'n2', 'n3', 'n4', 'n5'] as const) {
        controller.handle({ type: 'tapIcon', character: number });
        leaps.get(number)?.resolve();
        await flushMicrotasks();
      }
      controller.handle({ type: 'tapIcon', character: 'n6' });
      controller.handle({ type: 'tapIcon', character: 'n6' });
      exits.get('n1')?.resolve();
      exits.get('n6')?.resolve();
      await flushMicrotasks();
      expect(calls).not.toContain('leap:n6');
      expect(rails.markPlaced).not.toHaveBeenCalledWith('n6');
      controller.handle({ type: 'tapIcon', character: 'n7' });
      leaps.get('n7')?.resolve();
      await flushMicrotasks();
      const onStage = new Set(vi.mocked(scene.showCharacter).mock.calls.map(([character]) => character));
      for (const [character] of vi.mocked(scene.hideCharacter).mock.calls) onStage.delete(character);
      expect([...onStage].sort()).toEqual(['n2', 'n3', 'n4', 'n5', 'n7']);
      expect(onStage.size).toBe(5);
    });

    it('shows the number with its digit when it is tapped in Japanese', () => {
      const { controller, scene, calls } = createHarness(TEATRO, 'ja');
      controller.handle({ type: 'tapCharacter', character: 'n3' });
      expect(calls).toEqual(['sing:n3:true', 'label:n3:さん/san', 'play:name/ja/n3']);
      expect(scene.showLabel).toHaveBeenCalledWith('n3', { figure: '3', word: 'さん', reading: 'san' });
    });
  });

  describe('dispose', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('stops the audio and the label and leaves a pending playback silent', async () => {
      vi.useFakeTimers();
      const { controller, scene, audio, calls, plays } = createHarness();
      controller.handle({ type: 'tapCharacter', character: 'cat' });
      controller.dispose();
      expect(audio.stop).toHaveBeenCalledTimes(1);
      expect(scene.hideLabel).toHaveBeenCalledTimes(1);
      const callsAtDispose = [...calls];
      plays[0].resolve('ended');
      await flushMicrotasks();
      vi.advanceTimersByTime(5000);
      expect(calls).toEqual(callsAtDispose);
      expect(scene.hideLabel).toHaveBeenCalledTimes(1);
    });

    it('cancels the delayed label hide that was already scheduled', async () => {
      vi.useFakeTimers();
      const { controller, scene, plays } = createHarness();
      controller.handle({ type: 'tapCharacter', character: 'cat' });
      plays[0].resolve('ended');
      await flushMicrotasks();
      controller.dispose();
      expect(scene.hideLabel).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(5000);
      expect(scene.hideLabel).toHaveBeenCalledTimes(1);
    });

    it('does not continue a turn that was waiting for a leap or an exit', async () => {
      const { controller, rails, calls, leaps } = createHarness();
      controller.handle({ type: 'tapIcon', character: 'cat' });
      controller.dispose();
      const callsAtDispose = [...calls];
      leaps.get('cat')?.resolve();
      await flushMicrotasks();
      expect(calls).toEqual(callsAtDispose);
      expect(rails.markUnplaced).not.toHaveBeenCalled();
    });

    it('ignores events after it was disposed', () => {
      const { controller, calls } = createHarness();
      controller.dispose();
      const callsAtDispose = [...calls];
      controller.handle({ type: 'tapCharacter', character: 'cat' });
      expect(calls).toEqual(callsAtDispose);
    });
  });
});
