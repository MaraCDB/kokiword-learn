import { ANIMAL_IDS, ANIMAL_NAMES, animalLabel, isAnimalId, type AnimalId } from '../content/animals';
import type { CharacterId } from '../content/characters';
import { PARCO_RULES } from '../game/rules';
import animalCrops from '../scene/animal-crops.json';
import parcoJson from '../scene/parco.json';
import type { SceneCast } from '../scene/view';
import { toSceneManifest } from './scene-manifest';
import type { SuitcaseContent } from './types';

function requireAnimal(character: CharacterId): AnimalId {
  if (!isAnimalId(character)) {
    throw new Error(`Not an animal: ${character}`);
  }
  return character;
}

const cast: SceneCast = {
  characters: ANIMAL_IDS,
  stillFile: (character) => `animals/${character}.webp`,
  crop: (character) => animalCrops[requireAnimal(character)],
  placement: { kind: 'fixed' },
};

export const PARCO: SuitcaseContent = {
  id: 'parco',
  name: 'Parco',
  closedImage: 'suitcase-closed.webp',
  manifest: toSceneManifest(parcoJson),
  cast,
  rules: PARCO_RULES,
  icon: (character) => ({ kind: 'image', file: `animals/${requireAnimal(character)}.webp` }),
  ariaName: (character) => ANIMAL_NAMES[requireAnimal(character)].it,
  label: (character, language) => animalLabel(requireAnimal(character), language),
};
