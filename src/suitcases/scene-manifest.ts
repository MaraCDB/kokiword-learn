import { isSceneAnimalId } from '../content/characters';
import type { Box } from '../scene/box';
import type { LayerRole, SceneLayer, SceneManifest } from '../scene/manifest';

const LAYER_ROLES: readonly LayerRole[] = ['backdrop', 'ground', 'suitcase', 'prop', 'animal', 'front'];

interface SceneManifestJson {
  canvas: number;
  windows: { lid: Box; base: Box };
  masks: { lid: string; base: string };
  layers: readonly {
    id: string;
    order: number;
    role: string;
    file: string;
    box: Box;
    depth: number;
    maxShift: number | null;
    animal?: string;
  }[];
}

function isLayerRole(value: string): value is LayerRole {
  return LAYER_ROLES.some((role) => role === value);
}

function toSceneLayer({ role, animal, ...layer }: SceneManifestJson['layers'][number]): SceneLayer {
  if (!isLayerRole(role)) {
    throw new Error(`Unknown layer role ${role}`);
  }
  if (animal === undefined) {
    return { ...layer, role };
  }
  if (!isSceneAnimalId(animal)) {
    throw new Error(`Unknown animal ${animal}`);
  }
  return { ...layer, role, animal };
}

/** Turns the JSON of a scene into a typed manifest, rejecting an unsupported canvas, role or animal. */
export function toSceneManifest(json: SceneManifestJson): SceneManifest {
  if (json.canvas !== 1024) {
    throw new Error(`Unsupported scene canvas ${json.canvas}`);
  }
  return { ...json, canvas: 1024, layers: json.layers.map(toSceneLayer) };
}
