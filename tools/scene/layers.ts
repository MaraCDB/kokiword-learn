import { ANIMAL_IDS, ANIMAL_SOURCE_NAMES } from '../../src/content/animals';
import type { SceneAnimalId } from '../../src/content/characters';
import { FOREST_ANIMAL_IDS, FOREST_ANIMAL_SOURCE_NAMES } from '../../src/content/forest-animals';
import { SEA_ANIMAL_IDS, SEA_ANIMAL_SOURCE_NAMES } from '../../src/content/sea-animals';
import type { Box } from '../../src/scene/box';
import type { LayerRole } from '../../src/scene/manifest';

const LAYER_FILE_PATTERN = /^(\d+)_(.+)\.png$/;
const BACK_DEPTH = 0.2;
const FRONT_DEPTH = 1;

const ROLE_BY_NAME: Record<string, LayerRole> = {
  fondale: 'backdrop',
  terreno: 'ground',
  valigia: 'suitcase',
  erba: 'front',
  palco: 'ground',
  alghe: 'front',
};

const ANIMAL_BY_SOURCE_NAME = new Map<string, SceneAnimalId>([
  ...ANIMAL_IDS.map((id): [string, SceneAnimalId] => [ANIMAL_SOURCE_NAMES[id], id]),
  ...FOREST_ANIMAL_IDS.map((id): [string, SceneAnimalId] => [FOREST_ANIMAL_SOURCE_NAMES[id], id]),
  ...SEA_ANIMAL_IDS.map((id): [string, SceneAnimalId] => [SEA_ANIMAL_SOURCE_NAMES[id], id]),
]);

/**
 * Splits a layer file name of the form `NN_name.png` into its stacking order and name, or returns null.
 */
export function parseLayerFileName(fileName: string): { order: number; name: string } | null {
  const match = LAYER_FILE_PATTERN.exec(fileName);
  return match ? { order: Number(match[1]), name: match[2] } : null;
}

/**
 * Maps a layer name to its scene role; animal names also return the animal id.
 */
export function roleForName(name: string): { role: LayerRole; animal?: SceneAnimalId } {
  const animal = ANIMAL_BY_SOURCE_NAME.get(name);
  if (animal) return { role: 'animal', animal };
  return { role: ROLE_BY_NAME[name] ?? 'prop' };
}

/**
 * Throws when an animal layer belongs to an animal the suitcase does not allow, or when one of its animals has no layer.
 */
export function checkAnimalLayers(foundAnimals: readonly SceneAnimalId[], allowedAnimals: readonly SceneAnimalId[]): void {
  const foreignAnimals = foundAnimals.filter((animal) => !allowedAnimals.includes(animal));
  if (foreignAnimals.length > 0) {
    throw new Error(`Animal layers not allowed in this suitcase: ${foreignAnimals.join(', ')}`);
  }
  const missingAnimals = allowedAnimals.filter((animal) => !foundAnimals.includes(animal));
  if (missingAnimals.length > 0) throw new Error(`Missing animal layers: ${missingAnimals.join(', ')}`);
}

/**
 * Canvas box of a whole animal crop, scaled so its still pose lands exactly on the layer box.
 */
export function placeAnimal(layerBox: Box, still: Box, crop: { width: number; height: number }): Box {
  const scale = layerBox.width / still.width;
  return {
    left: layerBox.left - still.left * scale,
    top: layerBox.top - still.top * scale,
    width: crop.width * scale,
    height: crop.height * scale,
  };
}

/**
 * Parallax depth of the layer at `index` out of `count`, from 0.2 at the back to 1 at the front.
 */
export function depthFor(index: number, count: number): number {
  return count < 2 ? FRONT_DEPTH : BACK_DEPTH + ((FRONT_DEPTH - BACK_DEPTH) * index) / (count - 1);
}

/**
 * Smallest margin by which the layer box overflows the window on any side, never below 0.
 */
export function maxShiftFor(layerBox: Box, window: Box): number {
  const margins = [
    window.left - layerBox.left,
    window.top - layerBox.top,
    layerBox.left + layerBox.width - (window.left + window.width),
    layerBox.top + layerBox.height - (window.top + window.height),
  ];
  return Math.max(0, Math.min(...margins));
}

/**
 * Generated scene images (`.webp`) in the output folder that no manifest layer under `prefix` uses any more.
 * Other files, such as the window mask PNGs, are never returned.
 */
export function staleSceneOutputs(existingFiles: readonly string[], manifestFiles: readonly string[], prefix: string): string[] {
  const usedNames = new Set(
    manifestFiles.flatMap((file) =>
      file.startsWith(prefix) ? [file.slice(prefix.length).toLowerCase()] : [],
    ),
  );
  return existingFiles.filter((fileName) => {
    const lowerName = fileName.toLowerCase();
    return lowerName.endsWith('.webp') && !usedNames.has(lowerName);
  });
}
