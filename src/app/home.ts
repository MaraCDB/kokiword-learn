import { LANGUAGE_CODES, LANGUAGES, type LanguageCode } from '../content/languages';
import type { SuitcaseContent, SuitcaseId } from '../suitcases/types';
import './home.css';

export const TAP_SLOP_PX = 8;

export type HomeEntryId = SuitcaseId | 'quiz';

export interface HomeQuizEntry {
  name: string;
  closedImage: string;
  questionImage: string;
}

interface HomeEntry {
  id: HomeEntryId;
  name: string;
  closedImage: string;
}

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

function createWelcomes(onWelcome: (language: LanguageCode) => void, track: HTMLElement): HTMLElement {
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
    let pressStartX: number | null = null;
    let pressStartScroll = 0;
    let swiped = false;
    const endSwipe = () => {
      pressStartX = null;
      track.classList.remove('dragging');
    };
    label.addEventListener('pointerdown', (event) => {
      pressStartX = event.clientX;
      pressStartScroll = track.scrollLeft;
      swiped = false;
      label.setPointerCapture(event.pointerId);
    });
    label.addEventListener('pointermove', (event) => {
      if (pressStartX === null) return;
      const distance = event.clientX - pressStartX;
      if (!swiped && Math.abs(distance) <= TAP_SLOP_PX) return;
      swiped = true;
      track.classList.add('dragging');
      track.scrollLeft = pressStartScroll - distance;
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

function centerOf(rect: DOMRect): number {
  return rect.left + rect.width / 2;
}

/**
 * Builds the home: floating welcomes (a tap on one calls `onWelcome` with its language and makes it hop),
 * a snapping carousel with one closed suitcase per content plus the mystery quiz suitcase last, and one dot per suitcase. A tap on the centred suitcase opens it, a tap on a side suitcase brings it to
 * the centre. A mouse drags the carousel, a finger scrolls it natively. `onFirstTap` runs on a tap on a suitcase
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
    cases.push(suitcase);
    idByCase.set(suitcase, content.id);
    const dot = document.createElement('i');
    dots.append(dot);
    dotElements.push(dot);
  }
  element.append(createWelcomes(onWelcome, track), track, dots);

  let gestureConfirmed = false;
  let savedScroll = 0;
  let pressStartX: number | null = null;
  let pressStartScroll = 0;
  let pressedCase: HTMLElement | null = null;
  let dragging = false;
  let touchStartX: number | null = null;

  function notifyFirstTap(confirmedByGesture: boolean): void {
    if (gestureConfirmed) return;
    gestureConfirmed = confirmedByGesture;
    onFirstTap();
  }

  function distancesFromCenter(): number[] {
    const trackCenter = centerOf(track.getBoundingClientRect());
    return cases.map((suitcase) => Math.abs(centerOf(suitcase.getBoundingClientRect()) - trackCenter));
  }

  function update(): void {
    const distances = distancesFromCenter();
    const trackWidth = track.clientWidth;
    distances.forEach((distance, index) => {
      const { scale, opacity } = carouselStyle(distance, trackWidth);
      cases[index].style.transform = `scale(${scale})`;
      cases[index].style.opacity = String(opacity);
    });
    const nearest = distances.indexOf(Math.min(...distances));
    dotElements.forEach((dot, index) => dot.classList.toggle('on', index === nearest));
  }

  function activate(suitcase: HTMLElement): void {
    const id = idByCase.get(suitcase);
    if (!id) return;
    const distances = distancesFromCenter();
    if (cases.indexOf(suitcase) === distances.indexOf(Math.min(...distances))) {
      onOpen(id);
      return;
    }
    const offset = centerOf(suitcase.getBoundingClientRect()) - centerOf(track.getBoundingClientRect());
    track.scrollTo({ left: track.scrollLeft + offset, behavior: 'smooth' });
  }

  function endPress(): void {
    pressStartX = null;
    pressedCase = null;
    dragging = false;
    track.classList.remove('dragging');
  }

  track.addEventListener('pointerdown', (event) => {
    pressStartX = event.clientX;
    pressStartScroll = track.scrollLeft;
    pressedCase = event.target instanceof Element ? event.target.closest<HTMLElement>('.kw-case') : null;
    if (event.pointerType === 'mouse') {
      dragging = true;
      track.classList.add('dragging');
      track.setPointerCapture(event.pointerId);
    }
  });
  track.addEventListener('pointermove', (event) => {
    if (dragging && pressStartX !== null) track.scrollLeft = pressStartScroll - (event.clientX - pressStartX);
  });
  track.addEventListener('pointerup', (event) => {
    const tapped = pressedCase;
    const isTap = pressStartX !== null && Math.abs(event.clientX - pressStartX) <= TAP_SLOP_PX;
    endPress();
    if (tapped && isTap) {
      notifyFirstTap(false);
      activate(tapped);
    }
  });
  track.addEventListener('pointercancel', endPress);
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
  track.addEventListener('scroll', update);
  window.addEventListener('resize', update);

  return {
    element,
    show() {
      element.hidden = false;
      track.scrollLeft = savedScroll;
      update();
    },
    hide() {
      savedScroll = track.scrollLeft;
      element.hidden = true;
    },
  };
}
