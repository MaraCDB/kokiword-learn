import { ANIMAL_IDS } from '../content/animals';
import type { CharacterId, SceneAnimalId } from '../content/characters';
import { FOREST_ANIMAL_IDS } from '../content/forest-animals';
import { LANGUAGE_CODES, type LanguageCode } from '../content/languages';
import { NUMBER_IDS } from '../content/numbers';
import { QUIZ_PHRASE_IDS, type QuizPhraseId } from '../content/quiz-phrases';
import { SEA_ANIMAL_IDS } from '../content/sea-animals';

export type ClipId =
  | `sound/${SceneAnimalId}`
  | `name/${LanguageCode}/${CharacterId}`
  | `welcome/${LanguageCode}`
  | `language/${LanguageCode}`
  | `quiz/${LanguageCode}/${QuizPhraseId}`
  | 'pop'
  | 'clack'
  | 'cheer';

export const ALL_CLIP_IDS: readonly ClipId[] = [
  ...ANIMAL_IDS.map((animal): ClipId => `sound/${animal}`),
  ...LANGUAGE_CODES.flatMap((language) =>
    ANIMAL_IDS.map((animal): ClipId => `name/${language}/${animal}`),
  ),
  ...LANGUAGE_CODES.map((language): ClipId => `welcome/${language}`),
  'pop',
  ...LANGUAGE_CODES.flatMap((language) =>
    NUMBER_IDS.map((number): ClipId => `name/${language}/${number}`),
  ),
  'clack',
  ...FOREST_ANIMAL_IDS.map((animal): ClipId => `sound/${animal}`),
  ...LANGUAGE_CODES.flatMap((language) =>
    FOREST_ANIMAL_IDS.map((animal): ClipId => `name/${language}/${animal}`),
  ),
  ...LANGUAGE_CODES.map((language): ClipId => `language/${language}`),
  ...SEA_ANIMAL_IDS.map((animal): ClipId => `sound/${animal}`),
  ...LANGUAGE_CODES.flatMap((language) =>
    SEA_ANIMAL_IDS.map((animal): ClipId => `name/${language}/${animal}`),
  ),
  ...LANGUAGE_CODES.flatMap((language) =>
    QUIZ_PHRASE_IDS.map((phrase): ClipId => `quiz/${language}/${phrase}`),
  ),
  'cheer',
];

/** Builds the URL of a clip's MP3 file under the given base path (which ends with a slash). */
export function clipUrl(id: ClipId, base: string): string {
  return `${base}audio/${id}.mp3`;
}
