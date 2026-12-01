import type { SceneView } from '../scene/view';

const SHAKE_MS = 500;
const LIFT_MS = 800;
const OPEN_MS = 300;
const WELCOMES_FADE_MS = 500;

const wait = (milliseconds: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, milliseconds));

/**
 * Wires the closed suitcase: the first tap runs `onFirstTap` synchronously, then the
 * suitcase shakes, fades out and the scene lifts open. `start` resolves when the
 * rails have entered and the welcome bubbles are removed. Further taps are ignored.
 */
export function createIntro(deps: {
  closed: HTMLElement;
  stage: HTMLElement;
  frame: HTMLElement;
  scene: SceneView;
  onFirstTap: () => void;
}): { start(): Promise<void> } {
  const { closed, stage, frame, scene, onFirstTap } = deps;

  async function play(): Promise<void> {
    closed.classList.add('kw-shake');
    await wait(SHAKE_MS);
    closed.classList.add('kw-gone');
    stage.classList.add('kw-lifted');
    await wait(LIFT_MS);
    stage.classList.add('kw-settled');
    await scene.revealProps();
    await wait(OPEN_MS);
    frame.classList.add('kw-opened');
    await wait(WELCOMES_FADE_MS);
    frame.querySelector('.kw-welcomes')?.remove();
  }

  return {
    start() {
      return new Promise<void>((resolve) => {
        closed.addEventListener(
          'click',
          () => {
            onFirstTap();
            void play().then(resolve);
          },
          { once: true },
        );
      });
    },
  };
}
