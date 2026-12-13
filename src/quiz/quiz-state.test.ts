import { describe, expect, it } from 'vitest';
import type { CharacterId } from '../content/characters';
import { LANGUAGE_CODES, type LanguageCode } from '../content/languages';
import { NUMBER_IDS } from '../content/numbers';
import { BOSCO } from '../suitcases/bosco';
import { MARE } from '../suitcases/mare';
import { PARCO } from '../suitcases/parco';
import { TEATRO } from '../suitcases/teatro';
import {
  finalPhrase,
  quizDeck,
  reduceQuiz,
  startQuiz,
  type QuizAnswer,
  type QuizLevel,
  type QuizQuestion,
  type QuizState,
} from './quiz-state';

function seededRandom(seed: number): () => number {
  let current = seed;
  return () => {
    current = (current * 1664525 + 1013904223) % 4294967296;
    return current / 4294967296;
  };
}

function start(deck = quizDeck(PARCO), level: QuizLevel = 1, homeLanguage: LanguageCode = 'it', seed = 7) {
  return startQuiz(deck, level, homeLanguage, seededRandom(seed));
}

function currentQuestion(state: QuizState): QuizQuestion {
  return state.questions[state.index];
}

function wrongIndex(question: QuizQuestion): number {
  return (question.correctIndex + 1) % question.answers.length;
}

function withQuestion(state: QuizState, changes: Partial<QuizQuestion>): QuizState {
  const questions = state.questions.map((question, index) =>
    index === state.index ? { ...question, ...changes } : question,
  );
  return { ...state, questions };
}

function answerCharacter(answer: QuizAnswer): CharacterId {
  if (answer.kind !== 'character') {
    throw new Error('Expected a character answer');
  }
  return answer.character;
}

function answerLanguage(answer: QuizAnswer): LanguageCode {
  if (answer.kind !== 'language') {
    throw new Error('Expected a language answer');
  }
  return answer.language;
}

function rightCharacters(state: QuizState): CharacterId[] {
  return state.questions.map((question) => question.character);
}

