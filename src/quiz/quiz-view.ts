import { createHomeButton, createRailIcon } from '../app/layout';
import type { CharacterId } from '../content/characters';
import { LANGUAGES, type LanguageCode } from '../content/languages';
import type { Box } from '../scene/box';
import type { SuitcaseContent } from '../suitcases/types';
import { createQuizIcon, type QuizIconName } from './quiz-icons';
import { createQuizStage, type QuizStage } from './quiz-stage';
import type { QuizAnswer, QuizLevel, QuizQuestion } from './quiz-state';
import { QUIZ_ASSETS, QUIZ_SUITCASE } from './quiz-suitcase';
import './quiz.css';

export interface QuizView {
  frame: HTMLElement;
  stage: QuizStage;
  open(): Promise<void>;
  showSuitcasePicker(suitcases: readonly SuitcaseContent[], onPick: (content: SuitcaseContent) => void): void;
  showLevelPicker(onPick: (level: QuizLevel) => void): void;
  showQuestion(
    content: SuitcaseContent,
    level: QuizLevel,
    question: QuizQuestion,
    handlers: { onAnswer(index: number): void; onRepeat(): void },
  ): void;
  pulseDigit(): void;
  presentWrong(index: number): void;
  answerRect(index: number): DOMRect;
  setProgress(done: number): void;
  showEnd(handlers: { onAgain(): void; onHome(): void }): void;
  dispose(): void;
}

const VISIBLE_TOP = 40;
const VISIBLE_BOTTOM = 500;
const PROGRESS_DOT_COUNT = 5;
const SHAKE_MS = 500;
const ZOOM_MS = 700;
const LONG_WORD_LENGTH = 9;

const LEVEL_CHOICES: readonly { level: QuizLevel; icon: QuizIconName; label: string }[] = [
  { level: 0, icon: 'ear', label: 'Verso' },
  { level: 1, icon: 'drawing', label: 'Disegno' },
  { level: 2, icon: 'abc', label: 'Parola' },
  { level: 3, icon: 'flag', label: 'Lingua' },
];


function element<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  className: string,
  text?: string,
): HTMLElementTagNameMap[Tag] {
  const created = document.createElement(tag);
  created.className = className;
  if (text !== undefined) created.textContent = text;
  return created;
}

function button(className: string, ariaLabel?: string): HTMLButtonElement {
  const created = element('button', className);
  created.type = 'button';
  if (ariaLabel !== undefined) created.setAttribute('aria-label', ariaLabel);
  return created;
}

function placeOnCanvas(target: HTMLElement, box: Box): void {
  const { width, height } = QUIZ_SUITCASE.open;
  target.style.left = `${(box.left / width) * 100}%`;
  target.style.top = `${(box.top / height) * 100}%`;
  target.style.width = `${(box.width / width) * 100}%`;
  target.style.height = `${(box.height / height) * 100}%`;
}

/**
 * Builds the quiz inside the mystery suitcase and appends it to `root`: the closed suitcase that
 * `open` turns into the open one, cut above the lid and below the front; the lid as a board for the
 * suitcase and level choices, the questions and the end buttons; the bottom as the stage; the home
 * button and the 5 progress dots at the sides, with the "?" restart button under the dots.
 */
