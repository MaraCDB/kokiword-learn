import { resolve } from 'node:path';
import type { Box } from '../../src/scene/box';
import { enclosedHoles, floodFromEdges } from './holes';
import { fromRgba, readRgba, writeImage, type RawImage } from './sharp-io';

const WINDOW_COUNT = 2;

export interface SuitcaseWindows {
  lid: Box;
  base: Box;
}

const isTransparentAt = (image: RawImage, pixel: number) => image.rgba[pixel * 4 + 3] === 0;

/**
 * Boxes of the two largest enclosed transparent holes of an open suitcase image, lid on top and base below.
 * The image must have its windows fully transparent (alpha 0).
 */
export async function measureWindows(openSuitcaseFile: string): Promise<SuitcaseWindows> {
  const suitcase = await readRgba(openSuitcaseFile);
  const windows = enclosedHoles(suitcase.rgba, suitcase.width, suitcase.height)
    .sort((a, b) => b.width * b.height - a.width * a.height)
    .slice(0, WINDOW_COUNT)
    .sort((a, b) => a.top - b.top);
  if (windows.length < WINDOW_COUNT) throw new Error(`Expected ${WINDOW_COUNT} windows, found ${windows.length}`);
  const [lid, base] = windows;
  return { lid, base };
}

/**
 * Writes `window-lid.png` and `window-base.png` to `outputFolder`: opaque where the suitcase is transparent
 * inside the window box and not reachable from the image border, transparent elsewhere.
 */
export async function writeWindowMasks(
  openSuitcaseFile: string,
  windows: SuitcaseWindows,
  outputFolder: string,
): Promise<void> {
  const suitcase = await readRgba(openSuitcaseFile);
  const outside = floodFromEdges(suitcase.width, suitcase.height, (pixel) => isTransparentAt(suitcase, pixel));

  async function writeMask(box: Box, fileName: string): Promise<void> {
    const mask = new Uint8Array(suitcase.width * suitcase.height * 4);
    for (let y = box.top; y < box.top + box.height; y++) {
      for (let x = box.left; x < box.left + box.width; x++) {
        const pixel = y * suitcase.width + x;
        if (isTransparentAt(suitcase, pixel) && !outside[pixel]) mask.fill(255, pixel * 4, pixel * 4 + 4);
      }
    }
    await writeImage(
      fromRgba({ rgba: mask, width: suitcase.width, height: suitcase.height }).png(),
      resolve(outputFolder, fileName),
    );
  }

  await writeMask(windows.lid, 'window-lid.png');
  await writeMask(windows.base, 'window-base.png');
}
