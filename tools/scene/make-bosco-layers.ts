import { resolve } from 'node:path';
import sharp from 'sharp';
import { FOREST_ANIMAL_IDS, FOREST_ANIMAL_SOURCE_NAMES, type ForestAnimalId } from '../../src/content/forest-animals';
import type { Box } from '../../src/scene/box';
import { kokiPath, writeImage } from '../images/sharp-io';
import {
  animalPosition,
  animalRowAt,
  blankCanvas,
  forestAnimalCutOut,
  layerFileName,
  placeOnCanvas,
  rowLayoutFor,
  writeForestAnimalLayer,
  type AnimalRow,
} from './canvas-layers';
import { openSuitcaseArgument, removeLayerFiles, writePaintedSuitcaseLayers } from './painted-suitcase-layers';
import { cutFromSheet, scaled, scatterTufts, type PropPlacement, type TuftVariation } from './sheet-props';

const OUTPUT_FOLDER = resolve('assets-src/bosco');
const DETAILS_SHEET = kokiPath('Ambienti', 'Bosco notte', 'dettagli_bosco.jpg');
const BACK_GRASS_NAME = 'ciuffi';
const FRONT_GRASS_NAME = 'erba';
const HORIZON_Y = 540;
const MEADOW_STANDING_Y = 582;
const BUSH_SOURCE: Box = { left: 60, top: 550, width: 182, height: 132 };

const PROPS: PropPlacement[] = [
  { name: 'quercia', sheet: DETAILS_SHEET, source: { left: 40, top: 41, width: 578, height: 507 }, left: 150, top: MEADOW_STANDING_Y - 275, height: 275 },
  { name: 'alberello', sheet: DETAILS_SHEET, source: { left: 553, top: 67, width: 212, height: 314 }, left: 728, top: MEADOW_STANDING_Y - 235, height: 235 },
  { name: 'cespuglio', sheet: DETAILS_SHEET, source: BUSH_SOURCE, left: 470, top: HORIZON_Y - 46, height: 48, flip: true },
  { name: 'cespuglio2', sheet: DETAILS_SHEET, source: BUSH_SOURCE, left: 152, top: HORIZON_Y - 58, height: 60 },
  { name: 'felce', sheet: DETAILS_SHEET, source: { left: 280, top: 732, width: 100, height: 108 }, left: 600, top: HORIZON_Y - 46, height: 48 },
];

const GRASS_SOURCES: Box[] = [
  { left: 445, top: 743, width: 95, height: 105 },
  { left: 925, top: 323, width: 46, height: 64 },
  { left: 189, top: 498, width: 38, height: 41 },
  { left: 390, top: 756, width: 55, height: 75 },
  { left: 257, top: 907, width: 64, height: 76 },
  { left: 732, top: 907, width: 47, height: 72 },
  { left: 74, top: 457, width: 95, height: 79 },
  { left: 411, top: 862, width: 35, height: 21 },
  { left: 790, top: 857, width: 43, height: 26 },
];

const GRASS_VARIATIONS: TuftVariation[] = [
  { source: 0, height: 28, flip: false },
  { source: 3, height: 26, flip: false },
  { source: 7, height: 12, flip: false },
  { source: 1, height: 24, flip: true },
  { source: 4, height: 28, flip: false },
  { source: 0, height: 24, flip: true },
  { source: 6, height: 26, flip: false },
  { source: 8, height: 13, flip: true },
  { source: 5, height: 28, flip: false },
  { source: 2, height: 22, flip: true },
];

const BACK_GRASS_VARIATIONS: TuftVariation[] = [
  { source: 0, height: 18, flip: false },
  { source: 4, height: 18, flip: true },
  { source: 2, height: 16, flip: false },
  { source: 7, height: 9, flip: false },
  { source: 3, height: 18, flip: true },
];

const FRONT_GRASS_BLEED = 4;
const BACK_GRASS_DROP = 20;
const BACK_GRASS_SPAN_MARGIN = 6;

const EDGE_REMNANT_BOXES: Box[] = [
  { left: 143, top: 520, width: 737, height: 52 },
  { left: 92, top: 665, width: 85, height: 68 },
  { left: 100, top: 700, width: 838, height: 30 },
  { left: 825, top: 688, width: 113, height: 40 },
  { left: 146, top: 412, width: 14, height: 22 },
  { left: 868, top: 450, width: 16, height: 24 },
];
const EDGE_REMNANT_CLOSE_RADIUS = 16;
const REMNANT_GREEN_OVER_RED = 20;
const REMNANT_OUTLINE_GREEN_OVER_RED = 5;
const REMNANT_PALE_CHANNEL = 150;
const REMNANT_BLUE_UNDER_GREEN = 10;

const isPaintingRemnant = (red: number, green: number, blue: number) =>
  green - red >= REMNANT_GREEN_OVER_RED ||
  (green - red >= REMNANT_OUTLINE_GREEN_OVER_RED && green >= blue) ||
  (Math.min(red, green, blue) >= REMNANT_PALE_CHANNEL && blue >= green - REMNANT_BLUE_UNDER_GREEN);

