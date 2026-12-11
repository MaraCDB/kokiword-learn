import { describe, expect, it } from 'vitest';
import { LANGUAGE_CODES } from './languages';
import {
  SEA_ANIMAL_IDS,
  SEA_ANIMAL_NAMES,
  SEA_ANIMAL_ROMAJI,
  SEA_ANIMAL_SOURCE_FILES,
  SEA_ANIMAL_SOURCE_NAMES,
  isSeaAnimalId,
  seaAnimalLabel,
} from './sea-animals';

describe('isSeaAnimalId', () => {
  it('accepts every sea animal and nothing else', () => {
    expect(SEA_ANIMAL_IDS.every(isSeaAnimalId)).toBe(true);
    expect(isSeaAnimalId('whale')).toBe(true);
    expect(isSeaAnimalId('owl')).toBe(false);
    expect(isSeaAnimalId('Whale')).toBe(false);
    expect(['cat', 'n1', ''].some(isSeaAnimalId)).toBe(false);
  });
});

describe('sea animal tables', () => {
  it('uses the agreed romaji', () => {
    expect(SEA_ANIMAL_ROMAJI).toEqual({
      fish: 'sakana',
      dolphin: 'iruka',
      whale: 'kujira',
      crab: 'kani',
      starfish: 'hitode',
    });
  });

  it('names the source files after the Italian names', () => {
    expect(SEA_ANIMAL_SOURCE_NAMES).toEqual({
      fish: 'pesce',
      dolphin: 'delfino',
      whale: 'balena',
      crab: 'granchio',
      starfish: 'stella',
    });
  });

  it('maps every animal to its still and singing drawing', () => {
    expect(SEA_ANIMAL_SOURCE_FILES).toEqual({
      fish: { still: 'pesce1.jpg', sing: 'pesce2.jpg' },
      dolphin: { still: 'delfino1.jpg', sing: 'delfino2.jpg' },
      whale: { still: 'balena1.jpg', sing: 'balena2.jpg' },
      crab: { still: 'granchio.jpg', sing: 'granchio2.jpg' },
      starfish: { still: 'stella1.jpg', sing: 'stella2.jpg' },
    });
  });

  it('has a non-empty name in every language', () => {
    for (const animal of SEA_ANIMAL_IDS) {
      for (const language of LANGUAGE_CODES) {
        expect(SEA_ANIMAL_NAMES[animal][language].length).toBeGreaterThan(0);
      }
    }
    expect(SEA_ANIMAL_NAMES.dolphin.es).toBe('delfín');
  });
});

describe('seaAnimalLabel', () => {
  it('writes the name from SEA_ANIMAL_NAMES for every animal and language', () => {
    for (const animal of SEA_ANIMAL_IDS) {
      for (const language of LANGUAGE_CODES) {
        expect(seaAnimalLabel(animal, language).word).toBe(SEA_ANIMAL_NAMES[animal][language]);
      }
    }
  });

  it('adds the romaji reading only in Japanese', () => {
    expect(seaAnimalLabel('starfish', 'ja')).toEqual({ figure: null, word: 'ひとで', reading: 'hitode' });
    expect(seaAnimalLabel('starfish', 'fr')).toEqual({ figure: null, word: 'étoile de mer', reading: null });
  });
});