describe('startQuiz', () => {
  it('draws 5 questions with 5 different right words from the suitcase', () => {
    for (const content of [PARCO, TEATRO, BOSCO, MARE]) {
      const { state } = start(quizDeck(content), 1, 'it', 3);
      const characters = rightCharacters(state);
      expect(characters).toHaveLength(5);
      expect(new Set(characters).size).toBe(5);
      characters.forEach((character) => expect(content.cast.characters).toContain(character));
    }
    const teatroCharacters = rightCharacters(start(quizDeck(TEATRO), 1, 'it', 11).state);
    expect(new Set(teatroCharacters).size).toBe(5);
    teatroCharacters.forEach((character) => expect(NUMBER_IDS).toContain(character));
  });

  it('uses all 5 words of a 5-word suitcase', () => {
    for (const content of [PARCO, BOSCO, MARE]) {
      const { state } = start(quizDeck(content), 1, 'it', 5);
      expect(new Set(rightCharacters(state))).toEqual(new Set(content.cast.characters));
    }
  });

  it('offers the right word and 2 other words of the same suitcase', () => {
    for (const content of [PARCO, TEATRO, BOSCO, MARE]) {
      for (const level of [0, 1, 2] as const) {
        const { state } = start(quizDeck(content), level, 'it', 13);
        for (const question of state.questions) {
          const characters = question.answers.map(answerCharacter);
          expect(characters).toHaveLength(3);
          expect(new Set(characters).size).toBe(3);
          characters.forEach((character) => expect(content.cast.characters).toContain(character));
          expect(characters[question.correctIndex]).toBe(question.character);
        }
      }
    }
  });

  it('picks the voice language at random for each question at levels 1 to 3', () => {
    for (const level of [1, 2, 3] as const) {
      const { state } = start(quizDeck(PARCO), level, 'it', 21);
      const voiceLanguages = state.questions.map((question) => question.voiceLanguage);
      expect(new Set(voiceLanguages).size).toBeGreaterThanOrEqual(2);
      voiceLanguages.forEach((language) => expect(LANGUAGE_CODES).toContain(language));
    }
  });

  it('keeps the home language at level 0', () => {
    for (const content of [PARCO, TEATRO]) {
      const { state } = start(quizDeck(content), 0, 'fr', 17);
      state.questions.forEach((question) => expect(question.voiceLanguage).toBe('fr'));
    }
  });

  it('offers the voice language and 2 other languages at level 3', () => {
    for (const content of [PARCO, TEATRO]) {
      const { state } = start(quizDeck(content), 3, 'it', 9);
      for (const question of state.questions) {
        const languages = question.answers.map(answerLanguage);
        expect(languages).toHaveLength(3);
        expect(new Set(languages).size).toBe(3);
        languages.forEach((language) => expect(LANGUAGE_CODES).toContain(language));
        expect(languages[question.correctIndex]).toBe(question.voiceLanguage);
      }
    }
  });

  it('asks with the animal sound, the digit or the spoken word', () => {
    const parcoListening = start(quizDeck(PARCO), 0, 'it');
    expect(parcoListening.effects).toEqual([
      { type: 'ask', clips: [`sound/${currentQuestion(parcoListening.state).character}`], pulseDigit: false },
    ]);

    const teatroListening = start(quizDeck(TEATRO), 0, 'it');
    expect(teatroListening.effects).toEqual([{ type: 'ask', clips: [], pulseDigit: true }]);

    const parcoDrawing = start(quizDeck(PARCO), 1, 'it');
    const question = currentQuestion(parcoDrawing.state);
    expect(parcoDrawing.effects).toEqual([
      { type: 'ask', clips: [`name/${question.voiceLanguage}/${question.character}`], pulseDigit: false },
    ]);
  });

  it('starts at the first question with nothing dimmed', () => {
    const { state } = start();
    expect(state.index).toBe(0);
    expect(state.phase).toBe('asking');
    expect(state.dimmed).toEqual([]);
    expect(state.missed).toBe(false);
    expect(state.firstTryHits).toBe(0);
  });
});

