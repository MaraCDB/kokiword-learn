import { readdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { ANIMAL_IDS, ANIMAL_SOURCE_NAMES } from '../../src/content/animals';
import type { Box } from '../../src/scene/box';
import windows from '../../src/scene/windows.json' with { type: 'json' };
import { kokiPath, writeImage } from '../images/sharp-io';
import {
  BACK_PAW_LINE,
  animalRowAt,
  blankCanvas,
  coverWindow,
  layerFileName,
  placeOnCanvas,
  writeAnimalLayer,
} from './canvas-layers';
import { parseLayerFileName } from './layers';
import { cutFromSheet, scaled, scatterTufts, type PropPlacement, type TuftVariation } from './sheet-props';

const OUTPUT_FOLDER = resolve('assets-src/parco');
const PARCO_FOLDER = ['Ambienti', 'Parco'];
const PAINTED_SUITCASE = 'valigia_parco.png';
const DETAILS_SHEET = 'dettagli_parco.jpg';
const DETAILS_SHEET_2 = 'dettagli_parco2.jpg';

const LID_INTERIOR: Box = { left: 158, top: 152, width: 712, height: 382 };
const BASE_INTERIOR: Box = { left: 175, top: 582, width: 670, height: 90 };

const STANDING_LINE_Y = 590;
const BACK_GRASS_NAME = 'ciuffi';
const FRONT_GRASS_NAME = 'erba';
const SKIPPED_ORDER = 7;

const PROPS: PropPlacement[] = [
  { name: 'sole', sheet: DETAILS_SHEET, source: { left: 67, top: 77, width: 238, height: 238 }, left: 186, top: 158, height: 110 },
  { name: 'nuvola', sheet: DETAILS_SHEET, source: { left: 347, top: 74, width: 265, height: 139 }, left: 360, top: 178, height: 74 },
  { name: 'nuvola2', sheet: DETAILS_SHEET, source: { left: 270, top: 246, width: 266, height: 143 }, left: 528, top: 214, height: 76 },
  { name: 'albero', sheet: DETAILS_SHEET, source: { left: 672, top: 383, width: 308, height: 496 }, left: 702, top: STANDING_LINE_Y - 300, height: 300 },
  { name: 'cespuglio', sheet: DETAILS_SHEET, source: { left: 52, top: 541, width: 198, height: 149 }, left: 140, top: STANDING_LINE_Y - 110, height: 110 },
];

const GRASS_SOURCES: { sheet: string; source: Box }[] = [
  { sheet: DETAILS_SHEET, source: { left: 432, top: 735, width: 116, height: 120 } },
  { sheet: DETAILS_SHEET, source: { left: 560, top: 737, width: 113, height: 131 } },
  { sheet: DETAILS_SHEET_2, source: { left: 66, top: 449, width: 111, height: 95 } },
  { sheet: DETAILS_SHEET_2, source: { left: 382, top: 747, width: 71, height: 92 } },
];

const GRASS_VARIATIONS: TuftVariation[] = [
  { source: 0, height: 50, flip: false },
  { source: 1, height: 46, flip: false },
  { source: 0, height: 42, flip: true },
  { source: 2, height: 44, flip: false },
  { source: 0, height: 54, flip: true },
  { source: 3, height: 40, flip: false },
  { source: 0, height: 46, flip: false },
  { source: 1, height: 52, flip: true },
];

const BACK_GRASS_VARIATIONS: TuftVariation[] = [
  { source: 0, height: 36, flip: false },
  { source: 2, height: 32, flip: true },
  { source: 1, height: 38, flip: false },
  { source: 3, height: 30, flip: false },
  { source: 0, height: 34, flip: true },
  { source: 2, height: 36, flip: false },
];

const GRASS_BOTTOM_Y = 690;
const BACK_GRASS_BOTTOM_Y = BACK_PAW_LINE + 4;
const BACK_GRASS_SPAN_MARGIN = 6;
const GRASS_START_X = windows.base.left - 4;
const GRASS_END_X = windows.base.left + windows.base.width + 4;

const sheetFile = (sheet: string) => kokiPath(...PARCO_FOLDER, sheet);

const frontAnimals = ANIMAL_IDS.filter((_, index) => animalRowAt(index) === 'front');
const backAnimals = ANIMAL_IDS.filter((_, index) => animalRowAt(index) === 'back');

const layerNames = [
  'fondale',
  'terreno',
  'valigia',
  ...PROPS.map((prop) => prop.name),
  ...backAnimals.map((animalId) => ANIMAL_SOURCE_NAMES[animalId]),
  BACK_GRASS_NAME,
  ...frontAnimals.map((animalId) => ANIMAL_SOURCE_NAMES[animalId]),
  FRONT_GRASS_NAME,
];

function layerFile(name: string): string {
  const position = layerNames.indexOf(name) + 1;
  if (position === 0) throw new Error(`Layer "${name}" is not in the layer list`);
  const order = position >= SKIPPED_ORDER ? position + 1 : position;
  return resolve(OUTPUT_FOLDER, layerFileName(order, name));
}

for (const file of await readdir(OUTPUT_FOLDER).catch(() => [])) {
  if (parseLayerFileName(file)) await rm(resolve(OUTPUT_FOLDER, file));
}

const paintedSuitcase = kokiPath(...PARCO_FOLDER, PAINTED_SUITCASE);
await coverWindow(sharp(paintedSuitcase).extract(LID_INTERIOR), windows.lid, layerFile('fondale'));
await coverWindow(sharp(paintedSuitcase).extract(BASE_INTERIOR), windows.base, layerFile('terreno'));
await writeImage(sharp(kokiPath('valigia_vuota_mockup.png')).png(), layerFile('valigia'));

for (const prop of PROPS) {
  const { data } = await scaled(await cutFromSheet(sheetFile(prop.sheet), prop.source), prop.height);
  await placeOnCanvas(data, prop.left, prop.top, layerFile(prop.name));
}

const grassCutOuts = await Promise.all(GRASS_SOURCES.map(({ sheet, source }) => cutFromSheet(sheetFile(sheet), source)));

const backAnimalBoxes: Box[] = [];
for (const animalId of backAnimals) {
  backAnimalBoxes.push(await writeAnimalLayer(animalId, 'back', layerFile(ANIMAL_SOURCE_NAMES[animalId])));
}
const backTufts: sharp.OverlayOptions[] = [];
for (const box of backAnimalBoxes) {
  backTufts.push(
    ...(await scatterTufts(
      grassCutOuts,
      BACK_GRASS_VARIATIONS,
      box.left - BACK_GRASS_SPAN_MARGIN,
      box.left + box.width + BACK_GRASS_SPAN_MARGIN,
      BACK_GRASS_BOTTOM_Y,
    )),
  );
}
await writeImage(blankCanvas().composite(backTufts).png(), layerFile(BACK_GRASS_NAME));

for (const animalId of frontAnimals) {
  await writeAnimalLayer(animalId, 'front', layerFile(ANIMAL_SOURCE_NAMES[animalId]));
}

const frontTufts = await scatterTufts(grassCutOuts, GRASS_VARIATIONS, GRASS_START_X, GRASS_END_X, GRASS_BOTTOM_Y);
await writeImage(blankCanvas().composite(frontTufts).png(), layerFile(FRONT_GRASS_NAME));
