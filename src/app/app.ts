import type { AudioPlayer } from '../audio/player';
import { ANIMAL_IDS, isAnimalId } from '../content/animals';
import animalCrops from '../scene/animal-crops.json';
import parcoJson from '../scene/parco.json';
import type { SceneLayer, SceneManifest } from '../scene/manifest';
import { createSceneView, type SceneCast } from '../scene/view';
import '../scene/scene.css';
import './app.css';
import { createController } from './controller';
import { requestLandscape } from './device';
import { createIntro } from './intro';
import { createLayout } from './layout';

const PARCO_CAST: SceneCast = {
  characters: ANIMAL_IDS,
  stillFile: (character) => `animals/${character}.webp`,
  crop(character) {
    if (!isAnimalId(character)) {
      throw new Error(`No crop for ${character}`);
    }
    return animalCrops[character];
  },
  placement: { kind: 'fixed' },
};

function loadManifest(): SceneManifest {
  if (parcoJson.canvas !== 1024) {
    throw new Error(`Unsupported scene canvas ${parcoJson.canvas}`);
  }
  return { ...parcoJson, canvas: 1024, layers: parcoJson.layers as SceneLayer[] };
}

/** Builds the whole game inside the given root and starts waiting for the first tap on the suitcase. */
export function mountApp(root: HTMLElement, audio: AudioPlayer): void {
  root.classList.add('kw-app');
  const scene = createSceneView(loadManifest(), import.meta.env.BASE_URL, PARCO_CAST);
  const layout = createLayout(root, scene.element, (event) => controller.handle(event));
  const controller = createController({ scene, audio, rails: layout.rails });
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
