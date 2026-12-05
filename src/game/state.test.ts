import { describe, expect, it } from 'vitest';
import type { CharacterId } from '../content/characters';
import { PARCO_RULES, TEATRO_RULES, type SuitcaseRules } from './rules';
import { initialState, reduce, type GameState } from './state';

function placeAll(characters: CharacterId[], rules: SuitcaseRules): GameState {
  return characters.reduce(
    (state, character) => reduce(state, { type: 'tapIcon', character }, rules).state,
    initialState(),
  );
}

describe('initialState', () => {
  it('starts in Italian with no animals placed', () => {
    const state = initialState();
    expect(state.language).toBe('it');
    expect(state.placed.length).toBe(0);
  });

  it('starts in the requested language', () => {
    expect(initialState('ja').language).toBe('ja');
  });
});

describe('reduce with the Parco rules', () => {
  it('places an animal tapped on its icon and makes it leap and sing', () => {
    const { state, effects } = reduce(initialState(), { type: 'tapIcon', character: 'cat' }, PARCO_RULES);
    expect(state.placed.includes('cat')).toBe(true);
    expect(effects).toEqual([
      { type: 'leap', character: 'cat' },
      { type: 'play', clips: ['sound/cat'], singer: 'cat' },
    ]);
  });

  it('sends a placed animal back and plays the pop when its icon is tapped again', () => {
    const withCat = reduce(initialState(), { type: 'tapIcon', character: 'cat' }, PARCO_RULES).state;
    const { state, effects } = reduce(withCat, { type: 'tapIcon', character: 'cat' }, PARCO_RULES);
    expect(state.placed.includes('cat')).toBe(false);
    expect(effects).toEqual([
      { type: 'retreat', character: 'cat' },
      { type: 'play', clips: ['pop'], singer: null },
    ]);
  });

  it('brings the animal back after it was sent away and keeps the others placed', () => {
    const both = placeAll(['cat', 'dog'], PARCO_RULES);
    const withoutCat = reduce(both, { type: 'tapIcon', character: 'cat' }, PARCO_RULES).state;
    expect([...withoutCat.placed]).toEqual(['dog']);
    const { state, effects } = reduce(withoutCat, { type: 'tapIcon', character: 'cat' }, PARCO_RULES);
    expect(state.placed.includes('cat')).toBe(true);
    expect(effects[0]).toEqual({ type: 'leap', character: 'cat' });
  });

  it('plays the sound and the name in the chosen language when an animal is tapped', () => {
    const french = reduce(initialState(), { type: 'tapFlag', language: 'fr' }, PARCO_RULES).state;
    const { effects } = reduce(french, { type: 'tapCharacter', character: 'dog' }, PARCO_RULES);
    expect(effects).toEqual([{ type: 'play', clips: ['sound/dog', 'name/fr/dog'], singer: 'dog' }]);
  });

  it('changes language and plays the language name when a flag is tapped', () => {
    const { state, effects } = reduce(initialState(), { type: 'tapFlag', language: 'ja' }, PARCO_RULES);
    expect(state.language).toBe('ja');
    expect(effects).toEqual([{ type: 'play', clips: ['language/ja'], singer: null }]);
  });

  it('does not mutate the incoming state', () => {
    const original = initialState();
    const withCat = reduce(original, { type: 'tapIcon', character: 'cat' }, PARCO_RULES).state;
    const snapshot = [...withCat.placed];
    reduce(withCat, { type: 'tapIcon', character: 'dog' }, PARCO_RULES);
    reduce(withCat, { type: 'tapIcon', character: 'cat' }, PARCO_RULES);
    reduce(withCat, { type: 'tapFlag', language: 'de' }, PARCO_RULES);
    expect([...original.placed]).toEqual([]);
    expect([...withCat.placed]).toEqual(snapshot);
    expect(withCat.language).toBe('it');
  });

  it('never forces an animal out, even with five on the scene', () => {
    const full = placeAll(['cat', 'dog', 'cow', 'horse', 'bird'], PARCO_RULES);
    expect(full.placed).toEqual(['cat', 'dog', 'cow', 'horse', 'bird']);
    const { state, effects } = reduce(full, { type: 'tapIcon', character: 'cat' }, PARCO_RULES);
    expect(state.placed).toEqual(['dog', 'cow', 'horse', 'bird']);
    expect(effects[0]).toEqual({ type: 'retreat', character: 'cat' });
  });
});

describe('reduce with the Teatro rules', () => {
  it('places a number with a clack and no singer', () => {
    const { state, effects } = reduce(initialState(), { type: 'tapIcon', character: 'n3' }, TEATRO_RULES);
    expect(state.placed).toEqual(['n3']);
    expect(effects).toEqual([
      { type: 'leap', character: 'n3' },
      { type: 'play', clips: ['clack'], singer: null },
    ]);
  });

  it('says the number name in the chosen language when it is tapped', () => {
    const french = reduce(initialState(), { type: 'tapFlag', language: 'fr' }, TEATRO_RULES).state;
    const { effects } = reduce(french, { type: 'tapCharacter', character: 'n3' }, TEATRO_RULES);
    expect(effects).toEqual([{ type: 'play', clips: ['name/fr/n3'], singer: 'n3' }]);
  });

  it('sends the first number out with a pop when a sixth comes in', () => {
    const full = placeAll(['n1', 'n2', 'n3', 'n4', 'n5'], TEATRO_RULES);
    const { state, effects } = reduce(full, { type: 'tapIcon', character: 'n6' }, TEATRO_RULES);
    expect(state.placed).toEqual(['n2', 'n3', 'n4', 'n5', 'n6']);
    expect(effects).toEqual([
      { type: 'retreat', character: 'n1' },
      { type: 'play', clips: ['pop'], singer: null },
      { type: 'leap', character: 'n6' },
      { type: 'play', clips: ['clack'], singer: null },
    ]);
  });

  it('keeps five numbers on the stage after eight quick taps', () => {
    const state = placeAll(['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8'], TEATRO_RULES);
    expect(state.placed).toEqual(['n4', 'n5', 'n6', 'n7', 'n8']);
  });

  it('sends a placed number back with a pop when its icon is tapped again', () => {
    const state = placeAll(['n1', 'n2', 'n3'], TEATRO_RULES);
    const result = reduce(state, { type: 'tapIcon', character: 'n2' }, TEATRO_RULES);
    expect(result.state.placed).toEqual(['n1', 'n3']);
    expect(result.effects).toEqual([
      { type: 'retreat', character: 'n2' },
      { type: 'play', clips: ['pop'], singer: null },
    ]);
  });
});
