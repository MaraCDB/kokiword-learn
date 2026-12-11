import type { ClipId } from '../audio/clips';
import { isAnimalId } from '../content/animals';
import type { CharacterId, SceneAnimalId } from '../content/characters';
import { isForestAnimalId } from '../content/forest-animals';
import type { LanguageCode } from '../content/languages';
import { isSeaAnimalId } from '../content/sea-animals';

export interface SuitcaseRules {
  entryClips(character: CharacterId): ClipId[];
  entrySinger: boolean;
  tapClips(character: CharacterId, language: LanguageCode): ClipId[];
  maxOnStage: number | null;
}

function singingAnimalRules<Animal extends SceneAnimalId>(
  isMember: (character: string) => character is Animal,
  notMemberMessage: string,
): SuitcaseRules {
  function soundClip(character: CharacterId): ClipId {
    if (!isMember(character)) {
      throw new Error(`${notMemberMessage}: ${character}`);
    }
    return `sound/${character}`;
  }

  return {
    entryClips: (character) => [soundClip(character)],
    entrySinger: true,
    tapClips: (character, language) => [`name/${language}/${character}`, soundClip(character)],
    maxOnStage: null,
  };
}

export const PARCO_RULES = singingAnimalRules(isAnimalId, 'Not an animal');

export const BOSCO_RULES = singingAnimalRules(isForestAnimalId, 'Not a forest animal');

export const MARE_RULES = singingAnimalRules(isSeaAnimalId, 'Not a sea animal');

export const TEATRO_RULES: SuitcaseRules = {
  entryClips: () => ['clack'],
  entrySinger: false,
  tapClips: (character, language) => [`name/${language}/${character}`],
  maxOnStage: 5,
};
