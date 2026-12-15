import type { AudioPlayer } from '../audio/player';
import type { LanguageCode } from '../content/languages';
import type { SuitcaseContent } from '../suitcases/types';
import {
  quizDeck,
  reduceQuiz,
  startQuiz,
  type QuizEffect,
  type QuizEvent,
  type QuizLevel,
  type QuizState,
} from './quiz-state';
import { createQuizView } from './quiz-view';

interface QuizGame {
  content: SuitcaseContent;
  level: QuizLevel;
  state: QuizState;
  shownQuestionIndex: number;
}

/**
 * Opens the mystery suitcase inside the root and runs the quiz until close: the opening, the choice
 * of the suitcase and of the level, the 5 questions with the guessed characters leaping on the stage,
 * the final phrase in the home language and the "again" and home buttons. The "?" under the progress
 * dots stops what is playing and goes back to the suitcase choice, ignoring any pending effect.
 * `opened` resolves when the opening is over and the suitcase choice is shown. `close` stops the
 * sound, cancels what is pending and removes the frame; after it no clip plays and no effect runs.
 * Same shape as openSuitcase.
 */
export function openQuiz(
  root: HTMLElement,
  deps: {
    audio: AudioPlayer;
    language: LanguageCode;
    suitcases: readonly SuitcaseContent[];
    onHome(): void;
    random?: () => number;
  },
): { close(): void; opened: Promise<void> } {
  const { audio, language, suitcases, onHome } = deps;
  const random = deps.random ?? Math.random;
  const view = createQuizView(root, { assetBase: import.meta.env.BASE_URL, onHome, onRestart: restart });
  let closed = false;
  let game: QuizGame | null = null;

  function isLive(current: QuizGame): boolean {
    return !closed && game === current;
  }

  function dispatch(current: QuizGame, event: QuizEvent): void {
    if (!isLive(current)) return;
    const step = reduceQuiz(current.state, event);
    current.state = step.state;
    step.effects.forEach((effect) => runEffect(current, effect));
  }

  function ask(current: QuizGame, effect: QuizEffect & { type: 'ask' }): void {
    const { state, content, level } = current;
    if (state.index !== current.shownQuestionIndex) {
      current.shownQuestionIndex = state.index;
      view.showQuestion(content, level, state.questions[state.index], {
        onAnswer: (index) => dispatch(current, { type: 'answer', index }),
        onRepeat: () => dispatch(current, { type: 'repeat' }),
      });
    }
    if (effect.pulseDigit) {
      view.pulseDigit();
      return;
    }
    void audio.play(effect.clips);
  }

  async function enter(current: QuizGame, effect: QuizEffect & { type: 'enter' }): Promise<void> {
    view.setProgress(current.state.index + 1);
    await view.stage.enter(current.content, effect.character, view.answerRect(effect.index));
    if (!isLive(current)) return;
    view.stage.setSinging(true, effect.character);
    const result = await audio.play(effect.clips);
    if (!isLive(current)) return;
    view.stage.setSinging(false, effect.character);
    if (result === 'ended') dispatch(current, { type: 'next' });
  }

  async function finish(current: QuizGame, effect: QuizEffect & { type: 'finish' }): Promise<void> {
    view.stage.setSinging(true);
    await audio.play(effect.clips);
    if (!isLive(current)) return;
    view.stage.setSinging(false);
    view.showEnd({ onAgain: () => startGame(current.content, current.level), onHome });
  }

  function runEffect(current: QuizGame, effect: QuizEffect): void {
    switch (effect.type) {
      case 'ask':
        ask(current, effect);
        return;
      case 'present':
        view.presentWrong(effect.index);
        void audio.play(effect.clips);
        return;
      case 'enter':
        void enter(current, effect);
        return;
      case 'finish':
        void finish(current, effect);
        return;
    }
  }

  function startGame(content: SuitcaseContent, level: QuizLevel): void {
    if (closed) return;
    view.stage.clear();
    view.setProgress(0);
    const start = startQuiz(quizDeck(content), level, language, random);
    const current: QuizGame = { content, level, state: start.state, shownQuestionIndex: -1 };
    game = current;
    start.effects.forEach((effect) => runEffect(current, effect));
  }

  function showChoice(): void {
    view.showSuitcasePicker(suitcases, (content) => {
      view.showLevelPicker((level) => startGame(content, level));
    });
  }

  function restart(): void {
    if (closed) return;
    game = null;
    audio.stop();
    view.stage.clear();
    view.setProgress(0);
    showChoice();
  }

  const opened = view.open().then(() => {
    if (closed) return;
    showChoice();
  });

  return {
    opened,
    close() {
      closed = true;
      audio.stop();
      view.dispose();
    },
  };
}
