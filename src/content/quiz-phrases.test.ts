import { describe, expect, it } from 'vitest';
import { LANGUAGE_CODES } from './languages';
import { QUIZ_PHRASES, QUIZ_PHRASE_IDS } from './quiz-phrases';

describe('quiz phrases', () => {
  it('keeps the approved Italian phrases', () => {
    expect(QUIZ_PHRASES.all.it).toBe('Evviva! Le hai indovinate tutte! Gioca ancora nelle valigie per imparare di più!');
    expect(QUIZ_PHRASES.most.it).toBe('Le hai indovinate quasi tutte! Gioca ancora nelle valigie per imparare di più!');
    expect(QUIZ_PHRASES.well.it).toBe('Che bella partita! Gioca ancora nelle valigie per imparare di più!');
  });

  it('has a phrase for every language', () => {
    for (const phraseId of QUIZ_PHRASE_IDS) {
      for (const language of LANGUAGE_CODES) {
        expect(QUIZ_PHRASES[phraseId][language].trim().length).toBeGreaterThan(0);
      }
    }
  });
});
