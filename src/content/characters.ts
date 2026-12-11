import { isAnimalId, type AnimalId } from './animals';
import { isForestAnimalId, type ForestAnimalId } from './forest-animals';
import type { NumberId } from './numbers';
import { isSeaAnimalId, type SeaAnimalId } from './sea-animals';

export type CharacterId = AnimalId | NumberId | ForestAnimalId | SeaAnimalId;
export type SceneAnimalId = AnimalId | ForestAnimalId | SeaAnimalId;

export interface CharacterLabel {
  figure: string | null;
  word: string;
  reading: string | null;
}

/** Whether the given id names an animal that lives in a scene: a park, forest or sea animal. */
export function isSceneAnimalId(value: string): value is SceneAnimalId {
  return isAnimalId(value) || isForestAnimalId(value) || isSeaAnimalId(value);
}
