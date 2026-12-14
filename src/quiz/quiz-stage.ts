import type { CharacterId } from '../content/characters';
import type { Box } from '../scene/box';
import { leapPosition, type Point } from '../scene/motion';
import { singingFile } from '../scene/view';
import type { SuitcaseContent } from '../suitcases/types';
import { QUIZ_SUITCASE } from './quiz-suitcase';

export interface QuizStage {
  element: HTMLElement;
  enter(content: SuitcaseContent, character: CharacterId, from: DOMRect): Promise<void>;
  setSinging(singing: boolean, character?: CharacterId): void;
  clear(): void;
}

interface StageOccupant {
  character: CharacterId;
  wrapper: HTMLElement;
}

const SLOT_COUNT = 5;
const SLOT_PITCH = 104;
const CHARACTER_WIDTH = 104;
const CHARACTER_HEIGHT = 120;
const CHARACTER_HEIGHT_SHARE_BEHIND_FRONT = 0.5;
const LEAP_DURATION_MS = 750;

/**
 * Box, in open-suitcase canvas pixels, of the stage place with the given index (0 = leftmost).
 * The places are centred on the suitcase, and each character stands with the share of its height
 * set by CHARACTER_HEIGHT_SHARE_BEHIND_FRONT below `frontTop`, hidden by the purple front.
 */
export function quizStageSlot(index: number): Box {
  const { width, frontTop } = QUIZ_SUITCASE.open;
  const centerX = width / 2 + (index - (SLOT_COUNT - 1) / 2) * SLOT_PITCH;
  return {
    left: centerX - CHARACTER_WIDTH / 2,
    top: frontTop - CHARACTER_HEIGHT * (1 - CHARACTER_HEIGHT_SHARE_BEHIND_FRONT),
    width: CHARACTER_WIDTH,
    height: CHARACTER_HEIGHT,
  };
}

function createImage(url: string, className?: string): HTMLImageElement {
  const image = document.createElement('img');
  image.src = url;
  image.alt = '';
  image.draggable = false;
  if (className) image.className = className;
  return image;
}

function percentOfCanvas(box: Box): Point & { width: number; height: number } {
  const { width, height } = QUIZ_SUITCASE.open;
  return {
    x: (box.left / width) * 100,
    y: (box.top / height) * 100,
    width: (box.width / width) * 100,
    height: (box.height / height) * 100,
  };
}

/**
 * Builds the stage in the bottom of the open mystery suitcase: a layer over the whole open-suitcase
 * canvas where each guessed character leaps from its answer to the next free place of a row of 5
 * and stays there, half hidden by the front of the suitcase. `clear` removes the characters and
 * cancels the leaps in flight, whose promises then stay pending forever.
 */
export function createQuizStage(assetBase: string): QuizStage {
  const element = document.createElement('div');
  element.className = 'kw-quiz-stage';
  const occupants: StageOccupant[] = [];
  const pendingFrames = new Set<number>();

  function leap(wrapper: HTMLElement, slot: Box, from: DOMRect): Promise<void> {
    const bounds = element.getBoundingClientRect();
    const start: Point = {
      x: ((from.left - bounds.left) / (bounds.width || 1)) * 100,
      y: ((from.top - bounds.top) / (bounds.height || 1)) * 100,
    };
    const end = percentOfCanvas(slot);
    wrapper.style.left = `${start.x}%`;
    wrapper.style.top = `${start.y}%`;
    return new Promise((resolve) => {
      let startTime: number | null = null;
      let frameId = 0;
      const schedule = (): void => {
        frameId = requestAnimationFrame(step);
        pendingFrames.add(frameId);
      };
      const step = (now: number): void => {
        pendingFrames.delete(frameId);
        startTime ??= now;
        const progress = Math.min((now - startTime) / LEAP_DURATION_MS, 1);
        const position = leapPosition(progress, start, end);
        wrapper.style.left = `${position.x}%`;
        wrapper.style.top = `${position.y}%`;
        wrapper.style.transform = `scale(${position.scale})`;
        if (progress < 1) {
          schedule();
          return;
        }
        wrapper.style.transform = '';
        resolve();
      };
      schedule();
    });
  }

  return {
    element,
    enter(content, character, from) {
      const slot = quizStageSlot(occupants.length);
      const stillFile = content.cast.stillFile(character);
      const wrapper = document.createElement('div');
      wrapper.className = 'kw-quiz-character';
      wrapper.dataset.character = character;
      const size = percentOfCanvas(slot);
      wrapper.style.width = `${size.width}%`;
      wrapper.style.height = `${size.height}%`;
      wrapper.append(
        createImage(`${assetBase}assets/${stillFile}`),
        createImage(`${assetBase}assets/${singingFile(stillFile)}`, 'kw-quiz-singing-pose'),
      );
      occupants.push({ character, wrapper });
      element.append(wrapper);
      return leap(wrapper, slot, from);
    },
    setSinging(singing, character) {
      for (const occupant of occupants) {
        if (character === undefined || occupant.character === character) {
          occupant.wrapper.classList.toggle('kw-singing', singing);
        }
      }
    },
    clear() {
      pendingFrames.forEach((frameId) => cancelAnimationFrame(frameId));
      pendingFrames.clear();
      occupants.length = 0;
      element.replaceChildren();
    },
  };
}
