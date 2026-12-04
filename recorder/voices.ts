import { ANIMAL_IDS, ANIMAL_NAMES } from '../src/content/animals';
import { LANGUAGES, type LanguageCode } from '../src/content/languages';
import { NUMBER_IDS, NUMBER_NAMES } from '../src/content/numbers';

export type VoiceSet = 'animals' | 'numbers';

/**
 * Returns the Google voice whose language matches `speechLang` exactly, or null when none exists.
 */
export function pickGoogleVoice(
  voices: readonly SpeechSynthesisVoice[],
  speechLang: string,
): SpeechSynthesisVoice | null {
  return voices.find((voice) => voice.name.includes('Google') && voice.lang === speechLang) ?? null;
}

/**
 * Returns the phrases to record for a language. The animals set is the welcome, then the animal names in ANIMAL_IDS order;
 * the numbers set is the number names from one to ten.
 */
export function buildScript(language: LanguageCode, set: VoiceSet = 'animals'): string[] {
  if (set === 'numbers') return NUMBER_IDS.map((numberId) => NUMBER_NAMES[numberId][language]);
  return [LANGUAGES[language].welcome, ...ANIMAL_IDS.map((animalId) => ANIMAL_NAMES[animalId][language])];
}
