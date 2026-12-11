import { resolve } from 'node:path';
import sharp from 'sharp';
import { ANIMAL_IDS, ANIMAL_SOURCE_NAMES, type AnimalId } from '../../src/content/animals';
import {
  FOREST_ANIMAL_IDS,
  FOREST_ANIMAL_SOURCE_NAMES,
  isForestAnimalId,
  type ForestAnimalId,
} from '../../src/content/forest-animals';
import { SEA_ANIMAL_IDS, SEA_ANIMAL_SOURCE_NAMES, type SeaAnimalId } from '../../src/content/sea-animals';
import type { Box } from '../../src/scene/box';
import windows from '../../src/scene/windows.json' with { type: 'json' };
import { kokiPath, writeImage } from '../images/sharp-io';

export const CANVAS_SIZE = 1024;
const WINDOW_BLEED_PX = 24;
const ANIMAL_HEIGHT_FRACTION = 0.15;
const PAW_LINE_FRACTION = 0.85;
const BACK_HEIGHT_FRACTION = 0.88;
const BACK_PAW_LINE_FRACTION = 0.42;
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };

export const ANIMAL_HEIGHT = Math.round(CANVAS_SIZE * ANIMAL_HEIGHT_FRACTION);
export const PAW_LINE = Math.round(windows.base.top + windows.base.height * PAW_LINE_FRACTION);
export const BACK_ANIMAL_HEIGHT = Math.round(ANIMAL_HEIGHT * BACK_HEIGHT_FRACTION);
export const BACK_PAW_LINE = Math.round(windows.base.top + windows.base.height * BACK_PAW_LINE_FRACTION);

export type AnimalRow = 'front' | 'back';

/**
 * Animal height and paw line of each row on `base`: front paws at 85% of the base height, back paws at 42%.
 */
export function rowLayoutFor(base: Box): Record<AnimalRow, { height: number; pawLine: number }> {
  return {
    front: { height: ANIMAL_HEIGHT, pawLine: Math.round(base.top + base.height * PAW_LINE_FRACTION) },
    back: { height: BACK_ANIMAL_HEIGHT, pawLine: Math.round(base.top + base.height * BACK_PAW_LINE_FRACTION) },
  };
}

/**
 * Transparent square canvas the size of the scene.
 */
export const blankCanvas = () =>
  sharp({ create: { width: CANVAS_SIZE, height: CANVAS_SIZE, channels: 4, background: TRANSPARENT } });

/**
 * Writes `layer` onto a blank scene canvas at the given position.
 */
export async function placeOnCanvas(layer: Buffer, left: number, top: number, file: string): Promise<void> {
  await writeImage(blankCanvas().composite([{ input: layer, left, top }]).png(), file);
}

/**
 * Resizes `source` to cover `window` plus the bleed on every side and writes it as a canvas layer.
 */
export async function coverWindow(source: sharp.Sharp, window: Box, file: string): Promise<void> {
  const covered = await source
    .resize(window.width + 2 * WINDOW_BLEED_PX, window.height + 2 * WINDOW_BLEED_PX, { fit: 'cover' })
    .png()
    .toBuffer();
  await placeOnCanvas(covered, window.left - WINDOW_BLEED_PX, window.top - WINDOW_BLEED_PX, file);
}

/**
 * `window` scaled by `factor` around its centre, in whole pixels.
 */
export function overscanBox(window: Box, factor: number): Box {
  const width = Math.round(window.width * factor);
  const height = Math.round(window.height * factor);
  return {
    left: Math.round(window.left + (window.width - width) / 2),
    top: Math.round(window.top + (window.height - height) / 2),
    width,
    height,
  };
}

/**
 * Cuts `window` out of `painting`, scales it by `factor` around the window centre and writes it as a canvas layer,
 * so the painting can slide inside the window without showing its edge.
 */
export async function overscanWindow(painting: sharp.Sharp, window: Box, factor: number, file: string): Promise<void> {
  const box = overscanBox(window, factor);
  const scaled = await painting.extract(window).resize(box.width, box.height, { fit: 'fill' }).png().toBuffer();
  await placeOnCanvas(scaled, box.left, box.top, file);
}

/**
 * Top-left canvas position of the animal at `index`: centred in its slot among `slotCount` even slots across `base`
 * (the park base by default), paws on the paw line of its row.
 */
