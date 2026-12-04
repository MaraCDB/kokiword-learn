import { ANIMAL_IDS, type AnimalId } from '../content/animals';
import type { CharacterId } from '../content/characters';
import { LANGUAGE_CODES, type LanguageCode } from '../content/languages';
import { NUMBER_IDS } from '../content/numbers';

export type ClipId =
  | `sound/${AnimalId}`
  | `name/${LanguageCode}/${CharacterId}`
  | `welcome/${LanguageCode}`
  | 'pop'
  | 'clack';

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
];

/** Builds the URL of a clip's MP3 file under the given base path (which ends with a slash). */
export function clipUrl(id: ClipId, base: string): string {
  return `${base}audio/${id}.mp3`;
}
