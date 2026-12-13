import { VOICE_SETS, type VoiceSet } from '../../recorder/voices';
import type { ClipId } from '../../src/audio/clips';
import { ANIMAL_IDS } from '../../src/content/animals';
import { FOREST_ANIMAL_IDS } from '../../src/content/forest-animals';
import type { LanguageCode } from '../../src/content/languages';
import { NUMBER_IDS } from '../../src/content/numbers';
import { QUIZ_PHRASE_IDS } from '../../src/content/quiz-phrases';
import { SEA_ANIMAL_IDS } from '../../src/content/sea-animals';

/** Whether the given value names one of the recorded voice sets. */
export function isVoiceSet(value: string): value is VoiceSet {
  return VOICE_SETS.some((set) => set === value);
}

/** Clip ids of a voice set in a language, one per recorded segment and in recording order. */
export function voiceClipIds(set: VoiceSet, language: LanguageCode): ClipId[] {
  if (set === 'numbers') return NUMBER_IDS.map((numberId): ClipId => `name/${language}/${numberId}`);
  if (set === 'quiz') return QUIZ_PHRASE_IDS.map((phraseId): ClipId => `quiz/${language}/${phraseId}`);
  if (set === 'sea') return SEA_ANIMAL_IDS.map((animalId): ClipId => `name/${language}/${animalId}`);
  if (set === 'forest') {
    return [`language/${language}`, ...FOREST_ANIMAL_IDS.map((animalId): ClipId => `name/${language}/${animalId}`)];
  }
  return [`welcome/${language}`, ...ANIMAL_IDS.map((animalId): ClipId => `name/${language}/${animalId}`)];
}
