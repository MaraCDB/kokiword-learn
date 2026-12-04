import { readdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import type { Box } from '../../src/scene/box';
import windows from '../../src/scene/windows-teatro.json' with { type: 'json' };
import { kokiPath, writeImage } from '../images/sharp-io';
import { coverWindow, layerFileName, placeOnCanvas } from './canvas-layers';
import { curtainMask } from './curtain-keying';
import { parseLayerFileName } from './layers';

const OUTPUT_FOLDER = resolve('assets-src/teatro');
const SOURCE_FOLDER = ['Ambienti', 'Teatro numeri'];
const STAGE_PICTURE = 'Teatro.jpg';
const FLOOR_PICTURE = 'pavimento.jpg';
const BETWEEN_CURTAINS: Box = { left: 254, top: 0, width: 892, height: 486 };
const SUITCASE_OPTION = '--suitcase';
const LAYER_NAMES = ['fondale', 'palco', 'valigia', 'sipario'];
const GAP_CLOSING_BLUR = 4;
const GAP_CLOSING_GROW_LEVEL = 40;
const GAP_CLOSING_SHRINK_LEVEL = 215;
const EDGE_SOFTENING_BLUR = 0.8;

const suitcaseOptionAt = process.argv.indexOf(SUITCASE_OPTION);
const openSuitcaseFile = suitcaseOptionAt < 0 ? undefined : process.argv[suitcaseOptionAt + 1];
if (!openSuitcaseFile) throw new Error('Usage: npm run scene:teatro -- --suitcase <open suitcase png>');

const layerFile = (name: string) => resolve(OUTPUT_FOLDER, layerFileName(LAYER_NAMES.indexOf(name) + 1, name));

const toSingleChannel = (pipeline: sharp.Sharp) => pipeline.extractChannel(0).raw().toBuffer();

async function closeGaps(mask: Uint8Array, width: number, height: number): Promise<Buffer> {
  const raw: sharp.CreateRaw = { width, height, channels: 1 };
  const grown = await toSingleChannel(sharp(mask, { raw }).blur(GAP_CLOSING_BLUR).threshold(GAP_CLOSING_GROW_LEVEL));
  const shrunk = await toSingleChannel(sharp(grown, { raw }).blur(GAP_CLOSING_BLUR).threshold(GAP_CLOSING_SHRINK_LEVEL));
  return toSingleChannel(sharp(shrunk, { raw }).blur(EDGE_SOFTENING_BLUR));
}

async function writeCurtainLayer(file: string): Promise<void> {
  const { lid } = windows;
  const { data, info } = await sharp(kokiPath(...SOURCE_FOLDER, STAGE_PICTURE))
    .resize(lid.width, lid.height, { fit: 'cover' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const alpha = await closeGaps(curtainMask(data, info.channels), info.width, info.height);
  const curtain = await sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } })
    .joinChannel(alpha, { raw: { width: info.width, height: info.height, channels: 1 } })
    .png()
    .toBuffer();
  await placeOnCanvas(curtain, lid.left, lid.top, file);
}

for (const file of await readdir(OUTPUT_FOLDER).catch(() => [])) {
  if (parseLayerFileName(file)) await rm(resolve(OUTPUT_FOLDER, file));
}

await coverWindow(
  sharp(kokiPath(...SOURCE_FOLDER, STAGE_PICTURE)).extract(BETWEEN_CURTAINS),
  windows.lid,
  layerFile('fondale'),
);
await coverWindow(sharp(kokiPath(...SOURCE_FOLDER, FLOOR_PICTURE)), windows.base, layerFile('palco'));
await writeImage(sharp(resolve(openSuitcaseFile)).png(), layerFile('valigia'));
await writeCurtainLayer(layerFile('sipario'));
