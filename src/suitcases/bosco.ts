import type { CharacterId } from '../content/characters';
import {
  FOREST_ANIMAL_IDS,
  FOREST_ANIMAL_NAMES,
  forestAnimalLabel,
  isForestAnimalId,
  type ForestAnimalId,
} from '../content/forest-animals';
import { BOSCO_RULES } from '../game/rules';
import boscoJson from '../scene/bosco.json';
import forestAnimalCrops from '../scene/forest-animal-crops.json';
import type { SceneCast } from '../scene/view';
import { toSceneManifest } from './scene-manifest';
import type { SuitcaseContent } from './types';

function requireForestAnimal(character: CharacterId): ForestAnimalId {
  if (!isForestAnimalId(character)) {
    throw new Error(`Not a forest animal: ${character}`);
  }
  return character;
}

const cast: SceneCast = {
  characters: FOREST_ANIMAL_IDS,
  stillFile: (character) => `animals/${character}.webp`,
  crop: (character) => forestAnimalCrops[requireForestAnimal(character)],
  placement: { kind: 'fixed' },
};

export const BOSCO: SuitcaseContent = {
  id: 'bosco',
  name: 'Bosco',
  closedImage: 'suitcases/bosco-closed.webp',
  manifest: toSceneManifest(boscoJson),
  cast,
  rules: BOSCO_RULES,
  icon: (character) => ({ kind: 'image', file: `animals/${requireForestAnimal(character)}.webp` }),
  ariaName: (character) => FOREST_ANIMAL_NAMES[requireForestAnimal(character)].it,
  label: (character, language) => forestAnimalLabel(requireForestAnimal(character), language),
};
