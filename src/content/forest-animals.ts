import type { LanguageCode } from './languages';

export const FOREST_ANIMAL_IDS = ['owl', 'wolf', 'frog', 'cricket', 'snake'] as const;
export type ForestAnimalId = (typeof FOREST_ANIMAL_IDS)[number];

export const FOREST_ANIMAL_NAMES: Record<ForestAnimalId, Record<LanguageCode, string>> = {
  owl: { it: 'gufo', en: 'owl', fr: 'hibou', es: 'búho', de: 'Eule', ja: 'ふくろう' },
  wolf: { it: 'lupo', en: 'wolf', fr: 'loup', es: 'lobo', de: 'Wolf', ja: 'おおかみ' },
  frog: { it: 'rana', en: 'frog', fr: 'grenouille', es: 'rana', de: 'Frosch', ja: 'かえる' },
  cricket: { it: 'grillo', en: 'cricket', fr: 'grillon', es: 'grillo', de: 'Grille', ja: 'こおろぎ' },
  snake: { it: 'serpente', en: 'snake', fr: 'serpent', es: 'serpiente', de: 'Schlange', ja: 'へび' },
};