describe('reduceQuiz', () => {
  it('lets a wrong answer present itself and dims it', () => {
    const parcoListening = start(quizDeck(PARCO), 0, 'it').state;
    const parcoWrong = wrongIndex(currentQuestion(parcoListening));
    const parcoResult = reduceQuiz(parcoListening, { type: 'answer', index: parcoWrong });
    const parcoWrongCharacter = answerCharacter(currentQuestion(parcoListening).answers[parcoWrong]);
    expect(parcoResult.effects).toEqual([
      { type: 'present', index: parcoWrong, clips: [`sound/${parcoWrongCharacter}`] },
    ]);
    expect(parcoResult.state.dimmed).toEqual([parcoWrong]);
    expect(parcoResult.state.index).toBe(0);
    expect(parcoResult.state.phase).toBe('asking');

    const teatroListening = start(quizDeck(TEATRO), 0, 'fr').state;
    const teatroWrong = wrongIndex(currentQuestion(teatroListening));
    const teatroWrongCharacter = answerCharacter(currentQuestion(teatroListening).answers[teatroWrong]);
    expect(reduceQuiz(teatroListening, { type: 'answer', index: teatroWrong }).effects).toEqual([
      { type: 'present', index: teatroWrong, clips: [`name/fr/${teatroWrongCharacter}`] },
    ]);

    for (const level of [1, 2] as const) {
      const words = withQuestion(start(quizDeck(PARCO), level, 'it').state, { voiceLanguage: 'es' });
      const wordsWrong = wrongIndex(currentQuestion(words));
      const wordsWrongCharacter = answerCharacter(currentQuestion(words).answers[wordsWrong]);
      expect(reduceQuiz(words, { type: 'answer', index: wordsWrong }).effects).toEqual([
        { type: 'present', index: wordsWrong, clips: [`name/es/${wordsWrongCharacter}`] },
      ]);
    }

    const flags = start(quizDeck(PARCO), 3, 'it').state;
    const flagsWrong = wrongIndex(currentQuestion(flags));
    const flagsWrongLanguage = answerLanguage(currentQuestion(flags).answers[flagsWrong]);
    const flagsResult = reduceQuiz(flags, { type: 'answer', index: flagsWrong });
    expect(flagsResult.effects).toEqual([
      { type: 'present', index: flagsWrong, clips: [`language/${flagsWrongLanguage}`] },
    ]);
    expect(flagsResult.state.dimmed).toEqual([flagsWrong]);
    expect(flagsResult.state.phase).toBe('asking');
  });

  it('ignores a second tap on a dimmed answer', () => {
    const initial = start().state;
    const wrong = wrongIndex(currentQuestion(initial));
    const dimmedState = reduceQuiz(initial, { type: 'answer', index: wrong }).state;
    const second = reduceQuiz(dimmedState, { type: 'answer', index: wrong });
    expect(second.effects).toEqual([]);
    expect(second.state).toEqual(dimmedState);
  });

  it('lets the right answer enter with its name and sound', () => {
    const parco = withQuestion(start(quizDeck(PARCO), 1, 'it').state, { voiceLanguage: 'de' });
    const parcoQuestion = currentQuestion(parco);
    const parcoResult = reduceQuiz(parco, { type: 'answer', index: parcoQuestion.correctIndex });
    expect(parcoResult.effects).toEqual([
      {
        type: 'enter',
        index: parcoQuestion.correctIndex,
        character: parcoQuestion.character,
        clips: [`name/de/${parcoQuestion.character}`, `sound/${parcoQuestion.character}`],
      },
    ]);
    expect(parcoResult.state.phase).toBe('entering');

    const teatro = start(quizDeck(TEATRO), 1, 'it').state;
    const teatroQuestion = currentQuestion(teatro);
    const teatroResult = reduceQuiz(teatro, { type: 'answer', index: teatroQuestion.correctIndex });
    expect(teatroResult.effects).toEqual([
      {
        type: 'enter',
        index: teatroQuestion.correctIndex,
        character: teatroQuestion.character,
        clips: [`name/${teatroQuestion.voiceLanguage}/${teatroQuestion.character}`],
      },
    ]);
    expect(teatroResult.state.phase).toBe('entering');

    const flags = start(quizDeck(PARCO), 3, 'it').state;
    const flagsQuestion = currentQuestion(flags);
    expect(reduceQuiz(flags, { type: 'answer', index: flagsQuestion.correctIndex }).effects).toEqual([
      {
        type: 'enter',
        index: flagsQuestion.correctIndex,
        character: flagsQuestion.character,
        clips: [`name/${flagsQuestion.voiceLanguage}/${flagsQuestion.character}`, `sound/${flagsQuestion.character}`],
      },
    ]);
  });

  it('ignores answers while the character enters', () => {
    const initial = start().state;
    const entering = reduceQuiz(initial, { type: 'answer', index: currentQuestion(initial).correctIndex }).state;
    const second = reduceQuiz(entering, { type: 'answer', index: wrongIndex(currentQuestion(entering)) });
    expect(second.effects).toEqual([]);
    expect(second.state).toEqual(entering);
  });

  it('repeats the question sound', () => {
    const started = start(quizDeck(PARCO), 1, 'it');
    expect(reduceQuiz(started.state, { type: 'repeat' }).effects).toEqual(started.effects);

    const teatro = start(quizDeck(TEATRO), 0, 'it');
    expect(reduceQuiz(teatro.state, { type: 'repeat' }).effects).toEqual([
      { type: 'ask', clips: [], pulseDigit: true },
    ]);
  });

  it('ignores repeat while the character enters', () => {
    const initial = start().state;
    const entering = reduceQuiz(initial, { type: 'answer', index: currentQuestion(initial).correctIndex }).state;
    const repeated = reduceQuiz(entering, { type: 'repeat' });
    expect(repeated.effects).toEqual([]);
    expect(repeated.state).toEqual(entering);
  });

  it('ignores repeat once the quiz is finished', () => {
    let state = start().state;
    for (let question = 0; question < 5; question += 1) {
      state = reduceQuiz(state, { type: 'answer', index: currentQuestion(state).correctIndex }).state;
      state = reduceQuiz(state, { type: 'next' }).state;
    }
    expect(state.phase).toBe('finished');
    const repeated = reduceQuiz(state, { type: 'repeat' });
    expect(repeated.effects).toEqual([]);
    expect(repeated.state).toEqual(state);
  });

  it('ignores next while a question is being asked', () => {
    const initial = start().state;
    const result = reduceQuiz(initial, { type: 'next' });
    expect(result.effects).toEqual([]);
    expect(result.state).toEqual(initial);
  });

  it('moves to the next question, then finishes after the fifth', () => {
    let state = start(quizDeck(PARCO), 1, 'en').state;
    for (let question = 0; question < 4; question += 1) {
      const wrong = wrongIndex(currentQuestion(state));
      state = reduceQuiz(state, { type: 'answer', index: wrong }).state;
      state = reduceQuiz(state, { type: 'answer', index: currentQuestion(state).correctIndex }).state;
      const moved = reduceQuiz(state, { type: 'next' });
      state = moved.state;
      const nextQuestion = currentQuestion(state);
      expect(state.index).toBe(question + 1);
      expect(state.phase).toBe('asking');
      expect(state.dimmed).toEqual([]);
      expect(state.missed).toBe(false);
      expect(moved.effects).toEqual([
        { type: 'ask', clips: [`name/${nextQuestion.voiceLanguage}/${nextQuestion.character}`], pulseDigit: false },
      ]);
    }
    state = reduceQuiz(state, { type: 'answer', index: currentQuestion(state).correctIndex }).state;
    const finished = reduceQuiz(state, { type: 'next' });
    expect(finished.state.phase).toBe('finished');
    expect(finished.effects).toEqual([{ type: 'finish', clips: ['quiz/en/well'] }]);
    expect(reduceQuiz(finished.state, { type: 'next' }).effects).toEqual([]);
    expect(reduceQuiz(finished.state, { type: 'answer', index: 0 }).effects).toEqual([]);
  });

  it('counts only answers right at the first tap', () => {
    let state = start(quizDeck(MARE), 2, 'de').state;
    const missedQuestions = new Set([1, 3]);
    for (let question = 0; question < 5; question += 1) {
      if (missedQuestions.has(question)) {
        state = reduceQuiz(state, { type: 'answer', index: wrongIndex(currentQuestion(state)) }).state;
      }
      state = reduceQuiz(state, { type: 'answer', index: currentQuestion(state).correctIndex }).state;
      if (question < 4) {
        state = reduceQuiz(state, { type: 'next' }).state;
      }
    }
    expect(state.firstTryHits).toBe(3);
    expect(reduceQuiz(state, { type: 'next' }).effects).toEqual([{ type: 'finish', clips: ['quiz/de/most'] }]);
  });
});

describe('finalPhrase', () => {
  it('chooses the final phrase from the first-tap hits', () => {
    expect(finalPhrase(5)).toBe('all');
    expect(finalPhrase(4)).toBe('most');
    expect(finalPhrase(3)).toBe('most');
    expect(finalPhrase(2)).toBe('well');
    expect(finalPhrase(1)).toBe('well');
    expect(finalPhrase(0)).toBe('well');
  });
});

describe('quizDeck', () => {
  it('takes the characters, the numbers flag and the tap clips from the suitcase', () => {
    const teatro = quizDeck(TEATRO);
    expect(teatro.characters).toEqual(TEATRO.cast.characters);
    expect(teatro.numbers).toBe(true);
    expect(teatro.tapClips('n3', 'ja')).toEqual(['name/ja/n3']);

    const parco = quizDeck(PARCO);
    expect(parco.characters).toEqual(PARCO.cast.characters);
    expect(parco.numbers).toBe(false);
    expect(parco.tapClips('cat', 'en')).toEqual(['name/en/cat', 'sound/cat']);
  });
});
