import type { CharacterLabel } from './characters';
import type { LanguageCode } from './languages';

export const ANIMAL_IDS = ['cat', 'dog', 'cow', 'horse', 'bird'] as const;
export type AnimalId = (typeof ANIMAL_IDS)[number];

/** Whether the given id names one of the animals. */
export function isAnimalId(value: string): value is AnimalId {
  return ANIMAL_IDS.some((animal) => animal === value);
}

export const ANIMAL_SOURCE_NAMES: Record<AnimalId, string> = {
  cat: 'gatto',
  dog: 'cane',
  cow: 'mucca',
  horse: 'cavallo',
  bird: 'uccello',
};

export const ANIMAL_NAMES: Record<AnimalId, Record<LanguageCode, string>> = {
  cat: { it: 'gatto', en: 'cat', fr: 'chat', es: 'gato', de: 'Katze', ja: 'ねこ' },
  dog: { it: 'cane', en: 'dog', fr: 'chien', es: 'perro', de: 'Hund', ja: 'いぬ' },
  cow: { it: 'mucca', en: 'cow', fr: 'vache', es: 'vaca', de: 'Kuh', ja: 'うし' },
  horse: { it: 'cavallo', en: 'horse', fr: 'cheval', es: 'caballo', de: 'Pferd', ja: 'うま' },
  bird: { it: 'uccello', en: 'bird', fr: 'oiseau', es: 'pájaro', de: 'Vogel', ja: 'とり' },
};

export const ANIMAL_ROMAJI: Record<AnimalId, string> = {
  cat: 'neko',
  dog: 'inu',
  cow: 'ushi',
  horse: 'uma',
  bird: 'tori',
};

/** Written name of an animal in a language; Japanese also carries the romaji reading. */
export function animalLabel(animal: AnimalId, language: LanguageCode): CharacterLabel {
  return { figure: null, word: ANIMAL_NAMES[animal][language], reading: language === 'ja' ? ANIMAL_ROMAJI[animal] : null };
}
