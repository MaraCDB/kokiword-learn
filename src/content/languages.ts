export const LANGUAGE_CODES = ['it', 'en', 'fr', 'es', 'de', 'ja'] as const;
export type LanguageCode = (typeof LANGUAGE_CODES)[number];

export interface Language {
  code: LanguageCode;
  speechLang: string;
  label: string;
  spokenName: string;
  welcome: string;
  color: string;
}

export const LANGUAGES: Record<LanguageCode, Language> = {
  it: { code: 'it', speechLang: 'it-IT', label: 'Italiano', spokenName: 'italiano', welcome: 'Benvenuti!', color: '#d0574a' },
  en: { code: 'en', speechLang: 'en-GB', label: 'English', spokenName: 'English', welcome: 'Welcome!', color: '#3a6ea5' },
  fr: { code: 'fr', speechLang: 'fr-FR', label: 'Français', spokenName: 'français', welcome: 'Bienvenue !', color: '#5b7fd1' },
  es: { code: 'es', speechLang: 'es-ES', label: 'Español', spokenName: 'español', welcome: '¡Bienvenidos!', color: '#d08a1f' },
  de: { code: 'de', speechLang: 'de-DE', label: 'Deutsch', spokenName: 'Deutsch', welcome: 'Willkommen!', color: '#4f8a5b' },
  ja: { code: 'ja', speechLang: 'ja-JP', label: '日本語', spokenName: 'にほんご', welcome: 'ようこそ!', color: '#c0466e' },
};

/** Whether the given code names one of the supported languages. */
export function isLanguageCode(value: string): value is LanguageCode {
  return LANGUAGE_CODES.some((code) => code === value);
}
