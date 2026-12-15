import { LANGUAGE_CODES, LANGUAGES, type LanguageCode } from '../content/languages';
import type { SuitcaseContent, SuitcaseId } from '../suitcases/types';
import './home.css';
import { easeOutCubic, nearestIndex, projectRest, ringOffset, wrapIndex } from './ring';

export const TAP_SLOP_PX = 8;

/**
 * Width of one suitcase slot as a fraction of the home width.
 */
export const SLOT_WIDTH_RATIO = 0.38;

/**
 * Duration in milliseconds of the animation that settles the carousel on a whole suitcase.
 */
export const SETTLE_MS = 300;

export type HomeEntryId = SuitcaseId | 'quiz';

export interface HomeQuizEntry {
  name: string;
  closedImage: string;
  questionImage: string;
}

interface CarouselDrag {
  press(pointerId: number, clientX: number, showGrab: boolean): boolean;
  follow(pointerId: number, clientX: number): void;
  release(pointerId: number): void;
}

interface PositionSample {
  position: number;
  time: number;
}

interface HomeEntry {
  id: HomeEntryId;
  name: string;
  closedImage: string;
}

const STALE_SAMPLE_MS = 100;
const MAX_DISTANCE_RATIO = 0.5;
const SCALE_DROP = 0.6;
const OPACITY_DROP = 0.9;

const WELCOME_SPOTS: readonly (readonly [number, number])[] = [
  [5, 8],
  [70, 6],
  [2, 72],
  [30, 22],
  [36, 4],
  [83, 72],
];

/**
 * Size and opacity of a suitcase in the carousel: full at the centre of the track,
 * shrinking and fading with the distance of its centre from the centre of the track.
 */
export function carouselStyle(distance: number, trackWidth: number): { scale: number; opacity: number } {
  const ratio = Math.min(distance / trackWidth, MAX_DISTANCE_RATIO);
  return { scale: 1 - ratio * SCALE_DROP, opacity: 1 - ratio * OPACITY_DROP };
}

function createWelcomes(onWelcome: (language: LanguageCode) => void, drag: CarouselDrag): HTMLElement {
  const layer = document.createElement('div');
  layer.className = 'kw-welcomes';
  LANGUAGE_CODES.forEach((code, index) => {
    const language = LANGUAGES[code];
    const label = document.createElement('span');
    label.className = 'kw-welcome';
    label.textContent = language.welcome;
    label.dataset.language = code;
    label.style.color = language.color;
    label.style.left = `${WELCOME_SPOTS[index][0]}%`;
    label.style.top = `${WELCOME_SPOTS[index][1]}%`;
    label.style.setProperty('--dx', `${(index % 2 ? -1 : 1) * (2 + index)}cqw`);
    label.style.setProperty('--dy', `${((index % 3) - 1) * 3}cqw`);
    label.style.setProperty('--duration', `${3 + index * 0.45}s`);
    let pressPointerId: number | null = null;
    let pressStartX = 0;
    let swiped = false;
    const endSwipe = (event: PointerEvent) => {
      if (event.pointerId !== pressPointerId) return;
      pressPointerId = null;
      drag.release(event.pointerId);
    };
    label.addEventListener('pointerdown', (event) => {
      if (!drag.press(event.pointerId, event.clientX, false)) return;
      pressPointerId = event.pointerId;
      pressStartX = event.clientX;
      swiped = false;
      label.setPointerCapture(event.pointerId);
    });
    label.addEventListener('pointermove', (event) => {
      if (event.pointerId !== pressPointerId) return;
      const distance = event.clientX - pressStartX;
      if (!swiped && Math.abs(distance) <= TAP_SLOP_PX) return;
      swiped = true;
      drag.follow(event.pointerId, event.clientX);
    });
    label.addEventListener('pointerup', endSwipe);
    label.addEventListener('pointercancel', endSwipe);
    label.addEventListener('click', () => {
      if (swiped) return;
      onWelcome(code);
      label.classList.add('kw-welcome--hop');
    });
    label.addEventListener('animationend', () => label.classList.remove('kw-welcome--hop'));
    layer.append(label);
  });
  return layer;
}

function createCase(content: HomeEntry, assetBase: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'kw-case';
  button.dataset.suitcase = content.id;
  button.setAttribute('aria-label', content.name);
  const picture = document.createElement('img');
  picture.src = `${assetBase}assets/${content.closedImage}`;
  picture.alt = '';
  picture.draggable = false;
  button.append(picture);
  return button;
}