const OAK_NAME = 'quercia';
const OWL_PERCH = { centerX: 370, feetY: 495 };
const WOLF_SHIFT_RIGHT = 40;
const MEADOW_BUSH = { centerX: 350, height: 64, flip: true };
const PLACED_BY_HAND: readonly ForestAnimalId[] = ['owl', 'wolf', 'frog'];
const meadowAnimals = FOREST_ANIMAL_IDS.filter((animalId) => !PLACED_BY_HAND.includes(animalId));
const frontAnimals = meadowAnimals.filter((animalId) => animalRowAt(FOREST_ANIMAL_IDS.indexOf(animalId)) === 'front');
const backAnimals = meadowAnimals.filter((animalId) => animalRowAt(FOREST_ANIMAL_IDS.indexOf(animalId)) === 'back');
const layerNames = [
  'fondale',
  'terreno',
  'valigia',
  ...PROPS.flatMap((prop) => (prop.name === OAK_NAME ? [prop.name, FOREST_ANIMAL_SOURCE_NAMES.owl] : [prop.name])),
  ...backAnimals.map((animalId) => FOREST_ANIMAL_SOURCE_NAMES[animalId]),
  BACK_GRASS_NAME,
  FOREST_ANIMAL_SOURCE_NAMES.wolf,
  FOREST_ANIMAL_SOURCE_NAMES.frog,
  ...frontAnimals.map((animalId) => FOREST_ANIMAL_SOURCE_NAMES[animalId]),
  FRONT_GRASS_NAME,
];

const openSuitcaseFile = openSuitcaseArgument('Usage: npm run scene:bosco -- --suitcase <painted open suitcase png>');
const layerFile = (name: string) => resolve(OUTPUT_FOLDER, layerFileName(layerNames.indexOf(name) + 1, name));

await removeLayerFiles(OUTPUT_FOLDER);
const windows = await writePaintedSuitcaseLayers(
  openSuitcaseFile,
  {
    lidSample: { left: 170, top: 175, width: 705, height: 360 },
    baseSample: { left: 175, top: 568, width: 680, height: 145 },
    limits: { colourBitsDropped: 3, minColourCount: 20, bridgeRadius: 3 },
    overscanFactor: 1.06,
    edgeRemnants: { boxes: EDGE_REMNANT_BOXES, isRemnant: isPaintingRemnant, closeRadius: EDGE_REMNANT_CLOSE_RADIUS },
  },
  {
    backdropFile: layerFile('fondale'),
    groundFile: layerFile('terreno'),
    suitcaseFile: layerFile('valigia'),
    maskFolder: resolve('public/assets/scene/bosco'),
    windowsFile: resolve('src/scene/windows-bosco.json'),
  },
);

for (const prop of PROPS) {
  const { data } = await scaled(await cutFromSheet(prop.sheet, prop.source, true), prop.height, prop.flip);
  await placeOnCanvas(data, prop.left, prop.top, layerFile(prop.name));
}

const grassCutOuts = await Promise.all(GRASS_SOURCES.map((source) => cutFromSheet(DETAILS_SHEET, source, true)));
const rows = rowLayoutFor(windows.base);
const slotLeft = (animalId: ForestAnimalId, width: number, row: AnimalRow) =>
  animalPosition(FOREST_ANIMAL_IDS.indexOf(animalId), width, row, windows.base, FOREST_ANIMAL_IDS.length).left;

const owl = await forestAnimalCutOut('owl', rows.back.height);
await placeOnCanvas(
  owl.data,
  Math.round(OWL_PERCH.centerX - owl.width / 2),
  OWL_PERCH.feetY - rows.back.height,
  layerFile(FOREST_ANIMAL_SOURCE_NAMES.owl),
);

const wolf = await forestAnimalCutOut('wolf', rows.back.height);
await placeOnCanvas(
  wolf.data,
  slotLeft('owl', wolf.width, 'front') + WOLF_SHIFT_RIGHT,
  rows.front.pawLine - rows.back.height,
  layerFile(FOREST_ANIMAL_SOURCE_NAMES.wolf),
);

const frog = await forestAnimalCutOut('frog', rows.back.height);
await placeOnCanvas(
  frog.data,
  slotLeft('frog', frog.width, 'front'),
  rows.front.pawLine - rows.back.height,
  layerFile(FOREST_ANIMAL_SOURCE_NAMES.frog),
);

const meadowBush = await scaled(await cutFromSheet(DETAILS_SHEET, BUSH_SOURCE, true), MEADOW_BUSH.height, MEADOW_BUSH.flip);
const backMeadowDetails: sharp.OverlayOptions[] = [
  {
    input: meadowBush.data,
    left: Math.round(MEADOW_BUSH.centerX - meadowBush.width / 2),
    top: rows.back.pawLine + BACK_GRASS_DROP - MEADOW_BUSH.height,
  },
];
for (const animalId of backAnimals) {
  const box = await writeForestAnimalLayer(animalId, 'back', layerFile(FOREST_ANIMAL_SOURCE_NAMES[animalId]), windows.base);
  backMeadowDetails.push(
    ...(await scatterTufts(
      grassCutOuts,
      BACK_GRASS_VARIATIONS,
      box.left - BACK_GRASS_SPAN_MARGIN,
      box.left + box.width + BACK_GRASS_SPAN_MARGIN,
      rows.back.pawLine + BACK_GRASS_DROP,
    )),
  );
}
await writeImage(blankCanvas().composite(backMeadowDetails).png(), layerFile(BACK_GRASS_NAME));

for (const animalId of frontAnimals) {
  await writeForestAnimalLayer(animalId, 'front', layerFile(FOREST_ANIMAL_SOURCE_NAMES[animalId]), windows.base);
}

const frontTufts = await scatterTufts(
  grassCutOuts,
  GRASS_VARIATIONS,
  windows.base.left,
  windows.base.left + windows.base.width,
  windows.base.top + windows.base.height + FRONT_GRASS_BLEED,
);
await writeImage(blankCanvas().composite(frontTufts).png(), layerFile(FRONT_GRASS_NAME));
