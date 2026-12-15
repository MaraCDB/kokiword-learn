import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CharacterId } from '../content/characters';
import type { LanguageCode } from '../content/languages';
import { SUITCASES } from '../suitcases';
import { BOSCO } from '../suitcases/bosco';
import { MARE } from '../suitcases/mare';
import { PARCO } from '../suitcases/parco';
import { TEATRO } from '../suitcases/teatro';
import type { QuizQuestion } from './quiz-state';
import { createQuizView, type QuizView } from './quiz-view';

const QUIZ_CSS = readFileSync(join(import.meta.dirname, 'quiz.css'), 'utf8');

function cssRule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return QUIZ_CSS.match(new RegExp(`${escaped}\\s*\\{[^}]*\\}`))?.[0] ?? '';
}

function characterQuestion(characters: readonly CharacterId[], voiceLanguage: LanguageCode = 'it'): QuizQuestion {
  return {
    character: characters[0],
    voiceLanguage,
    answers: characters.map((character) => ({ kind: 'character', character })),
    correctIndex: 0,
  };
}

function languageQuestion(character: CharacterId, languages: readonly LanguageCode[]): QuizQuestion {
  return {
    character,
    voiceLanguage: languages[0],
    answers: languages.map((language) => ({ kind: 'language', language })),
    correctIndex: 0,
  };
}

const NO_HANDLERS = { onAnswer: () => {}, onRepeat: () => {} };

let view: QuizView | null = null;

function mountView(onHome = () => {}, onRestart = () => {}): QuizView {
  const root = document.createElement('div');
  document.body.append(root);
  view = createQuizView(root, { assetBase: '/', onHome, onRestart });
  return view;
}

function answersOf(quizView: QuizView): HTMLButtonElement[] {
  return [...quizView.frame.querySelectorAll<HTMLButtonElement>('.kw-quiz-answer')];
}

function sourceOf(image: Element | null | undefined): string | null {
  return image?.getAttribute('src') ?? null;
}

