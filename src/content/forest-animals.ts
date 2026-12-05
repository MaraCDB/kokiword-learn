import type { CharacterLabel } from './characters';
import type { LanguageCode } from './languages';

export const FOREST_ANIMAL_IDS = ['owl', 'wolf', 'frog', 'cricket', 'snake'] as const;
export type ForestAnimalId = (typeof FOREST_ANIMAL_IDS)[number];

/** Whether the given id names one of the forest animals. */
export function isForestAnimalId(value: string): value is ForestAnimalId {
  return FOREST_ANIMAL_IDS.some((animal) => animal === value);
}

export const FOREST_ANIMAL_SOURCE_NAMES: Record<ForestAnimalId, string> = {
  owl: 'gufo',
  wolf: 'lupo',
  frog: 'rana',
  cricket: 'grillo',
  snake: 'serpente',
};

export const FOREST_ANIMAL_SOURCE_FILES: Record<ForestAnimalId, { still: string; sing: string }> = {
  owl: { still: 'gufo1.jpg', sing: 'gufo2.jpg' },
  wolf: { still: 'lupo1.jpg', sing: 'lupo2.jpg' },
  frog: { still: 'rana.jpg', sing: 'rana2.jpg' },
  cricket: { still: 'grillo1.jpg', sing: 'grillo2.jpg' },
  snake: { still: 'serpente.jpg', sing: 'serpente2.jpg' },
};

export const FOREST_ANIMAL_NAMES: Record<ForestAnimalId, Record<LanguageCode, string>> = {
  owl: { it: 'gufo', en: 'owl', fr: 'hibou', es: 'búho', de: 'Eule', ja: 'ふくろう' },
  wolf: { it: 'lupo', en: 'wolf', fr: 'loup', es: 'lobo', de: 'Wolf', ja: 'おおかみ' },
  frog: { it: 'rana', en: 'frog', fr: 'grenouille', es: 'rana', de: 'Frosch', ja: 'かえる' },
  cricket: { it: 'grillo', en: 'cricket', fr: 'grillon', es: 'grillo', de: 'Grille', ja: 'こおろぎ' },
  snake: { it: 'serpente', en: 'snake', fr: 'serpent', es: 'serpiente', de: 'Schlange', ja: 'へび' },
};

export const FOREST_ANIMAL_ROMAJI: Record<ForestAnimalId, string> = {
  owl: 'fukurō',
  wolf: 'ōkami',
  frog: 'kaeru',
  cricket: 'kōrogi',
  snake: 'hebi',
};

/** Written name of a forest animal in a language; Japanese also carries the romaji reading. */
export function forestAnimalLabel(animal: ForestAnimalId, language: LanguageCode): CharacterLabel {
  return { figure: null, word: FOREST_ANIMAL_NAMES[animal][language], reading: language === 'ja' ? FOREST_ANIMAL_ROMAJI[animal] : null };
}
