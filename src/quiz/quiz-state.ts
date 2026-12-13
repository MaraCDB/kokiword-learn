import type { ClipId } from '../audio/clips';
import { isSceneAnimalId, type CharacterId } from '../content/characters';
import { LANGUAGE_CODES, type LanguageCode } from '../content/languages';
import type { QuizPhraseId } from '../content/quiz-phrases';
import type { SuitcaseContent } from '../suitcases/types';

export type QuizLevel = 0 | 1 | 2 | 3;

export interface QuizDeck {
  characters: readonly CharacterId[];
  numbers: boolean;
  tapClips(character: CharacterId, language: LanguageCode): ClipId[];
}

export type QuizAnswer = { kind: 'character'; character: CharacterId } | { kind: 'language'; language: LanguageCode };

export interface QuizQuestion {
  character: CharacterId;
  voiceLanguage: LanguageCode;
  answers: readonly QuizAnswer[];
  correctIndex: number;
}

export interface QuizState {
  deck: QuizDeck;
  level: QuizLevel;
  homeLanguage: LanguageCode;
  questions: readonly QuizQuestion[];
  index: number;
  phase: 'asking' | 'entering' | 'finished';
  dimmed: readonly number[];
  missed: boolean;
  firstTryHits: number;
}

export type QuizEvent = { type: 'answer'; index: number } | { type: 'repeat' } | { type: 'next' };

export type QuizEffect =
  | { type: 'ask'; clips: ClipId[]; pulseDigit: boolean }
  | { type: 'present'; index: number; clips: ClipId[] }
  | { type: 'enter'; index: number; character: CharacterId; clips: ClipId[] }
  | { type: 'finish'; clips: ClipId[] };

interface QuizStep {
  state: QuizState;
  effects: QuizEffect[];
}

const QUESTION_COUNT = 5;
const OTHER_ANSWER_COUNT = 2;

function shuffled<Item>(items: readonly Item[], random: () => number): Item[] {
  const result = [...items];
  for (let position = result.length - 1; position > 0; position -= 1) {
    const swapPosition = Math.floor(random() * (position + 1));
    [result[position], result[swapPosition]] = [result[swapPosition], result[position]];
  }
  return result;
}

function soundClip(character: CharacterId): ClipId {
  if (!isSceneAnimalId(character)) {
    throw new Error(`No sound for a non-animal character: ${character}`);
  }
  return `sound/${character}`;
}

function buildQuestion(
  deck: QuizDeck,
  level: QuizLevel,
  homeLanguage: LanguageCode,
  character: CharacterId,
  random: () => number,
): QuizQuestion {
  const voiceLanguage = level === 0 ? homeLanguage : LANGUAGE_CODES[Math.floor(random() * LANGUAGE_CODES.length)];
  const answers: QuizAnswer[] =
    level === 3
      ? shuffled(
          [voiceLanguage, ...shuffled(LANGUAGE_CODES.filter((language) => language !== voiceLanguage), random).slice(0, OTHER_ANSWER_COUNT)],
          random,
        ).map((language) => ({ kind: 'language', language }))
      : shuffled(
          [character, ...shuffled(deck.characters.filter((other) => other !== character), random).slice(0, OTHER_ANSWER_COUNT)],
          random,
        ).map((option) => ({ kind: 'character', character: option }));
  const correctIndex = answers.findIndex((answer) =>
    answer.kind === 'language' ? answer.language === voiceLanguage : answer.character === character,
  );
  return { character, voiceLanguage, answers, correctIndex };
}

function askEffect(state: QuizState): QuizEffect {
  const question = state.questions[state.index];
  if (state.level !== 0) {
    return { type: 'ask', clips: [`name/${question.voiceLanguage}/${question.character}`], pulseDigit: false };
  }
  if (state.deck.numbers) {
    return { type: 'ask', clips: [], pulseDigit: true };
  }
  return { type: 'ask', clips: [soundClip(question.character)], pulseDigit: false };
}

function presentClips(state: QuizState, answer: QuizAnswer): ClipId[] {
  if (answer.kind === 'language') {
    return [`language/${answer.language}`];
  }
  if (state.level === 0 && !state.deck.numbers) {
    return [soundClip(answer.character)];
  }
  return [`name/${state.questions[state.index].voiceLanguage}/${answer.character}`];
}

function answerQuestion(state: QuizState, answerIndex: number): QuizStep {
  const question = state.questions[state.index];
  const answer = question.answers[answerIndex];
  if (state.phase !== 'asking' || answer === undefined || state.dimmed.includes(answerIndex)) {
    return { state, effects: [] };
  }
  if (answerIndex === question.correctIndex) {
    return {
      state: { ...state, phase: 'entering', firstTryHits: state.firstTryHits + (state.missed ? 0 : 1) },
      effects: [
        {
          type: 'enter',
          index: answerIndex,
          character: question.character,
          clips: state.deck.tapClips(question.character, question.voiceLanguage),
        },
      ],
    };
  }
  return {
    state: { ...state, dimmed: [...state.dimmed, answerIndex], missed: true },
    effects: [{ type: 'present', index: answerIndex, clips: presentClips(state, answer) }],
  };
}

function moveToNextQuestion(state: QuizState): QuizStep {
  if (state.phase !== 'entering') {
    return { state, effects: [] };
  }
  if (state.index + 1 >= state.questions.length) {
    const finished: QuizState = { ...state, phase: 'finished' };
    return {
      state: finished,
      effects: [{ type: 'finish', clips: [`quiz/${state.homeLanguage}/${finalPhrase(state.firstTryHits)}`] }],
    };
  }
  const nextState: QuizState = { ...state, index: state.index + 1, phase: 'asking', dimmed: [], missed: false };
  return { state: nextState, effects: [askEffect(nextState)] };
}

/** Builds the quiz deck of a suitcase: its characters, whether they are numbers, and the clips of a tap. */
export function quizDeck(content: SuitcaseContent): QuizDeck {
  return {
    characters: content.cast.characters,
    numbers: content.id === 'teatro',
    tapClips: content.rules.tapClips,
  };
}

/** Starts a quiz of 5 questions drawn with the given random source, and asks the first one. */
export function startQuiz(
  deck: QuizDeck,
  level: QuizLevel,
  homeLanguage: LanguageCode,
  random: () => number,
): { state: QuizState; effects: QuizEffect[] } {
  const questions = shuffled(deck.characters, random)
    .slice(0, QUESTION_COUNT)
    .map((character) => buildQuestion(deck, level, homeLanguage, character, random));
  const state: QuizState = {
    deck,
    level,
    homeLanguage,
    questions,
    index: 0,
    phase: 'asking',
    dimmed: [],
    missed: false,
    firstTryHits: 0,
  };
  return { state, effects: [askEffect(state)] };
}

/** Applies a quiz event and returns the new state with the effects to play. */
export function reduceQuiz(state: QuizState, event: QuizEvent): { state: QuizState; effects: QuizEffect[] } {
  switch (event.type) {
    case 'answer':
      return answerQuestion(state, event.index);
    case 'repeat':
      return state.phase === 'asking' ? { state, effects: [askEffect(state)] } : { state, effects: [] };
    case 'next':
      return moveToNextQuestion(state);
  }
}

/** Chooses the final phrase from the number of answers right at the first tap. */
export function finalPhrase(firstTryHits: number): QuizPhraseId {
  if (firstTryHits >= QUESTION_COUNT) {
    return 'all';
  }
  return firstTryHits >= 3 ? 'most' : 'well';
}
