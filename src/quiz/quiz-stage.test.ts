import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PARCO } from '../suitcases/parco';
import { createQuizStage, quizStageSlot } from './quiz-stage';
import { QUIZ_SUITCASE } from './quiz-suitcase';

const FROM_RECT = { left: 40, top: 20, width: 30, height: 30 } as DOMRect;

let frames = new Map<number, FrameRequestCallback>();
let nextFrameId = 1;

function runFrames(time: number): void {
  const pending = [...frames.values()];
  frames.clear();
  pending.forEach((callback) => callback(time));
}

async function finishLeap(motion: Promise<void>): Promise<void> {
  runFrames(0);
  runFrames(750);
  await motion;
}

function charactersOn(stageElement: HTMLElement): HTMLElement[] {
  return [...stageElement.querySelectorAll<HTMLElement>('.kw-quiz-character')];
}

function percent(value: number, total: number): number {
  return (value / total) * 100;
}

describe('createQuizStage', () => {
  beforeEach(() => {
    frames = new Map();
    nextFrameId = 1;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frames.set(nextFrameId, callback);
      return nextFrameId++;
    });
    vi.stubGlobal('cancelAnimationFrame', (frameId: number) => frames.delete(frameId));
  });

  it('puts each new character in the next free place', async () => {
    const stage = createQuizStage('/');
    await finishLeap(stage.enter(PARCO, 'cat', FROM_RECT));
    await finishLeap(stage.enter(PARCO, 'dog', FROM_RECT));

    const [cat, dog] = charactersOn(stage.element);
    expect(cat.dataset.character).toBe('cat');
    expect(dog.dataset.character).toBe('dog');
    expect(parseFloat(cat.style.left)).toBeCloseTo(percent(quizStageSlot(0).left, QUIZ_SUITCASE.open.width));
    expect(parseFloat(dog.style.left)).toBeCloseTo(percent(quizStageSlot(1).left, QUIZ_SUITCASE.open.width));
    expect(parseFloat(cat.style.top)).toBeCloseTo(percent(quizStageSlot(0).top, QUIZ_SUITCASE.open.height));
    expect(parseFloat(cat.style.left)).toBeLessThan(parseFloat(dog.style.left));
    expect(cat.style.transform).toBe('');
  });

  it('shows the singing pose of everyone', async () => {
    const stage = createQuizStage('/');
    await finishLeap(stage.enter(PARCO, 'cat', FROM_RECT));
    await finishLeap(stage.enter(PARCO, 'dog', FROM_RECT));

    stage.setSinging(true);
    const characters = charactersOn(stage.element);
    expect(characters.every((character) => character.classList.contains('kw-singing'))).toBe(true);
    expect(characters[0].querySelector<HTMLImageElement>('img.kw-quiz-singing-pose')?.getAttribute('src')).toBe(
      '/assets/animals/cat-sing.webp',
    );

    stage.setSinging(false);
    expect(characters.some((character) => character.classList.contains('kw-singing'))).toBe(false);
  });

  it('makes only the given character sing', async () => {
    const stage = createQuizStage('/');
    await finishLeap(stage.enter(PARCO, 'cat', FROM_RECT));
    await finishLeap(stage.enter(PARCO, 'dog', FROM_RECT));

    stage.setSinging(true, 'dog');
    const [cat, dog] = charactersOn(stage.element);
    expect(cat.classList.contains('kw-singing')).toBe(false);
    expect(dog.classList.contains('kw-singing')).toBe(true);
  });

  it('clears the stage', async () => {
    const stage = createQuizStage('/');
    await finishLeap(stage.enter(PARCO, 'cat', FROM_RECT));
    stage.clear();
    expect(charactersOn(stage.element)).toHaveLength(0);

    await finishLeap(stage.enter(PARCO, 'dog', FROM_RECT));
    expect(parseFloat(charactersOn(stage.element)[0].style.left)).toBeCloseTo(
      percent(quizStageSlot(0).left, QUIZ_SUITCASE.open.width),
    );
  });

  it('never resolves enter after clear and leaves no frame pending', async () => {
    const stage = createQuizStage('/');
    const settled = vi.fn();
    void stage.enter(PARCO, 'cat', FROM_RECT).then(settled);
    runFrames(0);
    runFrames(300);
    expect(frames.size).toBe(1);

    stage.clear();
    expect(frames.size).toBe(0);
    runFrames(5000);
    await Promise.resolve();
    await Promise.resolve();

    expect(settled).not.toHaveBeenCalled();
    expect(frames.size).toBe(0);
  });

  it('centres the 5 places on the suitcase with the vertical centre of each character on the front top', () => {
    const first = quizStageSlot(0);
    const last = quizStageSlot(4);
    expect((first.left + last.left + last.width) / 2).toBeCloseTo(QUIZ_SUITCASE.open.width / 2);
    expect(first.top + first.height / 2).toBeCloseTo(QUIZ_SUITCASE.open.frontTop);
    expect(last.left + last.width).toBeLessThan(QUIZ_SUITCASE.open.width);
    expect(first.left).toBeGreaterThan(0);
  });
});
