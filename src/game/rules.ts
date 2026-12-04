import type { ClipId } from '../audio/clips';
import type { CharacterId } from '../content/characters';
import type { LanguageCode } from '../content/languages';

export interface SuitcaseRules {
  entryClips(character: CharacterId): ClipId[];
  entrySinger: boolean;
  tapClips(character: CharacterId, language: LanguageCode): ClipId[];
  maxOnStage: number | null;
}

export const PARCO_RULES: SuitcaseRules = {
  entryClips: (character) => [`sound/${character}` as ClipId],
  entrySinger: true,
  tapClips: (character, language) => [`sound/${character}` as ClipId, `name/${language}/${character}`],
  maxOnStage: null,
};

export const TEATRO_RULES: SuitcaseRules = {
  entryClips: () => ['clack'],
  entrySinger: false,
  tapClips: (character, language) => [`name/${language}/${character}`],
  maxOnStage: 5,
};
