import type { LanguageCode } from './languages';

export const ANIMAL_IDS = ['cat', 'dog', 'cow', 'horse', 'bird'] as const;
export type AnimalId = (typeof ANIMAL_IDS)[number];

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
