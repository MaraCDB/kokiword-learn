export const LANGUAGE_CODES = ['it', 'en', 'fr', 'es', 'de', 'ja'] as const;
export type LanguageCode = (typeof LANGUAGE_CODES)[number];

export interface Language {
  code: LanguageCode;
  speechLang: string;
  label: string;
  welcome: string;
  color: string;
}

export const LANGUAGES: Record<LanguageCode, Language> = {
  it: { code: 'it', speechLang: 'it-IT', label: 'Italiano', welcome: 'Benvenuti!', color: '#d0574a' },
  en: { code: 'en', speechLang: 'en-GB', label: 'English', welcome: 'Welcome!', color: '#3a6ea5' },
  fr: { code: 'fr', speechLang: 'fr-FR', label: 'Français', welcome: 'Bienvenue !', color: '#5b7fd1' },
  es: { code: 'es', speechLang: 'es-ES', label: 'Español', welcome: '¡Bienvenidos!', color: '#d08a1f' },
  de: { code: 'de', speechLang: 'de-DE', label: 'Deutsch', welcome: 'Willkommen!', color: '#4f8a5b' },
  ja: { code: 'ja', speechLang: 'ja-JP', label: '日本語', welcome: 'ようこそ!', color: '#c0466e' },
};
