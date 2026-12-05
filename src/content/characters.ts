import { isAnimalId, type AnimalId } from './animals';
import { isForestAnimalId, type ForestAnimalId } from './forest-animals';
import type { NumberId } from './numbers';

export type CharacterId = AnimalId | NumberId | ForestAnimalId;
export type SceneAnimalId = AnimalId | ForestAnimalId;

export interface CharacterLabel {
  figure: string | null;
  word: string;
  reading: string | null;
}

/** Whether the given id names an animal that lives in a scene: a park animal or a forest animal. */
export function isSceneAnimalId(value: string): value is SceneAnimalId {
  return isAnimalId(value) || isForestAnimalId(value);
}
