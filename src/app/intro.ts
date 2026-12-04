import type { SceneView } from '../scene/view';

const SHAKE_MS = 500;
const LIFT_MS = 800;
const OPEN_MS = 300;

const wait = (milliseconds: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, milliseconds));

/**
 * Wires the closed suitcase of a session: `play` shakes it, fades it out and lifts the scene open.
 * It resolves once the rails have entered. Every call plays the whole opening.
 */
export function createIntro(deps: {
  closed: HTMLElement;
  stage: HTMLElement;
  frame: HTMLElement;
  scene: Pick<SceneView, 'revealProps'>;
}): { play(): Promise<void> } {
  const { closed, stage, frame, scene } = deps;

  return {
    async play() {
      closed.classList.add('kw-shake');
      await wait(SHAKE_MS);
      closed.classList.add('kw-gone');
      stage.classList.add('kw-lifted');
      await wait(LIFT_MS);
      stage.classList.add('kw-settled');
      await scene.revealProps();
      await wait(OPEN_MS);
      frame.classList.add('kw-opened');
    },
  };
}
