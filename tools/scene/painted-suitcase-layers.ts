import { readdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Box } from '../../src/scene/box';
import {
  clearMasked,
  extendBeyondMask,
  growIntoRemnants,
  paintedWindowMask,
  type PaintedWindowLimits,
} from '../images/painted-window-keying';
import { fromRgba, readRgba, writeImage } from '../images/sharp-io';
import { measureWindows, writeWindowMasks, type SuitcaseWindows } from '../images/suitcase-windows';
import { overscanWindow } from './canvas-layers';
import { parseLayerFileName } from './layers';

const SUITCASE_OPTION = '--suitcase';

export interface EdgeRemnants {
  boxes: Box[];
  isRemnant(red: number, green: number, blue: number): boolean;
  closeRadius: number;
}

export interface PaintedSuitcaseKeying {
  lidSample: Box;
  baseSample: Box;
  limits: PaintedWindowLimits;
  overscanFactor: number;
  edgeRemnants?: EdgeRemnants;
}

export interface PaintedSuitcaseOutputs {
  backdropFile: string;
  groundFile: string;
  suitcaseFile: string;
  maskFolder: string;
  windowsFile: string;
}

/**
 * Path given after `--suitcase` on the command line; throws `usage` when it is missing.
 */
export function openSuitcaseArgument(usage: string): string {
  const suitcaseOptionAt = process.argv.indexOf(SUITCASE_OPTION);
  const openSuitcaseFile = suitcaseOptionAt < 0 ? undefined : process.argv[suitcaseOptionAt + 1];
  if (!openSuitcaseFile) throw new Error(usage);
  return openSuitcaseFile;
}

/**
 * Deletes the `NN_name.png` layer files of `folder`, leaving any other file alone.
 */
export async function removeLayerFiles(folder: string): Promise<void> {
  for (const file of await readdir(folder).catch(() => [])) {
    if (parseLayerFileName(file)) await rm(resolve(folder, file));
  }
}

/**
 * Keys the painted lid and base interiors out of an open suitcase, writes the suitcase with empty windows,
 * its window masks and boxes, then the two interiors overscanned around their windows as backdrop and ground.
 * With `edgeRemnants`, each window also takes in the painting bits left on its edges inside the given boxes.
 */
export async function writePaintedSuitcaseLayers(
  openSuitcaseFile: string,
  keying: PaintedSuitcaseKeying,
  outputs: PaintedSuitcaseOutputs,
): Promise<SuitcaseWindows> {
  const suitcase = await readRgba(resolve(openSuitcaseFile));
  const withRemnants = (mask: Uint8Array) =>
    keying.edgeRemnants
      ? growIntoRemnants(
          suitcase,
          mask,
          keying.edgeRemnants.boxes,
          keying.edgeRemnants.isRemnant,
          keying.edgeRemnants.closeRadius,
        )
      : mask;
  const lidMask = withRemnants(paintedWindowMask(suitcase, keying.lidSample, keying.limits));
  const baseMask = withRemnants(paintedWindowMask(suitcase, keying.baseSample, keying.limits));
  const lidPainting = extendBeyondMask(suitcase, lidMask);
  const basePainting = extendBeyondMask(suitcase, baseMask);
  clearMasked(suitcase, [lidMask, baseMask]);
  await writeImage(fromRgba(suitcase).png(), outputs.suitcaseFile);

  const windows = await measureWindows(outputs.suitcaseFile);
  await writeWindowMasks(outputs.suitcaseFile, windows, outputs.maskFolder);
  await writeFile(outputs.windowsFile, `${JSON.stringify(windows, null, 2)}\n`);

  await overscanWindow(fromRgba(lidPainting), windows.lid, keying.overscanFactor, outputs.backdropFile);
  await overscanWindow(fromRgba(basePainting), windows.base, keying.overscanFactor, outputs.groundFile);
  return windows;
}
