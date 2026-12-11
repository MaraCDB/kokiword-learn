import type { CharacterId } from '../content/characters';
import {
  SEA_ANIMAL_IDS,
  SEA_ANIMAL_NAMES,
  seaAnimalLabel,
  isSeaAnimalId,
  type SeaAnimalId,
} from '../content/sea-animals';
import { MARE_RULES } from '../game/rules';
import mareJson from '../scene/mare.json';
import seaAnimalCrops from '../scene/sea-animal-crops.json';
import type { SceneCast } from '../scene/view';
import { toSceneManifest } from './scene-manifest';
import type { SuitcaseContent } from './types';

function requireSeaAnimal(character: CharacterId): SeaAnimalId {
  if (!isSeaAnimalId(character)) {
    throw new Error(`Not a sea animal: ${character}`);
  }
  return character;
}

const cast: SceneCast = {
  characters: SEA_ANIMAL_IDS,
  stillFile: (character) => `animals/${character}.webp`,
  crop: (character) => seaAnimalCrops[requireSeaAnimal(character)],
  placement: { kind: 'fixed' },
};

export const MARE: SuitcaseContent = {
  id: 'mare',
  name: 'Mare',
  closedImage: 'suitcases/mare-closed.webp',
  manifest: toSceneManifest(mareJson),
  cast,
  rules: MARE_RULES,
  icon: (character) => ({ kind: 'image', file: `animals/${requireSeaAnimal(character)}.webp` }),
  ariaName: (character) => SEA_ANIMAL_NAMES[requireSeaAnimal(character)].it,
  label: (character, language) => seaAnimalLabel(requireSeaAnimal(character), language),
};
