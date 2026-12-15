import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClipId } from '../audio/clips';
import type { AudioPlayer, PlayResult } from '../audio/player';
import type { LanguageCode } from '../content/languages';
import { SUITCASES } from '../suitcases';
import { PARCO } from '../suitcases/parco';
import { TEATRO } from '../suitcases/teatro';
import type { SuitcaseContent } from '../suitcases/types';
import { openQuiz } from './quiz-session';
import { quizDeck, startQuiz, type QuizLevel, type QuizQuestion } from './quiz-state';

const OPENING_MS = 1200;
const LEAP_MS = 800;
const FIXED_RANDOM = (): number => 0;

interface FakeAudio extends AudioPlayer {
  plays: ClipId[][];
  finishSound(): void;
}

function createFakeAudio(): FakeAudio {
  const plays: ClipId[][] = [];
  let pending: ((result: PlayResult) => void) | null = null;
  const interrupt = (): void => {
    pending?.('interrupted');
    pending = null;
  };
  return {
    plays,
    unlock: vi.fn(),
    preload: vi.fn(async () => {}),
    play: vi.fn((ids: readonly ClipId[]) => {
      interrupt();
      plays.push([...ids]);
      return new Promise<PlayResult>((resolve) => {
        pending = resolve;
      });
    }),
    stop: vi.fn(interrupt),
    finishSound() {
      pending?.('ended');
      pending = null;
    },
  };
}

let root: HTMLElement;
let session: ReturnType<typeof openQuiz> | null = null;

async function settle(): Promise<void> {
  await vi.advanceTimersByTimeAsync(0);
}

async function openOn(
  content: SuitcaseContent,
  level: QuizLevel,
  options: { language?: LanguageCode; onHome?: () => void } = {},
): Promise<{ audio: FakeAudio; questions: readonly QuizQuestion[] }> {
  const audio = createFakeAudio();
  const language = options.language ?? 'it';
  session = openQuiz(root, {
    audio,
    language,
    suitcases: SUITCASES,
    onHome: options.onHome ?? (() => {}),
    random: FIXED_RANDOM,
  });
  await vi.advanceTimersByTimeAsync(OPENING_MS);
  button(`[data-suitcase="${content.id}"]`).click();
  button(`[data-level="${level}"]`).click();
  const { questions } = startQuiz(quizDeck(content), level, language, FIXED_RANDOM).state;
  return { audio, questions };
}

function button(selector: string): HTMLButtonElement {
  const found = root.querySelector<HTMLButtonElement>(selector);
  if (!found) throw new Error(`No ${selector}`);
  return found;
}

function answers(): HTMLButtonElement[] {
  return [...root.querySelectorAll<HTMLButtonElement>('.kw-quiz-answer')];
}

function wrongIndex(question: QuizQuestion): number {
  return question.correctIndex === 0 ? 1 : 0;
}

function charactersOnStage(): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('.kw-quiz-character')];
}

function doneDots(): number {
  return root.querySelectorAll('.kw-quiz-dot.kw-done').length;
}

async function answerRight(audio: FakeAudio, question: QuizQuestion): Promise<void> {
  answers()[question.correctIndex].click();
  await vi.advanceTimersByTimeAsync(LEAP_MS);
  audio.finishSound();
  await settle();
}

async function playWholeGame(audio: FakeAudio, questions: readonly QuizQuestion[]): Promise<void> {
  for (const question of questions) {
    await answerRight(audio, question);
  }
}

