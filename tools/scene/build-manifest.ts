import { readdir, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { ANIMAL_IDS, type AnimalId } from '../../src/content/animals';
import animalCrops from '../../src/scene/animal-crops.json' with { type: 'json' };
import type { Box } from '../../src/scene/box';
import type { SceneLayer, SceneManifest } from '../../src/scene/manifest';
import windowsTeatro from '../../src/scene/windows-teatro.json' with { type: 'json' };
import windows from '../../src/scene/windows.json' with { type: 'json' };
import { alphaBounds } from '../images/keying';
import { fromRgba, readRgba, writeImage } from '../images/sharp-io';
import { depthFor, maxShiftFor, parseLayerFileName, placeAnimal, roleForName, staleSceneOutputs } from './layers';

const CANVAS_SIZE = 1024;
const WEBP_QUALITY = 85;
const BOX_DECIMALS = 100;

interface SuitcaseTarget {
  windows: SceneManifest['windows'];
  masks: SceneManifest['masks'];
  filePrefix: string;
  output: string;
  manifestFile: string;
  needsAnimals: boolean;
}

const TARGETS: Record<string, SuitcaseTarget> = {
  parco: {
    windows,
    masks: { lid: 'scene/window-lid.png', base: 'scene/window-base.png' },
    filePrefix: 'scene/',
    output: resolve('public/assets/scene'),
    manifestFile: resolve('src/scene/parco.json'),
    needsAnimals: true,
  },
  teatro: {
    windows: windowsTeatro,
    masks: { lid: 'scene/teatro/window-lid.png', base: 'scene/teatro/window-base.png' },
    filePrefix: 'scene/teatro/',
    output: resolve('public/assets/scene/teatro'),
    manifestFile: resolve('src/scene/teatro.json'),
    needsAnimals: false,
  },
};

const USAGE = 'Usage: npm run scene:build -- <layers folder> [--suitcase parco|teatro]';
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

  if (animal && !target.needsAnimals) throw new Error(`${fileName} is an animal layer, not allowed for ${suitcaseName}`);
  if (animal) {
    const { crop, still } = animalCrops[animal];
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

const presentAnimals = new Set<AnimalId>(layers.flatMap((layer) => (layer.animal ? [layer.animal] : [])));
const missingAnimals = ANIMAL_IDS.filter((id) => !presentAnimals.has(id));
if (target.needsAnimals && missingAnimals.length > 0) throw new Error(`Missing animal layers: ${missingAnimals.join(', ')}`);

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