export function createQuizView(
  root: HTMLElement,
  deps: { assetBase: string; onHome(): void; onRestart(): void },
): QuizView {
  const image = (file: string, className = ''): HTMLImageElement => {
    const created = element('img', className);
    created.src = `${deps.assetBase}assets/${file}`;
    created.alt = '';
    created.draggable = false;
    return created;
  };
  const pendingTimers = new Set<ReturnType<typeof setTimeout>>();
  let disposed = false;
  const wait = (milliseconds: number): Promise<void> =>
    new Promise((resolve) => {
      if (disposed) return;
      const timer = setTimeout(() => {
        pendingTimers.delete(timer);
        resolve();
      }, milliseconds);
      pendingTimers.add(timer);
    });
  const { open: openGeometry } = QUIZ_SUITCASE;
  const visibleHeight = VISIBLE_BOTTOM - VISIBLE_TOP;

  const frame = element('div', 'kw-quiz-frame');
  const homeButton = createHomeButton(deps.onHome);
  homeButton.classList.add('kw-quiz-side', 'kw-quiz-side-home');
  const progress = element('div', 'kw-quiz-side kw-quiz-progress');
  const dots = Array.from({ length: PROGRESS_DOT_COUNT }, () => element('span', 'kw-quiz-dot'));
  const restartButton = button('kw-quiz-restart', "Torna all'inizio del quiz");
  restartButton.hidden = true;
  restartButton.append(createQuizIcon('question'));
  restartButton.addEventListener('click', () => deps.onRestart());
  progress.append(...dots, restartButton);

  const viewport = element('div', 'kw-quiz-viewport');
  viewport.style.aspectRatio = `${openGeometry.width} / ${visibleHeight}`;
  const closed = element('div', 'kw-quiz-closed');
  closed.append(image(QUIZ_ASSETS.closed));

  const openSuitcase = element('div', 'kw-quiz-open');
  openSuitcase.style.aspectRatio = `${openGeometry.width} / ${openGeometry.height}`;
  openSuitcase.style.top = `${(-VISIBLE_TOP / visibleHeight) * 100}%`;
  openSuitcase.style.clipPath = `inset(${(VISIBLE_TOP / openGeometry.height) * 100}% 0 ${
    ((openGeometry.height - VISIBLE_BOTTOM) / openGeometry.height) * 100
  }% 0)`;
  const board = element('div', 'kw-quiz-board');
  placeOnCanvas(board, openGeometry.lid);
  const stage = createQuizStage(deps.assetBase);
  openSuitcase.append(image(QUIZ_ASSETS.open), board, stage.element, image(QUIZ_ASSETS.front, 'kw-quiz-front'));
  viewport.append(openSuitcase, closed);
  frame.append(viewport, homeButton, progress);
  root.append(frame);

  let answerButtons: HTMLButtonElement[] = [];
  let digit: HTMLElement | null = null;

  function showOnBoard(...children: HTMLElement[]): void {
    answerButtons = [];
    digit = null;
    board.replaceChildren(...children);
  }

  function createFigureAnswer(content: SuitcaseContent, character: CharacterId): HTMLButtonElement {
    if (content.icon(character).kind === 'image') return createRailIcon(content, character);
    const figure = button('kw-quiz-figure', content.ariaName(character));
    figure.append(image(content.cast.stillFile(character)));
    return figure;
  }

  function createWordAnswer(content: SuitcaseContent, character: CharacterId, language: LanguageCode): HTMLButtonElement {
    const label = content.label(character, language);
    const word = button('kw-quiz-word');
    const longestWordLength = Math.max(...label.word.split(' ').map((part) => [...part].length));
    const text = element('span', 'kw-quiz-word-text', label.word);
    text.classList.toggle('kw-quiz-word-text--long', longestWordLength >= LONG_WORD_LENGTH);
    word.append(text);
    if (label.reading !== null) word.append(element('span', 'kw-quiz-reading', label.reading));
    return word;
  }

  function createFlagAnswer(language: LanguageCode): HTMLButtonElement {
    const flag = button('kw-quiz-flag', LANGUAGES[language].label);
    flag.append(image(`flags/${language}.webp`));
    return flag;
  }

  function createAnswer(content: SuitcaseContent, level: QuizLevel, question: QuizQuestion, answer: QuizAnswer): HTMLButtonElement {
    if (answer.kind === 'language') return createFlagAnswer(answer.language);
    if (level === 2) return createWordAnswer(content, answer.character, question.voiceLanguage);
    return createFigureAnswer(content, answer.character);
  }

  function createCue(content: SuitcaseContent, level: QuizLevel, character: CharacterId): HTMLElement | null {
    if (level === 3) return image(content.cast.stillFile(character), 'kw-quiz-drawing');
    const icon = content.icon(character);
    if (level !== 0 || icon.kind !== 'digit') return null;
    const digitCue = element('span', 'kw-quiz-digit', icon.text);
    digitCue.style.color = icon.color;
    return digitCue;
  }

  return {
    frame,
    stage,
    async open() {
      closed.classList.add('kw-quiz-shake');
      await wait(SHAKE_MS);
      closed.classList.add('kw-quiz-gone');
      openSuitcase.classList.add('kw-quiz-shown');
      await wait(ZOOM_MS);
      frame.classList.add('kw-quiz-opened');
    },
    showSuitcasePicker(suitcases, onPick) {
      const picker = element('div', 'kw-quiz-picker');
      for (const content of suitcases) {
        const choice = button('kw-quiz-choice kw-quiz-suitcase-choice', content.name);
        choice.dataset.suitcase = content.id;
        choice.append(image(content.closedImage));
        choice.addEventListener('click', () => onPick(content));
        picker.append(choice);
      }
      restartButton.hidden = true;
      showOnBoard(picker);
    },
    showLevelPicker(onPick) {
      const picker = element('div', 'kw-quiz-picker');
      for (const { level, icon, label } of LEVEL_CHOICES) {
        const choice = button('kw-quiz-choice kw-quiz-level-choice', label);
        choice.dataset.level = String(level);
        choice.append(createQuizIcon(icon));
        choice.addEventListener('click', () => onPick(level));
        picker.append(choice);
      }
      restartButton.hidden = false;
      showOnBoard(picker);
    },
    showQuestion(content, level, question, handlers) {
      const prompt = element('div', 'kw-quiz-prompt');
      const repeat = button('kw-quiz-repeat', 'Ripeti');
      repeat.append(createQuizIcon('repeat'));
      repeat.addEventListener('click', () => handlers.onRepeat());
      prompt.append(repeat);
      const cue = createCue(content, level, question.character);
      if (cue) prompt.append(cue);

      const answers = element('div', 'kw-quiz-answers');
      const buttons = question.answers.map((answer, index) => {
        const answerButton = createAnswer(content, level, question, answer);
        answerButton.classList.add('kw-quiz-answer');
        answerButton.dataset.index = String(index);
        answerButton.addEventListener('click', () => handlers.onAnswer(index));
        return answerButton;
      });
      answers.append(...buttons);
      restartButton.hidden = false;
      showOnBoard(prompt, answers);
      answerButtons = buttons;
      digit = cue?.classList.contains('kw-quiz-digit') ? cue : null;
    },
    pulseDigit() {
      if (!digit) return;
      digit.classList.remove('kw-quiz-pulse');
      void digit.offsetWidth;
      digit.classList.add('kw-quiz-pulse');
    },
    presentWrong(index) {
      const answerButton = answerButtons[index];
      if (!answerButton) return;
      answerButton.classList.add('kw-quiz-answer--dimmed');
      answerButton.disabled = true;
    },
    answerRect(index) {
      const answerButton = answerButtons[index];
      if (!answerButton) {
        throw new Error(`No answer ${index}`);
      }
      return answerButton.getBoundingClientRect();
    },
    setProgress(done) {
      dots.forEach((dot, index) => dot.classList.toggle('kw-done', index < done));
    },
    showEnd(handlers) {
      const end = element('div', 'kw-quiz-end');
      const again = button('kw-quiz-again', 'Ancora');
      again.append(createQuizIcon('again'));
      again.addEventListener('click', () => handlers.onAgain());
      end.append(again, createHomeButton(() => handlers.onHome()));
      restartButton.hidden = false;
      showOnBoard(end);
    },
    dispose() {
      disposed = true;
      pendingTimers.forEach((timer) => clearTimeout(timer));
      pendingTimers.clear();
      stage.clear();
      frame.remove();
    },
  };
}
