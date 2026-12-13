import type { AudioPlayer } from '../audio/player';
import type { LanguageCode } from '../content/languages';
import { createSceneView } from '../scene/view';
import type { SuitcaseContent } from '../suitcases/types';
import '../scene/scene.css';
import { createController } from './controller';
import type { HintMemory } from './hint-memory';
import { createIntro } from './intro';
import { createLayout } from './layout';

/**
 * Opens one suitcase inside the root: builds its scene, layout, controller and intro, appends the
 * frame and plays the opening. `opened` resolves when the opening is over. `close` stops the sound,
 * releases the scene and removes the frame, also in the middle of the opening.
 */
export function openSuitcase(
  root: HTMLElement,
  content: SuitcaseContent,
  deps: {
    audio: AudioPlayer;
    assetBase: string;
    language: LanguageCode;
    onLanguage(code: LanguageCode): void;
    onHome(): void;
    hint: HintMemory;
  },
): { close(): void; opened: Promise<void> } {
  const { audio, assetBase, language, onLanguage, onHome, hint } = deps;
  const scene = createSceneView(content.manifest, assetBase, content.cast);
  const layout = createLayout(root, scene.element, content, (event) => controller.handle(event), onHome);
  const controller = createController({ scene, audio, rails: layout.rails, content, language, onLanguage, hint });
  scene.onCharacterTap((character) => controller.handle({ type: 'tapCharacter', character }));
  const opened = createIntro({ closed: layout.closed, stage: layout.stage, frame: layout.frame, scene }).play();

  return {
    opened,
    close() {
      controller.dispose();
      scene.dispose();
      layout.frame.remove();
    },
  };
}
