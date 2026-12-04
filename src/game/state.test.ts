import { describe, expect, it } from 'vitest';
import { initialState, reduce } from './state';

describe('initialState', () => {
  it('starts in Italian with no animals placed', () => {
    const state = initialState();
    expect(state.language).toBe('it');
    expect(state.placed.size).toBe(0);
  });
});

describe('reduce', () => {
  it('places an animal tapped on its icon and makes it leap and sing', () => {
    const { state, effects } = reduce(initialState(), { type: 'tapIcon', animal: 'cat' });
    expect(state.placed.has('cat')).toBe(true);
    expect(effects).toEqual([
      { type: 'leap', animal: 'cat' },
      { type: 'play', clips: ['sound/cat'], singer: 'cat' },
    ]);
  });

  it('sends a placed animal back and plays the pop when its icon is tapped again', () => {
    const withCat = reduce(initialState(), { type: 'tapIcon', animal: 'cat' }).state;
    const { state, effects } = reduce(withCat, { type: 'tapIcon', animal: 'cat' });
    expect(state.placed.has('cat')).toBe(false);
    expect(effects).toEqual([
      { type: 'retreat', animal: 'cat' },
      { type: 'play', clips: ['pop'], singer: null },
    ]);
  });

  it('brings the animal back after it was sent away and keeps the others placed', () => {
    const both = reduce(reduce(initialState(), { type: 'tapIcon', animal: 'cat' }).state, { type: 'tapIcon', animal: 'dog' }).state;
    const withoutCat = reduce(both, { type: 'tapIcon', animal: 'cat' }).state;
    expect([...withoutCat.placed]).toEqual(['dog']);
    const { state, effects } = reduce(withoutCat, { type: 'tapIcon', animal: 'cat' });
    expect(state.placed.has('cat')).toBe(true);
    expect(effects[0]).toEqual({ type: 'leap', animal: 'cat' });
  });

  it('plays the sound and the name in the chosen language when an animal is tapped', () => {
    const french = reduce(initialState(), { type: 'tapFlag', language: 'fr' }).state;
    const { effects } = reduce(french, { type: 'tapAnimal', animal: 'dog' });
    expect(effects).toEqual([{ type: 'play', clips: ['sound/dog', 'name/fr/dog'], singer: 'dog' }]);
  });

  it('changes language and plays the welcome when a flag is tapped', () => {
    const { state, effects } = reduce(initialState(), { type: 'tapFlag', language: 'ja' });
    expect(state.language).toBe('ja');
    expect(effects).toEqual([{ type: 'play', clips: ['welcome/ja'], singer: null }]);
  });

  it('does not mutate the incoming state', () => {
    const original = initialState();
    const withCat = reduce(original, { type: 'tapIcon', animal: 'cat' }).state;
    const snapshot = [...withCat.placed];
    reduce(withCat, { type: 'tapIcon', animal: 'dog' });
    reduce(withCat, { type: 'tapIcon', animal: 'cat' });
    reduce(withCat, { type: 'tapFlag', language: 'de' });
    expect([...original.placed]).toEqual([]);
    expect([...withCat.placed]).toEqual(snapshot);
    expect(withCat.language).toBe('it');
  });
});
