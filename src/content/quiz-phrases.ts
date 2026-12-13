import type { LanguageCode } from './languages';

export const QUIZ_PHRASE_IDS = ['all', 'most', 'well'] as const;
export type QuizPhraseId = (typeof QUIZ_PHRASE_IDS)[number];

export const QUIZ_PHRASES: Record<QuizPhraseId, Record<LanguageCode, string>> = {
  all: {
    it: 'Evviva! Le hai indovinate tutte! Gioca ancora nelle valigie per imparare di più!',
    en: 'Hooray! You got them all right! Play again in the suitcases to learn more!',
    fr: 'Bravo ! Tu les as toutes trouvées ! Joue encore dans les valises pour apprendre plus !',
    es: '¡Hurra! ¡Las has acertado todas! ¡Juega otra vez en las maletas para aprender más!',
    de: 'Hurra! Du hast alle erraten! Spiel weiter in den Koffern, um mehr zu lernen!',
    ja: 'やったね！ぜんぶ あたったよ！また かばんで あそんで、もっと おぼえよう！',
  },
  most: {
    it: 'Le hai indovinate quasi tutte! Gioca ancora nelle valigie per imparare di più!',
    en: 'You got almost all of them right! Play again in the suitcases to learn more!',
    fr: 'Tu les as presque toutes trouvées ! Joue encore dans les valises pour apprendre plus !',
    es: '¡Las has acertado casi todas! ¡Juega otra vez en las maletas para aprender más!',
    de: 'Du hast fast alle erraten! Spiel weiter in den Koffern, um mehr zu lernen!',
    ja: 'ほとんど あたったよ！また かばんで あそんで、もっと おぼえよう！',
  },
  well: {
    it: 'Che bella partita! Gioca ancora nelle valigie per imparare di più!',
    en: 'What a lovely game! Play again in the suitcases to learn more!',
    fr: 'Quelle belle partie ! Joue encore dans les valises pour apprendre plus !',
    es: '¡Qué partida tan bonita! ¡Juega otra vez en las maletas para aprender más!',
    de: 'Was für ein schönes Spiel! Spiel weiter in den Koffern, um mehr zu lernen!',
    ja: 'たのしかったね！また かばんで あそんで、もっと おぼえよう！',
  },
};
