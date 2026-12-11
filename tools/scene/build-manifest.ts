import { readdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { ANIMAL_IDS, isAnimalId } from '../../src/content/animals';
import type { SceneAnimalId } from '../../src/content/characters';
import { FOREST_ANIMAL_IDS, isForestAnimalId } from '../../src/content/forest-animals';
import { SEA_ANIMAL_IDS, isSeaAnimalId } from '../../src/content/sea-animals';
import animalCrops from '../../src/scene/animal-crops.json' with { type: 'json' };
import type { Box } from '../../src/scene/box';
import forestAnimalCrops from '../../src/scene/forest-animal-crops.json' with { type: 'json' };
import type { AnimalCrop } from '../../src/scene/label';
import type { SceneLayer, SceneManifest } from '../../src/scene/manifest';
import seaAnimalCrops from '../../src/scene/sea-animal-crops.json' with { type: 'json' };
import windowsBosco from '../../src/scene/windows-bosco.json' with { type: 'json' };
import windowsMare from '../../src/scene/windows-mare.json' with { type: 'json' };
import windowsTeatro from '../../src/scene/windows-teatro.json' with { type: 'json' };
import windows from '../../src/scene/windows.json' with { type: 'json' };
import { alphaBounds } from '../images/keying';
import { fromRgba, readRgba, writeImage } from '../images/sharp-io';
import {
  checkAnimalLayers,
  depthFor,
  maxShiftFor,
  parseLayerFileName,
  placeAnimal,
  roleForName,
  staleSceneOutputs,
} from './layers';

const CANVAS_SIZE = 1024;
const WEBP_QUALITY = 85;
const BOX_DECIMALS = 100;

interface SuitcaseTarget {
  windows: SceneManifest['windows'];
  masks: SceneManifest['masks'];
  filePrefix: string;
  output: string;
  manifestFile: string;
  animals: readonly SceneAnimalId[];
  crop(animal: SceneAnimalId): AnimalCrop;
}

function cropOf<Id extends SceneAnimalId>(
  crops: Record<Id, AnimalCrop>,
  isOwnAnimal: (animal: string) => animal is Id,
): (animal: SceneAnimalId) => AnimalCrop {
  return (animal) => {
    if (!isOwnAnimal(animal)) throw new Error(`No crop for ${animal} in this suitcase`);
    return crops[animal];
  };
}

function noCrop(animal: SceneAnimalId): AnimalCrop {
  throw new Error(`No crop for ${animal} in this suitcase`);
}

const TARGETS: Record<string, SuitcaseTarget> = {
  parco: {
    windows,
    masks: { lid: 'scene/window-lid.png', base: 'scene/window-base.png' },
    filePrefix: 'scene/',
    output: resolve('public/assets/scene'),
    manifestFile: resolve('src/scene/parco.json'),
    animals: ANIMAL_IDS,
    crop: cropOf(animalCrops, isAnimalId),
  },
  teatro: {
    windows: windowsTeatro,
    masks: { lid: 'scene/teatro/window-lid.png', base: 'scene/teatro/window-base.png' },
    filePrefix: 'scene/teatro/',
    output: resolve('public/assets/scene/teatro'),
    manifestFile: resolve('src/scene/teatro.json'),
    animals: [],
    crop: noCrop,
  },
  bosco: {
    windows: windowsBosco,
    masks: { lid: 'scene/bosco/window-lid.png', base: 'scene/bosco/window-base.png' },
    filePrefix: 'scene/bosco/',
    output: resolve('public/assets/scene/bosco'),
    manifestFile: resolve('src/scene/bosco.json'),
    animals: FOREST_ANIMAL_IDS,
    crop: cropOf(forestAnimalCrops, isForestAnimalId),
  },
  mare: {
    windows: windowsMare,
    masks: { lid: 'scene/mare/window-lid.png', base: 'scene/mare/window-base.png' },
    filePrefix: 'scene/mare/',
    output: resolve('public/assets/scene/mare'),
    manifestFile: resolve('src/scene/mare.json'),
    animals: SEA_ANIMAL_IDS,
    crop: cropOf(seaAnimalCrops, isSeaAnimalId),
  },
};

const USAGE = 'Usage: npm run scene:build -- <layers folder> [--suitcase parco|teatro|bosco|mare]';
const [layersFolder, ...options] = process.argv.slice(2);
if (!layersFolder) throw new Error(USAGE);
if (options.length > 0 && options[0] !== '--suitcase') throw new Error(USAGE);
const suitcaseName = options[0] === '--suitcase' ? options[1] : 'parco';
if (!suitcaseName || !Object.hasOwn(TARGETS, suitcaseName)) throw new Error(USAGE);
const target = TARGETS[suitcaseName];

const roundBox = (box: Box): Box => ({
  left: Math.round(box.left * BOX_DECIMALS) / BOX_DECIMALS,
  top: Math.round(box.top * BOX_DECIMALS) / BOX_DECIMALS,
  width: Math.round(box.width * BOX_DECIMALS) / BOX_DECIMALS,
  height: Math.round(box.height * BOX_DECIMALS) / BOX_DECIMALS,
});

const pngNames = (await readdir(layersFolder)).filter((fileName) => fileName.toLowerCase().endsWith('.png'));
const parsedFiles = pngNames
  .map((fileName) => ({ fileName, parsed: parseLayerFileName(fileName) }))
  .sort((a, b) => (a.parsed?.order ?? 0) - (b.parsed?.order ?? 0) || a.fileName.localeCompare(b.fileName));
const invalidFile = parsedFiles.find((entry) => !entry.parsed);
if (invalidFile) throw new Error(`Layer file name does not follow NN_name.png: ${invalidFile.fileName}`);
checkAnimalLayers(
  parsedFiles.flatMap(({ parsed }) => roleForName(parsed!.name).animal ?? []),
  target.animals,
);

const layers: SceneLayer[] = [];
const lastOrder = parsedFiles.at(-1)?.parsed?.order ?? 0;
for (const { fileName, parsed } of parsedFiles) {
  const { order, name } = parsed!;
  const image = await readRgba(join(layersFolder, fileName));
  if (image.width !== CANVAS_SIZE || image.height !== CANVAS_SIZE) {
    throw new Error(`${fileName} is ${image.width}x${image.height}, expected ${CANVAS_SIZE}x${CANVAS_SIZE}`);
  }
  const bounds = alphaBounds(image.rgba, image.width, image.height);
  if (!bounds) throw new Error(`${fileName} is fully transparent`);
  const { role, animal } = roleForName(name);
  const depth = Math.round(depthFor(order - 1, lastOrder) * BOX_DECIMALS) / BOX_DECIMALS;

  if (animal) {
    const { crop, still } = target.crop(animal);
    layers.push({
      id: animal,
      order,
      role,
      file: `animals/${animal}.webp`,
      box: roundBox(placeAnimal(bounds, still, crop)),
      depth,
      maxShift: null,
      animal,
    });
    continue;
  }

  await writeImage(fromRgba(image).extract(bounds).webp({ quality: WEBP_QUALITY }), join(target.output, `${name}.webp`));
  const window = role === 'backdrop' ? target.windows.lid : role === 'ground' ? target.windows.base : null;
  layers.push({
    id: name,
    order,
    role,
    file: `${target.filePrefix}${name}.webp`,
    box: bounds,
    depth,
    maxShift: window ? maxShiftFor(bounds, window) : null,
  });
}

const manifest: SceneManifest = { canvas: CANVAS_SIZE, windows: target.windows, masks: target.masks, layers };
await writeFile(target.manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Wrote ${target.manifestFile} (${layers.length} layers)`);

const staleOutputs = staleSceneOutputs(
  await readdir(target.output),
  layers.map((layer) => layer.file),
  target.filePrefix,
);
for (const fileName of staleOutputs) {
  await rm(join(target.output, fileName));
  console.log(`Removed stale ${join(target.output, fileName)}`);
}
