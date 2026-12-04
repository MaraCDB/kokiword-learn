import { describe, expect, it } from 'vitest';
import { ANIMAL_IDS, ANIMAL_NAMES, ANIMAL_ROMAJI, animalLabel, isAnimalId } from './animals';
import { LANGUAGE_CODES } from './languages';

describe('animalLabel', () => {
  it('writes the name from ANIMAL_NAMES for every animal and language', () => {
    for (const animal of ANIMAL_IDS) {
      for (const language of LANGUAGE_CODES) {
        const label = animalLabel(animal, language);
        expect(label.word).toBe(ANIMAL_NAMES[animal][language]);
        expect(label.word.length).toBeGreaterThan(0);
      }
    }
  });

  it('adds the romaji reading only in Japanese', () => {
    for (const animal of ANIMAL_IDS) {
      for (const language of LANGUAGE_CODES) {
        expect(animalLabel(animal, language).reading).toBe(language === 'ja' ? ANIMAL_ROMAJI[animal] : null);
      }
    }
  });

  it('keeps the hiragana and uses the agreed romaji', () => {
    expect(ANIMAL_IDS.map((animal) => animalLabel(animal, 'ja'))).toEqual([
      { figure: null, word: 'ねこ', reading: 'neko' },
      { figure: null, word: 'いぬ', reading: 'inu' },
      { figure: null, word: 'うし', reading: 'ushi' },
      { figure: null, word: 'うま', reading: 'uma' },
      { figure: null, word: 'とり', reading: 'tori' },
    ]);
  });
});

describe('isAnimalId', () => {
  it('accepts every animal and nothing else', () => {
    expect(ANIMAL_IDS.every(isAnimalId)).toBe(true);
    expect(['n1', 'fish', ''].some(isAnimalId)).toBe(false);
  });
});