describe('openQuiz', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    root = document.createElement('div');
    document.body.append(root);
  });

  afterEach(() => {
    session?.close();
    session = null;
    root.remove();
    vi.useRealTimers();
  });

  it('opens the mystery suitcase and then shows the suitcase choice', async () => {
    const audio = createFakeAudio();
    const settled = vi.fn();
    session = openQuiz(root, { audio, language: 'it', suitcases: SUITCASES, onHome: () => {} });
    void session.opened.then(settled);
    expect(root.querySelector('.kw-quiz-frame')).not.toBeNull();
    expect(root.querySelectorAll('[data-suitcase]')).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(OPENING_MS);

    expect(settled).toHaveBeenCalledOnce();
    expect(root.querySelectorAll('[data-suitcase]')).toHaveLength(SUITCASES.length);
  });

  it('asks the first question after the suitcase and the level', async () => {
    const { audio, questions } = await openOn(PARCO, 1);

    expect(answers()).toHaveLength(3);
    expect(audio.plays).toEqual([[`name/${questions[0].voiceLanguage}/${questions[0].character}`]]);
  });

  it('plays a whole game and ends with the final phrase', async () => {
    const { audio, questions } = await openOn(PARCO, 1);

    await playWholeGame(audio, questions);

    expect(audio.plays.at(-1)).toEqual(['quiz/it/all']);
    expect(charactersOnStage()).toHaveLength(5);
    expect(doneDots()).toBe(5);
    expect(root.querySelector('.kw-quiz-again')).toBeNull();

    audio.finishSound();
    await settle();

    expect(root.querySelector('.kw-quiz-again')).not.toBeNull();
    expect(root.querySelector('.kw-quiz-end .kw-home-button')).not.toBeNull();
  });

  it('speaks the final phrase in the home language', async () => {
    const { audio, questions } = await openOn(PARCO, 1, { language: 'de' });

    for (const [position, question] of questions.entries()) {
      if (position === 1 || position === 3) {
        answers()[wrongIndex(question)].click();
        await settle();
      }
      await answerRight(audio, question);
    }

    expect(audio.plays.at(-1)).toEqual(['quiz/de/most']);
  });

  it('enters once on a double tap', async () => {
    const { audio, questions } = await openOn(PARCO, 1);
    const right = answers()[questions[0].correctIndex];

    right.click();
    right.click();
    await vi.advanceTimersByTimeAsync(LEAP_MS);

    expect(charactersOnStage()).toHaveLength(1);
    expect(doneDots()).toBe(1);
    expect(audio.plays).toHaveLength(2);
  });

  it('repeat keeps the dimmed answers', async () => {
    const { audio, questions } = await openOn(PARCO, 1);
    const wrong = answers()[wrongIndex(questions[0])];
    wrong.click();
    await settle();

    button('.kw-quiz-repeat').click();
    await settle();

    expect(answers()[wrongIndex(questions[0])]).toBe(wrong);
    expect(wrong.classList.contains('kw-quiz-answer--dimmed')).toBe(true);
    expect(wrong.disabled).toBe(true);
    expect(audio.plays.at(-1)).toEqual([`name/${questions[0].voiceLanguage}/${questions[0].character}`]);
  });

  it('does not start the next question early when repeat is tapped during the leap', async () => {
    const { audio, questions } = await openOn(PARCO, 1);
    answers()[questions[0].correctIndex].click();
    await vi.advanceTimersByTimeAsync(300);

    button('.kw-quiz-repeat').click();
    await vi.advanceTimersByTimeAsync(LEAP_MS);

    expect(audio.plays).toHaveLength(2);
    expect(doneDots()).toBe(1);

    audio.finishSound();
    await settle();

    expect(audio.plays).toHaveLength(3);
    expect(audio.plays.at(-1)).toEqual([`name/${questions[1].voiceLanguage}/${questions[1].character}`]);
  });

  it('moves to the next question only when the clips of the guessed character end', async () => {
    const { audio, questions } = await openOn(PARCO, 1);
    answers()[questions[0].correctIndex].click();
    await vi.advanceTimersByTimeAsync(LEAP_MS);

    audio.stop();
    await settle();

    expect(audio.plays).toHaveLength(2);
    expect(charactersOnStage()[0].classList.contains('kw-singing')).toBe(false);
  });

  it('makes the guessed character sing during its clips and everyone during the final phrase', async () => {
    const { audio, questions } = await openOn(PARCO, 1);
    answers()[questions[0].correctIndex].click();
    await vi.advanceTimersByTimeAsync(LEAP_MS);

    expect(charactersOnStage()[0].classList.contains('kw-singing')).toBe(true);
    audio.finishSound();
    await settle();
    expect(charactersOnStage()[0].classList.contains('kw-singing')).toBe(false);

    await playWholeGame(audio, questions.slice(1));

    expect(charactersOnStage().every((character) => character.classList.contains('kw-singing'))).toBe(true);
    audio.finishSound();
    await settle();
    expect(charactersOnStage().some((character) => character.classList.contains('kw-singing'))).toBe(false);
  });

  it('pulses the digit instead of speaking at level 0 of the numbers', async () => {
    const { audio } = await openOn(TEATRO, 0);
    const digit = root.querySelector('.kw-quiz-digit');

    expect(digit?.classList.contains('kw-quiz-pulse')).toBe(true);
    digit?.classList.remove('kw-quiz-pulse');
    button('.kw-quiz-repeat').click();

    expect(digit?.classList.contains('kw-quiz-pulse')).toBe(true);
    expect(audio.plays).toHaveLength(0);
  });

  it('starts again with the same suitcase and level', async () => {
    const { audio, questions } = await openOn(PARCO, 1);
    await playWholeGame(audio, questions);
    audio.finishSound();
    await settle();

    button('.kw-quiz-again').click();

    expect(charactersOnStage()).toHaveLength(0);
    expect(doneDots()).toBe(0);
    expect(root.querySelectorAll('[data-suitcase], [data-level]')).toHaveLength(0);
    expect(answers()).toHaveLength(3);
    expect(audio.plays.at(-1)).toEqual([`name/${questions[0].voiceLanguage}/${questions[0].character}`]);
    expect(root.querySelector('.kw-quiz-figure, .kw-quiz-answer.kw-icon')).not.toBeNull();
  });

  it('closes in the middle of a leap without errors and stops the sound', async () => {
    const { audio, questions } = await openOn(PARCO, 1);
    answers()[questions[0].correctIndex].click();
    await vi.advanceTimersByTimeAsync(300);
    const playsBeforeClose = audio.plays.length;

    session?.close();
    session = null;
    await vi.advanceTimersByTimeAsync(5000);

    expect(audio.stop).toHaveBeenCalled();
    expect(root.querySelector('.kw-quiz-frame')).toBeNull();
    expect(audio.plays).toHaveLength(playsBeforeClose);
  });

  it('runs no effect after close while the clips of a guessed character play', async () => {
    const { audio, questions } = await openOn(PARCO, 1);
    answers()[questions[0].correctIndex].click();
    await vi.advanceTimersByTimeAsync(LEAP_MS);
    const playsBeforeClose = audio.plays.length;

    session?.close();
    session = null;
    audio.finishSound();
    await settle();

    expect(audio.plays).toHaveLength(playsBeforeClose);
  });

  it('goes back to the suitcase choice mid-game', async () => {
    const { audio, questions } = await openOn(PARCO, 1);
    await answerRight(audio, questions[0]);

    button('.kw-quiz-restart').click();

    expect(audio.stop).toHaveBeenCalled();
    expect(root.querySelectorAll('[data-suitcase]')).toHaveLength(SUITCASES.length);
    expect(charactersOnStage()).toHaveLength(0);
    expect(doneDots()).toBe(0);
    expect(button('.kw-quiz-restart').hidden).toBe(true);
  });

  it('ignores the leap that was running when restart was tapped', async () => {
    const { questions } = await openOn(PARCO, 1);
    answers()[questions[0].correctIndex].click();

    button('.kw-quiz-restart').click();
    await vi.advanceTimersByTimeAsync(LEAP_MS);
    await settle();

    expect(answers()).toHaveLength(0);
    expect(doneDots()).toBe(0);
    expect(root.querySelectorAll('[data-suitcase]')).toHaveLength(SUITCASES.length);
  });

  it('ignores the final phrase that was playing when restart was tapped', async () => {
    const { audio, questions } = await openOn(PARCO, 1);
    await playWholeGame(audio, questions);
    expect(audio.plays.at(-1)).toEqual(['quiz/it/all']);

    button('.kw-quiz-restart').click();
    audio.finishSound();
    await settle();

    expect(root.querySelector('.kw-quiz-again')).toBeNull();
    expect(root.querySelectorAll('[data-suitcase]')).toHaveLength(SUITCASES.length);
    expect(charactersOnStage()).toHaveLength(0);
  });

  it('starts a clean new game after a restart from the end', async () => {
    const { audio, questions } = await openOn(PARCO, 1);
    await playWholeGame(audio, questions);
    audio.finishSound();
    await settle();

    button('.kw-quiz-restart').click();
    button(`[data-suitcase="${SUITCASES[1].id}"]`).click();
    button('[data-level="0"]').click();

    expect(answers().length).toBeGreaterThan(0);
    expect(charactersOnStage()).toHaveLength(0);
    expect(doneDots()).toBe(0);
  });

  it('goes home from the home button', async () => {
    const onHome = vi.fn();
    await openOn(PARCO, 1, { onHome });

    button('.kw-quiz-side-home').click();

    expect(onHome).toHaveBeenCalledOnce();
  });
});