function createQuestionMark(questionImage: string, assetBase: string): HTMLImageElement {
  const mark = document.createElement('img');
  mark.className = 'kw-quiz-question';
  mark.src = `${assetBase}assets/${questionImage}`;
  mark.alt = '';
  mark.draggable = false;
  return mark;
}

/**
 * Builds the home: floating welcomes (a tap on one calls `onWelcome` with its language and makes it hop),
 * a circular carousel with one closed suitcase per content plus the mystery quiz suitcase last, and one dot per suitcase. A tap on the centred suitcase opens it, a tap on a side suitcase brings it to
 * the centre the short way round. A mouse or a finger drags the carousel, which settles on a whole suitcase on release. `onFirstTap` runs on a tap on a suitcase
 * and again on the first click or on the first touchend that stayed within `TAP_SLOP_PX` of its touchstart, so a swipe
 * does not count (touchend still arrives after the home is hidden); it must be idempotent. A click without a pointer (keyboard, screen reader) opens the suitcase directly.
 */
export function createHome(deps: {
  suitcases: readonly SuitcaseContent[];
  assetBase: string;
  quiz: HomeQuizEntry;
  onOpen(id: HomeEntryId): void;
  onFirstTap(): void;
  onWelcome(language: LanguageCode): void;
}): { element: HTMLElement; show(): void; hide(): void } {
  const { suitcases, quiz, assetBase, onOpen, onFirstTap, onWelcome } = deps;
  const element = document.createElement('section');
  element.className = 'kw-home';
  const track = document.createElement('div');
  track.className = 'kw-track';
  const dots = document.createElement('div');
  dots.className = 'kw-dots';
  const cases: HTMLElement[] = [];
  const slots: HTMLElement[] = [];
  const dotElements: HTMLElement[] = [];
  const idByCase = new Map<HTMLElement, HomeEntryId>();
  const entries: HomeEntry[] = [...suitcases, { id: 'quiz', name: quiz.name, closedImage: quiz.closedImage }];
  for (const content of entries) {
    const slot = document.createElement('div');
    slot.className = 'kw-slot';
    const suitcase = createCase(content, assetBase);
    if (content.id === 'quiz') suitcase.append(createQuestionMark(quiz.questionImage, assetBase));
    slot.append(suitcase);
    track.append(slot);
    slots.push(slot);
    cases.push(suitcase);
    idByCase.set(suitcase, content.id);
    const dot = document.createElement('i');
    dots.append(dot);
    dotElements.push(dot);
  }
  const count = entries.length;
  let gestureConfirmed = false;
  let position = 0;
  let frameId: number | null = null;
  let animationTarget: number | null = null;
  let wasMoving = false;
  let samples: PositionSample[] = [];
  let dragPointerId: number | null = null;
  let activePointerId: number | null = null;
  let pressStartX: number | null = null;
  let pressedCase: HTMLElement | null = null;
  let touchStartX: number | null = null;
  let dragStartX = 0;
  let dragStartPosition = 0;

  function notifyFirstTap(confirmedByGesture: boolean): void {
    if (gestureConfirmed) return;
    gestureConfirmed = confirmedByGesture;
    onFirstTap();
  }

  function render(): void {
    slots.forEach((slot, index) => {
      const offset = ringOffset(index, position, count);
      const { scale, opacity } = carouselStyle(Math.abs(offset) * SLOT_WIDTH_RATIO, 1);
      slot.style.setProperty('--offset', String(offset));
      cases[index].style.transform = `scale(${scale})`;
      cases[index].style.opacity = String(opacity);
    });
    const nearest = nearestIndex(position, count);
    dotElements.forEach((dot, index) => dot.classList.toggle('on', index === nearest));
  }

  function stopMotion(): boolean {
    if (frameId === null) return false;
    cancelAnimationFrame(frameId);
    frameId = null;
    animationTarget = null;
    return true;
  }

  function animateTo(target: number): void {
    stopMotion();
    if (Math.abs(target - position) * track.clientWidth * SLOT_WIDTH_RATIO <= TAP_SLOP_PX) {
      position = wrapIndex(target, count);
      render();
      return;
    }
    animationTarget = target;
    const from = position;
    let startedAt: number | null = null;
    const step = (timestamp: number): void => {
      startedAt ??= timestamp;
      const progress = Math.min((timestamp - startedAt) / SETTLE_MS, 1);
      if (progress === 1) {
        frameId = null;
        animationTarget = null;
        position = wrapIndex(target, count);
      } else {
        position = from + (target - from) * easeOutCubic(progress);
        frameId = requestAnimationFrame(step);
      }
      render();
    };
    frameId = requestAnimationFrame(step);
  }

  function releaseVelocity(): number {
    if (samples.length < 2) return 0;
    const [previous, last] = samples;
    const elapsed = last.time - previous.time;
    if (elapsed <= 0 || performance.now() - last.time > STALE_SAMPLE_MS) return 0;
    return (last.position - previous.position) / elapsed;
  }

  const drag: CarouselDrag = {
    press(pointerId, clientX, showGrab) {
      if (dragPointerId !== null) return false;
      dragPointerId = pointerId;
      wasMoving = stopMotion();
      dragStartX = clientX;
      dragStartPosition = position;
      samples = [{ position, time: performance.now() }];
      if (showGrab) track.classList.add('dragging');
      return true;
    },
    follow(pointerId, clientX) {
      const slotWidth = track.clientWidth * SLOT_WIDTH_RATIO;
      if (pointerId !== dragPointerId || slotWidth === 0) return;
      track.classList.add('dragging');
      position = dragStartPosition - (clientX - dragStartX) / slotWidth;
      samples = [...samples, { position, time: performance.now() }].slice(-2);
      render();
    },
    release(pointerId) {
      if (pointerId !== dragPointerId) return;
      dragPointerId = null;
      track.classList.remove('dragging');
      animateTo(projectRest(position, releaseVelocity()));
    },
  };

  function activate(suitcase: HTMLElement): void {
    const id = idByCase.get(suitcase);
    if (!id) return;
    const index = cases.indexOf(suitcase);
    if (index === nearestIndex(position, count)) {
      onOpen(id);
      return;
    }
    animateTo(position + ringOffset(index, position, count));
  }

  function endPress(pointerId: number): void {
    activePointerId = null;
    pressStartX = null;
    pressedCase = null;
    drag.release(pointerId);
  }

  track.addEventListener('pointerdown', (event) => {
    if (!drag.press(event.pointerId, event.clientX, true)) return;
    activePointerId = event.pointerId;
    pressStartX = event.clientX;
    pressedCase = event.target instanceof Element ? event.target.closest<HTMLElement>('.kw-case') : null;
    track.setPointerCapture(event.pointerId);
  });
  track.addEventListener('pointermove', (event) => {
    if (event.pointerId === activePointerId) drag.follow(event.pointerId, event.clientX);
  });
  track.addEventListener('pointerup', (event) => {
    if (event.pointerId !== activePointerId) return;
    const tapped = pressedCase;
    const isTap = pressStartX !== null && Math.abs(event.clientX - pressStartX) <= TAP_SLOP_PX;
    endPress(event.pointerId);
    if (!tapped || !isTap) return;
    if (wasMoving) {
      animateTo(Math.round(position));
      return;
    }
    notifyFirstTap(false);
    activate(tapped);
  });
  track.addEventListener('pointercancel', (event) => {
    if (event.pointerId === activePointerId) endPress(event.pointerId);
  });
  element.append(createWelcomes(onWelcome, drag), track, dots);

  for (const suitcase of cases) {
    suitcase.addEventListener('click', (event) => {
      const id = idByCase.get(suitcase);
      if (event.detail === 0 && id) onOpen(id);
    });
  }
  element.addEventListener('click', () => notifyFirstTap(true));
  element.addEventListener('touchstart', (event) => {
    touchStartX = event.touches[0]?.clientX ?? null;
  });
  element.addEventListener('touchend', (event) => {
    const touchEndX = event.changedTouches[0]?.clientX;
    const swiped = touchStartX !== null && touchEndX !== undefined && Math.abs(touchEndX - touchStartX) > TAP_SLOP_PX;
    touchStartX = null;
    if (!swiped) notifyFirstTap(true);
  });
  window.addEventListener('resize', render);
  render();

  return {
    element,
    show() {
      element.hidden = false;
      render();
    },
    hide() {
      const target = animationTarget;
      if (stopMotion() && target !== null) {
        position = wrapIndex(target, count);
        render();
      }
      element.hidden = true;
    },
  };
}
