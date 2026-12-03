import { resolve } from 'node:path';
import sharp from 'sharp';
import type { Box } from '../../src/scene/box';
import windows from '../../src/scene/windows.json' with { type: 'json' };
import { alphaBounds } from '../images/keying';
import { fromRgba, kokiPath, readRgba, writeImage } from '../images/sharp-io';
import { keepLargestRegion, keyWhite } from '../images/white-keying';
import { blankCanvas, coverWindow, placeOnCanvas, writeAnimalLayers } from './canvas-layers';

const OUTPUT_FOLDER = resolve('assets-src/parco');
const PARCO_FOLDER = ['Ambienti', 'Parco'];
const PAINTED_SUITCASE = 'valigia_parco.png';
const DETAILS_SHEET = 'dettagli_parco.jpg';
const DETAILS_SHEET_2 = 'dettagli_parco2.jpg';

const LID_INTERIOR: Box = { left: 158, top: 152, width: 712, height: 382 };
const BASE_INTERIOR: Box = { left: 175, top: 582, width: 670, height: 90 };

const STANDING_LINE_Y = 590;
const FIRST_PROP_ORDER = 4;
const FIRST_ANIMAL_ORDER = 10;
const FRONT_LAYER_FILE = '15_erba.png';

interface PropPlacement {
  name: string;
  sheet: string;
  source: Box;
  left: number;
  top: number;
  height: number;
}

const PROPS: PropPlacement[] = [
  { name: 'sole', sheet: DETAILS_SHEET, source: { left: 67, top: 77, width: 238, height: 238 }, left: 186, top: 158, height: 110 },
  { name: 'nuvola', sheet: DETAILS_SHEET, source: { left: 347, top: 74, width: 265, height: 139 }, left: 360, top: 178, height: 74 },
  { name: 'nuvola2', sheet: DETAILS_SHEET, source: { left: 270, top: 246, width: 266, height: 143 }, left: 528, top: 214, height: 76 },
  { name: 'arcobaleno', sheet: DETAILS_SHEET, source: { left: 600, top: 108, width: 374, height: 214 }, left: 684, top: 166, height: 94 },
  { name: 'albero', sheet: DETAILS_SHEET, source: { left: 672, top: 383, width: 308, height: 496 }, left: 702, top: STANDING_LINE_Y - 300, height: 300 },
  { name: 'cespuglio', sheet: DETAILS_SHEET, source: { left: 52, top: 541, width: 198, height: 149 }, left: 140, top: STANDING_LINE_Y - 110, height: 110 },
];

const GRASS_SOURCES: { sheet: string; source: Box }[] = [
  { sheet: DETAILS_SHEET, source: { left: 432, top: 735, width: 116, height: 120 } },
  { sheet: DETAILS_SHEET, source: { left: 560, top: 737, width: 113, height: 131 } },
  { sheet: DETAILS_SHEET_2, source: { left: 66, top: 449, width: 111, height: 95 } },
  { sheet: DETAILS_SHEET_2, source: { left: 382, top: 747, width: 71, height: 92 } },
];

const GRASS_VARIATIONS: { source: number; height: number; flip: boolean }[] = [
  { source: 0, height: 50, flip: false },
  { source: 1, height: 46, flip: false },
  { source: 0, height: 42, flip: true },
  { source: 2, height: 44, flip: false },
  { source: 0, height: 54, flip: true },
  { source: 3, height: 40, flip: false },
  { source: 0, height: 46, flip: false },
  { source: 1, height: 52, flip: true },
];

const GRASS_BOTTOM_Y = 690;
const GRASS_STEP_FRACTION = 0.72;
const GRASS_START_X = windows.base.left - 4;
const GRASS_END_X = windows.base.left + windows.base.width + 4;

async function cutFromSheet(sheet: string, source: Box): Promise<Buffer> {
  const image = await readRgba(kokiPath(...PARCO_FOLDER, sheet), source);
  keyWhite(image.rgba, image.width, image.height);
  keepLargestRegion(image.rgba, image.width, image.height);
  const bounds = alphaBounds(image.rgba, image.width, image.height, 0);
  if (!bounds) throw new Error(`Nothing left after keying ${sheet} at ${JSON.stringify(source)}`);
  return fromRgba(image).extract(bounds).png().toBuffer();
}

async function scaled(cutOut: Buffer, height: number, flip = false): Promise<{ data: Buffer; width: number }> {
  const { data, info } = await sharp(cutOut).resize({ height }).flop(flip).png().toBuffer({ resolveWithObject: true });
  return { data, width: info.width };
}

const paintedSuitcase = kokiPath(...PARCO_FOLDER, PAINTED_SUITCASE);
await coverWindow(sharp(paintedSuitcase).extract(LID_INTERIOR), windows.lid, resolve(OUTPUT_FOLDER, '01_fondale.png'));
await coverWindow(sharp(paintedSuitcase).extract(BASE_INTERIOR), windows.base, resolve(OUTPUT_FOLDER, '02_terreno.png'));
await writeImage(sharp(kokiPath('valigia_vuota_mockup.png')).png(), resolve(OUTPUT_FOLDER, '03_valigia.png'));

for (const [index, prop] of PROPS.entries()) {
  const { data } = await scaled(await cutFromSheet(prop.sheet, prop.source), prop.height);
  const order = String(FIRST_PROP_ORDER + index).padStart(2, '0');
  await placeOnCanvas(data, prop.left, prop.top, resolve(OUTPUT_FOLDER, `${order}_${prop.name}.png`));
}

await writeAnimalLayers(OUTPUT_FOLDER, FIRST_ANIMAL_ORDER);

const grassCutOuts = await Promise.all(GRASS_SOURCES.map(({ sheet, source }) => cutFromSheet(sheet, source)));
const grassTufts: sharp.OverlayOptions[] = [];
for (let left = GRASS_START_X, index = 0; left < GRASS_END_X; index++) {
  const variation = GRASS_VARIATIONS[index % GRASS_VARIATIONS.length];
  const tuft = await scaled(grassCutOuts[variation.source], variation.height, variation.flip);
  const tuftLeft = Math.min(left, GRASS_END_X - tuft.width);
  grassTufts.push({ input: tuft.data, left: tuftLeft, top: GRASS_BOTTOM_Y - variation.height });
  left += Math.round(tuft.width * GRASS_STEP_FRACTION);
}
await writeImage(blankCanvas().composite(grassTufts).png(), resolve(OUTPUT_FOLDER, FRONT_LAYER_FILE));
