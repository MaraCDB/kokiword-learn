import { resolve } from 'node:path';
import sharp from 'sharp';
import { ANIMAL_IDS, ANIMAL_SOURCE_NAMES } from '../../src/content/animals';
import type { Box } from '../../src/scene/box';
import windows from '../../src/scene/windows.json' with { type: 'json' };
import { kokiPath, writeImage } from '../images/sharp-io';

export const CANVAS_SIZE = 1024;
const WINDOW_BLEED_PX = 24;
const ANIMAL_HEIGHT_FRACTION = 0.15;
const PAW_LINE_FRACTION = 0.85;
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };

export const ANIMAL_HEIGHT = Math.round(CANVAS_SIZE * ANIMAL_HEIGHT_FRACTION);
export const PAW_LINE = Math.round(windows.base.top + windows.base.height * PAW_LINE_FRACTION);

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
 * Top-left canvas position of the animal at `index`: centred in its even slot across the base, paws on the paw line.
 */
export function animalPosition(index: number, animalWidth: number): { left: number; top: number } {
  const slotWidth = windows.base.width / ANIMAL_IDS.length;
  return {
    left: Math.round(windows.base.left + slotWidth * (index + 0.5) - animalWidth / 2),
    top: PAW_LINE - ANIMAL_HEIGHT,
  };
}

/**
 * Writes one `NN_<source name>.png` layer per animal, in `ANIMAL_IDS` order, numbered from `firstOrder`.
 */
export async function writeAnimalLayers(outputFolder: string, firstOrder: number): Promise<void> {
  for (const [index, animalId] of ANIMAL_IDS.entries()) {
    const sourceName = ANIMAL_SOURCE_NAMES[animalId];
    const { data: animal, info } = await sharp(kokiPath('animali', 'ritagli', `${sourceName}.png`))
      .resize({ height: ANIMAL_HEIGHT })
      .png()
      .toBuffer({ resolveWithObject: true });
    const { left, top } = animalPosition(index, info.width);
    const order = String(firstOrder + index).padStart(2, '0');
    await placeOnCanvas(animal, left, top, resolve(outputFolder, `${order}_${sourceName}.png`));
  }
}
