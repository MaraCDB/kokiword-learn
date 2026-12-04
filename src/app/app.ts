import type { AudioPlayer } from '../audio/player';
import { createSceneView } from '../scene/view';
import { SUITCASES } from '../suitcases';
import '../scene/scene.css';
import './app.css';
import { createController } from './controller';
import { requestLandscape } from './device';
import { createIntro } from './intro';
import { createLayout } from './layout';

function loadParco() {
  const parco = SUITCASES.find((suitcase) => suitcase.id === 'parco');
  if (!parco) {
    throw new Error('The parco suitcase is missing');
  }
  return parco;
}

/** Builds the whole game inside the given root and starts waiting for the first tap on the suitcase. */
export function mountApp(root: HTMLElement, audio: AudioPlayer): void {
  root.classList.add('kw-app');
  const content = loadParco();
  const scene = createSceneView(content.manifest, import.meta.env.BASE_URL, content.cast);
  const layout = createLayout(
    root,
    scene.element,
    content,
    (event) => controller.handle(event),
    () => {},
  );
  const controller = createController({
    scene,
    audio,
    rails: layout.rails,
    content,
    language: 'it',
    onLanguage: () => {},
  });
  scene.onCharacterTap((character) => controller.handle({ type: 'tapCharacter', character }));
  void createIntro({
    closed: layout.closed,
    stage: layout.stage,
    frame: layout.frame,
    scene,
    onFirstTap: () => {
      audio.unlock();
      void requestLandscape(document, screen);
    },
  }).start();
}
