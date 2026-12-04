import { readdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Box } from '../../src/scene/box';
import {
  clearMasked,
  extendBeyondMask,
  paintedWindowMask,
  type PaintedWindowLimits,
} from '../images/painted-window-keying';
import { fromRgba, readRgba, writeImage } from '../images/sharp-io';
import { measureWindows, writeWindowMasks } from '../images/suitcase-windows';
import { layerFileName, overscanWindow } from './canvas-layers';
import { parseLayerFileName } from './layers';

const OUTPUT_FOLDER = resolve('assets-src/teatro');
const MASK_FOLDER = resolve('public/assets/scene/teatro');
const WINDOWS_FILE = resolve('src/scene/windows-teatro.json');
const SUITCASE_OPTION = '--suitcase';
const LAYER_NAMES = ['fondale', 'palco', 'valigia'];
const LID_SAMPLE: Box = { left: 170, top: 175, width: 700, height: 345 };
const BASE_SAMPLE: Box = { left: 200, top: 585, width: 640, height: 110 };
const KEYING_LIMITS: PaintedWindowLimits = { colourBitsDropped: 3, minColourCount: 20, bridgeRadius: 6 };
const OVERSCAN_FACTOR = 1.06;

const suitcaseOptionAt = process.argv.indexOf(SUITCASE_OPTION);
const openSuitcaseFile = suitcaseOptionAt < 0 ? undefined : process.argv[suitcaseOptionAt + 1];
if (!openSuitcaseFile) throw new Error('Usage: npm run scene:teatro -- --suitcase <painted open suitcase png>');

const layerFile = (name: string) => resolve(OUTPUT_FOLDER, layerFileName(LAYER_NAMES.indexOf(name) + 1, name));

for (const file of await readdir(OUTPUT_FOLDER).catch(() => [])) {
  if (parseLayerFileName(file)) await rm(resolve(OUTPUT_FOLDER, file));
}

const suitcase = await readRgba(resolve(openSuitcaseFile));
const lidMask = paintedWindowMask(suitcase, LID_SAMPLE, KEYING_LIMITS);
const baseMask = paintedWindowMask(suitcase, BASE_SAMPLE, KEYING_LIMITS);
const lidPainting = extendBeyondMask(suitcase, lidMask);
const basePainting = extendBeyondMask(suitcase, baseMask);
clearMasked(suitcase, [lidMask, baseMask]);
await writeImage(fromRgba(suitcase).png(), layerFile('valigia'));

const windows = await measureWindows(layerFile('valigia'));
await writeWindowMasks(layerFile('valigia'), windows, MASK_FOLDER);
await writeFile(WINDOWS_FILE, `${JSON.stringify(windows, null, 2)}\n`);

await overscanWindow(fromRgba(lidPainting), windows.lid, OVERSCAN_FACTOR, layerFile('fondale'));
await overscanWindow(fromRgba(basePainting), windows.base, OVERSCAN_FACTOR, layerFile('palco'));
