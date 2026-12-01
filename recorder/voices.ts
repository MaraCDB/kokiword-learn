import { ANIMAL_IDS, ANIMAL_NAMES } from '../src/content/animals';
import { LANGUAGES, type LanguageCode } from '../src/content/languages';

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
 * Returns the phrases to record for a language: the welcome, then the animal names in ANIMAL_IDS order.
 */
export function buildScript(language: LanguageCode): string[] {
  return [LANGUAGES[language].welcome, ...ANIMAL_IDS.map((animalId) => ANIMAL_NAMES[animalId][language])];
}