export function animalPosition(
  index: number,
  animalWidth: number,
  row: AnimalRow = 'front',
  base: Box = windows.base,
  slotCount: number = ANIMAL_IDS.length,
): { left: number; top: number } {
  const slotWidth = base.width / slotCount;
  const { height, pawLine } = rowLayoutFor(base)[row];
  return {
    left: Math.round(base.left + slotWidth * (index + 0.5) - animalWidth / 2),
    top: pawLine - height,
  };
}

/**
 * Depth row of the animal at `index` in its suitcase's animal list: even indexes stand in front, odd indexes further back.
 */
export function animalRowAt(index: number): AnimalRow {
  return index % 2 === 0 ? 'front' : 'back';
}

/**
 * File name `NN_name.png` for the 1-based `position` in the stacking order.
 */
export function layerFileName(position: number, name: string): string {
  return `${String(position).padStart(2, '0')}_${name}.png`;
}

/**
 * Writes the layer of one animal at its slot and row, and returns the canvas box it covers.
 */
export async function writeAnimalLayer(animalId: AnimalId, row: AnimalRow, file: string): Promise<Box> {
  return writeCutOutLayer(
    kokiPath('animali', 'ritagli', `${ANIMAL_SOURCE_NAMES[animalId]}.png`),
    ANIMAL_IDS.indexOf(animalId),
    row,
    file,
  );
}

/**
 * Writes the layer of one forest or sea animal at its slot and row on `base`, among the animals of its own suitcase,
 * and returns the canvas box it covers.
 */
export async function writeCutOutAnimalLayer(
  animalId: ForestAnimalId | SeaAnimalId,
  row: AnimalRow,
  file: string,
  base: Box,
): Promise<Box> {
  const { slotIndex, slotCount } = cutOutAnimalSlot(animalId);
  return writeCutOutLayer(cutOutAnimalFile(animalId), slotIndex, row, file, base, slotCount);
}

/**
 * Cut-out of a forest or sea animal resized to `height`, with its resulting width.
 */
export async function cutOutAnimal(animalId: ForestAnimalId | SeaAnimalId, height: number): Promise<{ data: Buffer; width: number }> {
  const { data, info } = await sharp(cutOutAnimalFile(animalId)).resize({ height }).png().toBuffer({ resolveWithObject: true });
  return { data, width: info.width };
}

/**
 * Path of the cut-out of a forest animal (`animali/bosco/ritagli`) or a sea animal (`animali/mare/ritagli`).
 */
export function cutOutAnimalFile(animalId: ForestAnimalId | SeaAnimalId): string {
  if (isForestAnimalId(animalId)) {
    return kokiPath('animali', 'bosco', 'ritagli', `${FOREST_ANIMAL_SOURCE_NAMES[animalId]}.png`);
  }
  return kokiPath('animali', 'mare', 'ritagli', `${SEA_ANIMAL_SOURCE_NAMES[animalId]}.png`);
}

function cutOutAnimalSlot(animalId: ForestAnimalId | SeaAnimalId): { slotIndex: number; slotCount: number } {
  if (isForestAnimalId(animalId)) {
    return { slotIndex: FOREST_ANIMAL_IDS.indexOf(animalId), slotCount: FOREST_ANIMAL_IDS.length };
  }
  return { slotIndex: SEA_ANIMAL_IDS.indexOf(animalId), slotCount: SEA_ANIMAL_IDS.length };
}

async function writeCutOutLayer(
  cutOutFile: string,
  slotIndex: number,
  row: AnimalRow,
  file: string,
  base: Box = windows.base,
  slotCount: number = ANIMAL_IDS.length,
): Promise<Box> {
  const { data: animal, info } = await sharp(cutOutFile)
    .resize({ height: rowLayoutFor(base)[row].height })
    .png()
    .toBuffer({ resolveWithObject: true });
  const { left, top } = animalPosition(slotIndex, info.width, row, base, slotCount);
  await placeOnCanvas(animal, left, top, file);
  return { left, top, width: info.width, height: info.height };
}

/**
 * Writes one `NN_<source name>.png` layer per animal, all in the front row, in `ANIMAL_IDS` order, numbered from `firstOrder`.
 */
export async function writeAnimalLayers(outputFolder: string, firstOrder: number): Promise<void> {
  for (const [index, animalId] of ANIMAL_IDS.entries()) {
    const fileName = layerFileName(firstOrder + index, ANIMAL_SOURCE_NAMES[animalId]);
    await writeAnimalLayer(animalId, 'front', resolve(outputFolder, fileName));
  }
}
