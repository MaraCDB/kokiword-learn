import type { ClipId } from '../audio/clips';
import { isAnimalId } from '../content/animals';
import type { CharacterId } from '../content/characters';
import type { LanguageCode } from '../content/languages';

export interface SuitcaseRules {
  entryClips(character: CharacterId): ClipId[];
  entrySinger: boolean;
  tapClips(character: CharacterId, language: LanguageCode): ClipId[];
  maxOnStage: number | null;
}

function animalSoundClip(character: CharacterId): ClipId {
  if (!isAnimalId(character)) {
    throw new Error(`Not an animal: ${character}`);
  }
  return `sound/${character}`;
}

export const PARCO_RULES: SuitcaseRules = {
  entryClips: (character) => [animalSoundClip(character)],
  entrySinger: true,
  tapClips: (character, language) => [animalSoundClip(character), `name/${language}/${character}`],
  maxOnStage: null,
};

export const TEATRO_RULES: SuitcaseRules = {
  entryClips: () => ['clack'],
  entrySinger: false,
  tapClips: (character, language) => [`name/${language}/${character}`],
  maxOnStage: 5,
};
