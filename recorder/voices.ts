import { ANIMAL_IDS, ANIMAL_NAMES } from '../src/content/animals';
import { FOREST_ANIMAL_IDS, FOREST_ANIMAL_NAMES } from '../src/content/forest-animals';
import { LANGUAGES, type LanguageCode } from '../src/content/languages';
import { NUMBER_IDS, NUMBER_NAMES } from '../src/content/numbers';
import { QUIZ_PHRASE_IDS, QUIZ_PHRASES } from '../src/content/quiz-phrases';
import { SEA_ANIMAL_IDS, SEA_ANIMAL_NAMES } from '../src/content/sea-animals';

export const VOICE_SETS = ['animals', 'numbers', 'forest', 'sea', 'quiz'] as const;
export type VoiceSet = (typeof VOICE_SETS)[number];

/**
 * Returns the Google voice whose language matches `speechLang` exactly, or null when none exists.
 */
export function pickGoogleVoice<Voice extends { name: string; lang: string }>(
  voices: readonly Voice[],
  speechLang: string,
): Voice | null {
  return voices.find((voice) => voice.name.includes('Google') && voice.lang === speechLang) ?? null;
}

/**
 * Returns the phrases to record for a language. The animals set is the welcome, then the animal names in ANIMAL_IDS order;
 * the numbers set is the number names from one to ten; the forest set is the language's own name, then the forest
 * animal names in FOREST_ANIMAL_IDS order; the sea set is the sea animal names in SEA_ANIMAL_IDS order, without the
 * language's own name; the quiz set is the three final phrases in QUIZ_PHRASE_IDS order.
 */
export function buildScript(language: LanguageCode, set: VoiceSet = 'animals'): string[] {
  if (set === 'numbers') return NUMBER_IDS.map((numberId) => NUMBER_NAMES[numberId][language]);
  if (set === 'quiz') return QUIZ_PHRASE_IDS.map((phraseId) => QUIZ_PHRASES[phraseId][language]);
  if (set === 'sea') return SEA_ANIMAL_IDS.map((animalId) => SEA_ANIMAL_NAMES[animalId][language]);
  if (set === 'forest') {
    return [LANGUAGES[language].spokenName, ...FOREST_ANIMAL_IDS.map((animalId) => FOREST_ANIMAL_NAMES[animalId][language])];
  }
  return [LANGUAGES[language].welcome, ...ANIMAL_IDS.map((animalId) => ANIMAL_NAMES[animalId][language])];
}

/** Name of the downloaded recording of a voice set in a language. */
export function recordingFileName(set: VoiceSet, language: LanguageCode): string {
  return set === 'animals' ? `voices-${language}.webm` : `voices-${set}-${language}.webm`;
}
