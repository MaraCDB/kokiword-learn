import type { AnimalId } from './animals';
import type { NumberId } from './numbers';

export type CharacterId = AnimalId | NumberId;

export interface CharacterLabel {
  figure: string | null;
  word: string;
  reading: string | null;
}