describe('createQuizView', () => {
  afterEach(() => {
    view?.dispose();
    view = null;
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('shows the 4 closed suitcases on the board in carousel order', () => {
    const quizView = mountView();
    const onPick = vi.fn();
    quizView.showSuitcasePicker(SUITCASES, onPick);

    const choices = [...quizView.frame.querySelectorAll<HTMLButtonElement>('[data-suitcase]')];
    expect(choices.map((choice) => choice.dataset.suitcase)).toEqual(['parco', 'teatro', 'bosco', 'mare']);
    expect(sourceOf(choices[1].querySelector('img'))).toBe(`/assets/${TEATRO.closedImage}`);
    choices[1].click();
    expect(onPick).toHaveBeenCalledWith(TEATRO);
  });

  it('puts the restart button under the progress dots', () => {
    const quizView = mountView();
    const restart = quizView.frame.querySelector('.kw-quiz-progress')?.lastElementChild;
    expect(restart?.classList.contains('kw-quiz-restart')).toBe(true);
    expect(restart?.getAttribute('aria-label')).toBe("Torna all'inizio del quiz");
    expect(restart?.querySelector('text')?.getAttribute('font-size')).toBe('20');
  });

  it('hides the restart button on the suitcase choice and shows it on level, question and end', () => {
    const quizView = mountView();
    const restart = () => quizView.frame.querySelector<HTMLButtonElement>('.kw-quiz-restart')!;
    quizView.showSuitcasePicker(SUITCASES, () => {});
    expect(restart().hidden).toBe(true);
    quizView.showLevelPicker(() => {});
    expect(restart().hidden).toBe(false);
    quizView.showSuitcasePicker(SUITCASES, () => {});
    quizView.showQuestion(PARCO, 1, characterQuestion(['cat', 'dog', 'cow']), NO_HANDLERS);
    expect(restart().hidden).toBe(false);
    quizView.showSuitcasePicker(SUITCASES, () => {});
    quizView.showEnd({ onAgain: () => {}, onHome: () => {} });
    expect(restart().hidden).toBe(false);
  });

  it('calls onRestart on a tap of the restart button', () => {
    const onRestart = vi.fn();
    const quizView = mountView(undefined, onRestart);
    quizView.frame.querySelector<HTMLButtonElement>('.kw-quiz-restart')?.click();
    expect(onRestart).toHaveBeenCalledOnce();
  });

  it('shows the 4 levels from the easiest', () => {
    const quizView = mountView();
    const onPick = vi.fn();
    quizView.showLevelPicker(onPick);

    const choices = [...quizView.frame.querySelectorAll<HTMLButtonElement>('[data-level]')];
    expect(choices.map((choice) => choice.dataset.level)).toEqual(['0', '1', '2', '3']);
    expect(choices.every((choice) => choice.querySelector('svg') !== null)).toBe(true);
    choices[2].click();
    expect(onPick).toHaveBeenCalledWith(2);
  });

  it('shows 3 answers and the repeat button', () => {
    const quizView = mountView();
    const onAnswer = vi.fn();
    const onRepeat = vi.fn();
    quizView.showQuestion(PARCO, 1, characterQuestion(['cat', 'dog', 'cow']), { onAnswer, onRepeat });

    const answers = answersOf(quizView);
    expect(answers).toHaveLength(3);
    expect(quizView.frame.querySelectorAll('.kw-quiz-repeat')).toHaveLength(1);
    answers[1].click();
    expect(onAnswer).toHaveBeenCalledWith(1);
    quizView.frame.querySelector<HTMLButtonElement>('.kw-quiz-repeat')?.click();
    expect(onRepeat).toHaveBeenCalledOnce();
  });

  it('shows figures at levels 0 and 1', () => {
    const quizView = mountView();
    quizView.showQuestion(PARCO, 0, characterQuestion(['cat', 'dog', 'cow']), NO_HANDLERS);
    expect(answersOf(quizView).map((answer) => sourceOf(answer.querySelector('img')))).toEqual([
      '/assets/animals/cat.webp',
      '/assets/animals/dog.webp',
      '/assets/animals/cow.webp',
    ]);

    quizView.showQuestion(TEATRO, 1, characterQuestion(['n3', 'n5', 'n7']), NO_HANDLERS);
    expect(sourceOf(answersOf(quizView)[0].querySelector('img'))).toBe('/assets/numbers/n3.webp');
  });

  it('uses the rail icon itself as the answer, without nested buttons', () => {
    const quizView = mountView();
    quizView.showQuestion(PARCO, 0, characterQuestion(['cat', 'dog', 'cow']), NO_HANDLERS);

    const answers = answersOf(quizView);
    expect(answers.every((answer) => answer.classList.contains('kw-icon'))).toBe(true);
    expect(answers.map((answer) => answer.dataset.index)).toEqual(['0', '1', '2']);
    expect(quizView.frame.querySelector('button button')).toBeNull();
  });

  it('fits number figures without stretching', () => {
    expect(cssRule('.kw-quiz-answer img')).toMatch(/object-fit:\s*contain/);
  });

  it('shows the Japanese word with its reading', () => {
    const quizView = mountView();
    quizView.showQuestion(PARCO, 2, characterQuestion(['cat', 'dog', 'cow'], 'ja'), NO_HANDLERS);

    const { word, reading } = PARCO.label('cat', 'ja');
    const firstAnswer = answersOf(quizView)[0];
    expect(firstAnswer.textContent).toContain(word);
    expect(reading).not.toBeNull();
    expect(firstAnswer.textContent).toContain(reading ?? '');
    expect(firstAnswer.classList.contains('kw-quiz-word')).toBe(true);
  });

  it('marks a word of 9 or more letters to shrink and leaves shorter words and multi-word answers alone', () => {
    const quizView = mountView();
    const wordTextOf = (character: CharacterId, language: LanguageCode, content = BOSCO) => {
      quizView.showQuestion(content, 2, characterQuestion([character, ...content.cast.characters.filter((other) => other !== character).slice(0, 2)], language), NO_HANDLERS);
      return answersOf(quizView)[0].querySelector('.kw-quiz-word-text');
    };
    expect(wordTextOf('frog', 'fr')?.textContent).toBe('grenouille');
    expect(wordTextOf('frog', 'fr')?.classList.contains('kw-quiz-word-text--long')).toBe(true);
    expect(wordTextOf('snake', 'es')?.classList.contains('kw-quiz-word-text--long')).toBe(true);
    expect(wordTextOf('snake', 'it')?.classList.contains('kw-quiz-word-text--long')).toBe(false);
    expect(wordTextOf('owl', 'en')?.classList.contains('kw-quiz-word-text--long')).toBe(false);
    expect(wordTextOf('starfish', 'es', MARE)?.textContent).toBe('estrella de mar');
    expect(wordTextOf('starfish', 'es', MARE)?.classList.contains('kw-quiz-word-text--long')).toBe(false);
  });

  it('shrinks long words and never breaks a word in the middle', () => {
    expect(cssRule('.kw-quiz-word-text--long')).toMatch(/font-size:\s*3\.6cqw/);
    expect(cssRule('.kw-quiz-board .kw-quiz-word')).not.toMatch(/overflow-wrap:\s*anywhere/);
  });

  it('shows flags and the drawing at level 3', () => {
    const quizView = mountView();
    quizView.showQuestion(PARCO, 3, languageQuestion('cat', ['de', 'it', 'ja']), NO_HANDLERS);

    expect(answersOf(quizView).map((answer) => sourceOf(answer.querySelector('img')))).toEqual([
      '/assets/flags/de.webp',
      '/assets/flags/it.webp',
      '/assets/flags/ja.webp',
    ]);
    expect(sourceOf(quizView.frame.querySelector('.kw-quiz-board .kw-quiz-drawing'))).toBe('/assets/animals/cat.webp');
  });

  it('shows the digit at level 0 for numbers', () => {
    const quizView = mountView();
    quizView.showQuestion(TEATRO, 0, characterQuestion(['n3', 'n5', 'n7']), NO_HANDLERS);

    const digit = quizView.frame.querySelector<HTMLElement>('.kw-quiz-digit');
    expect(digit?.textContent).toBe('3');
    expect(digit?.style.color).not.toBe('');

    quizView.pulseDigit();
    expect(digit?.classList.contains('kw-quiz-pulse')).toBe(true);
  });

  it('shows no digit for animals', () => {
    const quizView = mountView();
    quizView.showQuestion(PARCO, 0, characterQuestion(['cat', 'dog', 'cow']), NO_HANDLERS);
    expect(quizView.frame.querySelector('.kw-quiz-digit')).toBeNull();
    expect(quizView.frame.querySelector('.kw-quiz-drawing')).toBeNull();
  });

  it('dims a wrong answer', () => {
    const quizView = mountView();
    quizView.showQuestion(PARCO, 1, characterQuestion(['cat', 'dog', 'cow']), NO_HANDLERS);
    quizView.presentWrong(2);

    const third = answersOf(quizView)[2];
    expect(third.classList.contains('kw-quiz-answer--dimmed')).toBe(true);
    expect(third.disabled).toBe(true);
    expect(answersOf(quizView)[0].disabled).toBe(false);
  });

  it('gives the rectangle of an answer', () => {
    const quizView = mountView();
    quizView.showQuestion(PARCO, 1, characterQuestion(['cat', 'dog', 'cow']), NO_HANDLERS);
    const rect = { left: 10, top: 20, width: 30, height: 30 } as DOMRect;
    vi.spyOn(answersOf(quizView)[1], 'getBoundingClientRect').mockReturnValue(rect);

    expect(quizView.answerRect(1)).toBe(rect);
  });

  it('fills the progress dots', () => {
    const quizView = mountView();
    quizView.setProgress(2);

    const dots = [...quizView.frame.querySelectorAll('.kw-quiz-dot')];
    expect(dots).toHaveLength(5);
    expect(dots.filter((dot) => dot.classList.contains('kw-done'))).toHaveLength(2);
    expect(dots[0].classList.contains('kw-done')).toBe(true);
    expect(dots[2].classList.contains('kw-done')).toBe(false);
  });

  it('shows again and home at the end', () => {
    const quizView = mountView();
    const onAgain = vi.fn();
    const onHome = vi.fn();
    quizView.showEnd({ onAgain, onHome });

    const buttons = [...quizView.frame.querySelectorAll<HTMLButtonElement>('.kw-quiz-end button')];
    expect(buttons).toHaveLength(2);
    buttons[0].click();
    expect(onAgain).toHaveBeenCalledOnce();
    buttons[1].click();
    expect(onHome).toHaveBeenCalledOnce();
  });

  it('goes home from the side button', () => {
    const onHome = vi.fn();
    const quizView = mountView(onHome);
    quizView.frame.querySelector<HTMLButtonElement>('.kw-quiz-side-home')?.click();
    expect(onHome).toHaveBeenCalledOnce();
  });

  it('opens the suitcase, then shows the sides', async () => {
    vi.useFakeTimers();
    const quizView = mountView();
    const opened = quizView.open();

    expect(quizView.frame.querySelector('.kw-quiz-closed')?.classList.contains('kw-quiz-shake')).toBe(true);
    await vi.advanceTimersByTimeAsync(500);
    expect(quizView.frame.querySelector('.kw-quiz-open')?.classList.contains('kw-quiz-shown')).toBe(true);
    expect(quizView.frame.classList.contains('kw-quiz-opened')).toBe(false);
    await vi.advanceTimersByTimeAsync(700);
    await opened;
    expect(quizView.frame.classList.contains('kw-quiz-opened')).toBe(true);
  });

  it('never resolves open after dispose', async () => {
    vi.useFakeTimers();
    const quizView = mountView();
    const settled = vi.fn();
    void quizView.open().then(settled);
    await vi.advanceTimersByTimeAsync(200);

    quizView.dispose();
    view = null;
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(5000);

    expect(settled).not.toHaveBeenCalled();
    expect(quizView.frame.classList.contains('kw-quiz-opened')).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('never resolves open after dispose during the zoom', async () => {
    vi.useFakeTimers();
    const quizView = mountView();
    const settled = vi.fn();
    void quizView.open().then(settled);
    await vi.advanceTimersByTimeAsync(600);

    quizView.dispose();
    view = null;
    await vi.advanceTimersByTimeAsync(5000);

    expect(settled).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('never resolves enter after dispose', async () => {
    const frames = new Map<number, FrameRequestCallback>();
    let nextFrameId = 1;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frames.set(nextFrameId, callback);
      return nextFrameId++;
    });
    vi.stubGlobal('cancelAnimationFrame', (frameId: number) => frames.delete(frameId));
    const quizView = mountView();
    const settled = vi.fn();
    void quizView.stage.enter(PARCO, 'cat', { left: 0, top: 0, width: 10, height: 10 } as DOMRect).then(settled);
    const first = [...frames.values()];
    frames.clear();
    first.forEach((callback) => callback(0));
    expect(frames.size).toBe(1);

    quizView.dispose();
    view = null;
    expect(frames.size).toBe(0);
    for (let tick = 1; tick <= 5; tick += 1) {
      const pending = [...frames.values()];
      frames.clear();
      pending.forEach((callback) => callback(tick * 1000));
    }
    await Promise.resolve();
    await Promise.resolve();

    expect(settled).not.toHaveBeenCalled();
  });

  it('removes the frame on dispose', () => {
    const quizView = mountView();
    const { frame } = quizView;
    quizView.dispose();
    view = null;
    expect(frame.isConnected).toBe(false);
  });

  it('sizes the board icons against the quiz frame and the board', () => {
    expect(cssRule('.kw-quiz-frame')).toMatch(/container-type:\s*inline-size/);
    expect(cssRule('.kw-quiz-board')).toMatch(/container-type:\s*inline-size/);
  });

  it('turns off zoom and pulse for reduced motion', () => {
    const reducedMotion = QUIZ_CSS.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/)?.[1] ?? '';
    expect(reducedMotion).toMatch(/\.kw-quiz-closed\.kw-quiz-shake[\s\S]*?animation:\s*none/);
    expect(reducedMotion).toMatch(/\.kw-quiz-digit\.kw-quiz-pulse[\s\S]*?animation:\s*none/);
    expect(reducedMotion).toMatch(/\.kw-quiz-open\s*\{[^}]*transform:\s*none/);
    expect(reducedMotion).not.toMatch(/transition:[^;]*transform/);
  });

  it('never shows the hint finger', () => {
    const quizSources = readdirSync(import.meta.dirname)
      .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
      .map((file) => readFileSync(join(import.meta.dirname, file), 'utf8'));
    for (const source of quizSources) {
      expect(source).not.toMatch(/hint-memory|showHint|hideHint|markDone/);
    }
  });
});
