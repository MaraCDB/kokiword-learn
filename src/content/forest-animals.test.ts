import { describe, expect, it } from 'vitest';
import {
  FOREST_ANIMAL_IDS,
  FOREST_ANIMAL_NAMES,
  FOREST_ANIMAL_ROMAJI,
  FOREST_ANIMAL_SOURCE_FILES,
  FOREST_ANIMAL_SOURCE_NAMES,
  forestAnimalLabel,
  isForestAnimalId,
} from './forest-animals';
import { LANGUAGE_CODES } from './languages';

describe('isForestAnimalId', () => {
  it('accepts every forest animal and nothing else', () => {
    expect(FOREST_ANIMAL_IDS.every(isForestAnimalId)).toBe(true);
    expect(isForestAnimalId('owl')).toBe(true);
    expect(['cat', 'n1', ''].some(isForestAnimalId)).toBe(false);
  });
});

describe('forest animal tables', () => {
  it('uses the agreed romaji with macrons', () => {
    expect(FOREST_ANIMAL_ROMAJI).toEqual({
      owl: 'fukurō',
      wolf: 'ōkami',
      frog: 'kaeru',
      cricket: 'kōrogi',
      snake: 'hebi',
    });
  });

  it('names the source files after the Italian names', () => {
    expect(FOREST_ANIMAL_SOURCE_NAMES).toEqual({
      owl: 'gufo',
      wolf: 'lupo',
      frog: 'rana',
      cricket: 'grillo',
      snake: 'serpente',
    });
  });

  it('maps every animal to its still and singing photo', () => {
    expect(FOREST_ANIMAL_SOURCE_FILES).toEqual({
      owl: { still: 'gufo1.jpg', sing: 'gufo2.jpg' },
      wolf: { still: 'lupo1.jpg', sing: 'lupo2.jpg' },
      frog: { still: 'rana.jpg', sing: 'rana2.jpg' },
      cricket: { still: 'grillo1.jpg', sing: 'grillo2.jpg' },
      snake: { still: 'serpente.jpg', sing: 'serpente2.jpg' },
    });
  });
});

describe('forestAnimalLabel', () => {
  it('writes the name from FOREST_ANIMAL_NAMES for every animal and language', () => {
    for (const animal of FOREST_ANIMAL_IDS) {
      for (const language of LANGUAGE_CODES) {
        expect(forestAnimalLabel(animal, language).word).toBe(FOREST_ANIMAL_NAMES[animal][language]);
      }
    }
  });

  it('adds the romaji reading only in Japanese', () => {
    expect(forestAnimalLabel('wolf', 'ja')).toEqual({ figure: null, word: 'おおかみ', reading: 'ōkami' });
    expect(forestAnimalLabel('frog', 'de')).toEqual({ figure: null, word: 'Frosch', reading: null });
  });
});
