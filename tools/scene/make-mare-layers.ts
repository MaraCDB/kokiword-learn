import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { SEA_ANIMAL_SOURCE_NAMES, type SeaAnimalId } from '../../src/content/sea-animals';
import type { Box } from '../../src/scene/box';
import { kokiPath, writeImage } from '../images/sharp-io';
import { CANVAS_SIZE, blankCanvas, cutOutAnimal, layerFileName, placeOnCanvas } from './canvas-layers';
import { cleanWindowEdgeFiles, type LeftoverRule } from './rim-cleanup';
import { openSuitcaseArgument, removeLayerFiles, writePaintedSuitcaseLayers } from './painted-suitcase-layers';
import { cutFromSheet, scaled, scatterTufts, type PropPlacement, type TuftVariation } from './sheet-props';

const OUTPUT_FOLDER = resolve('assets-src/mare');
const DETAILS_SHEET = kokiPath('Ambienti', 'Mare', 'dettagli mare.jpg');
const WRECK_SHEET = kokiPath('Ambienti', 'Mare', 'dettagli_mare2.jpg');
const SEAWEED_NAME = 'alghe';
const SUITCASE_ON_CANVAS = { left: 80, top: 85, width: 880 };
const LID_SAND_Y = 545;

const PROPS: PropPlacement[] = [
  { name: 'relitto', sheet: WRECK_SHEET, source: { left: 74, top: 489, width: 876, height: 479 }, left: 254, top: 514, height: 112 },
  { name: 'ancora', sheet: WRECK_SHEET, source: { left: 566, top: 84, width: 355, height: 406 }, left: 500, top: 474, height: 66 },
  { name: 'forziere', sheet: WRECK_SHEET, source: { left: 55, top: 56, width: 484, height: 450 }, left: 596, top: 542, height: 118, flip: true },
];

const DETAIL_BOXES = {
  a01: { left: 40, top: 32, width: 203, height: 226 },
  a02: { left: 252, top: 31, width: 184, height: 226 },
  a05: { left: 809, top: 32, width: 181, height: 223 },
  a07: { left: 228, top: 272, width: 227, height: 159 },
  a09: { left: 624, top: 287, width: 182, height: 123 },
  a13: { left: 28, top: 445, width: 182, height: 436 },
  a15: { left: 371, top: 449, width: 145, height: 255 },
  a19: { left: 861, top: 439, width: 135, height: 232 },
  a24: { left: 389, top: 723, width: 154, height: 168 },
} satisfies Record<string, Box>;

interface DetailPlacement {
  detail: keyof typeof DETAIL_BOXES;
  left: number;
  bottom: number;
  height: number;
  flip?: boolean;
}

const TALL_SEAWEED_NAME = 'piante';
const CORALS_NAME = 'coralli';
const LID_SAND_BASE_Y = LID_SAND_Y + 3;
const BASE_SAND_BASE_Y = 672;

const TALL_SEAWEED: DetailPlacement[] = [
  { detail: 'a13', left: 225, bottom: LID_SAND_BASE_Y, height: 84 },
  { detail: 'a15', left: 745, bottom: LID_SAND_BASE_Y, height: 84, flip: true },
  { detail: 'a19', left: 790, bottom: LID_SAND_BASE_Y, height: 84 },
];

const CORALS: DetailPlacement[] = [
  { detail: 'a02', left: 692, bottom: LID_SAND_BASE_Y, height: 66 },
  { detail: 'a01', left: 882, bottom: BASE_SAND_BASE_Y, height: 52 },
  { detail: 'a07', left: 580, bottom: LID_SAND_BASE_Y, height: 50, flip: true },
];

const DETAIL_LAYERS: Record<string, DetailPlacement[]> = {
  [TALL_SEAWEED_NAME]: TALL_SEAWEED,
  [CORALS_NAME]: CORALS,
};

interface StoneOverPebble {
  source: Box;
  pebble: Box;
}

const STONE_COVER_MARGIN = 4;
const STONES: StoneOverPebble[] = [
  { source: { left: 35, top: 900, width: 129, height: 83 }, pebble: { left: 233, top: 623, width: 70, height: 43 } },
  { source: { left: 172, top: 904, width: 122, height: 86 }, pebble: { left: 306, top: 653, width: 49, height: 32 } },
  { source: { left: 302, top: 915, width: 120, height: 75 }, pebble: { left: 675, top: 651, width: 68, height: 39 } },
  { source: { left: 428, top: 915, width: 116, height: 76 }, pebble: { left: 776, top: 665, width: 45, height: 28 } },
];

const SEAWEED_SOURCES: Box[] = [
  { left: 185, top: 733, width: 197, height: 149 },
  { left: 589, top: 889, width: 143, height: 103 },
  { left: 759, top: 776, width: 121, height: 109 },
  { left: 878, top: 862, width: 118, height: 132 },
  { left: 640, top: 447, width: 107, height: 97 },
  { left: 545, top: 578, width: 130, height: 81 },
  { left: 737, top: 566, width: 105, height: 88 },
  { left: 767, top: 685, width: 102, height: 79 },
];

const SEAWEED_VARIATIONS: TuftVariation[] = [
  { source: 0, height: 30, flip: false },
  { source: 1, height: 26, flip: false },
  { source: 4, height: 16, flip: false },
  { source: 2, height: 30, flip: true },
  { source: 3, height: 32, flip: false },
  { source: 5, height: 14, flip: false },
  { source: 1, height: 24, flip: true },
  { source: 0, height: 26, flip: true },
  { source: 6, height: 16, flip: false },
  { source: 3, height: 28, flip: true },
  { source: 2, height: 26, flip: false },
  { source: 7, height: 15, flip: true },
];

const SEAWEED_BLEED = 4;

const EDGE_REMNANT_BOXES: Box[] = [
  { left: 138, top: 350, width: 34, height: 60 },
  { left: 858, top: 488, width: 36, height: 45 },
];
const EDGE_REMNANT_CLOSE_RADIUS = 6;
const REMNANT_LAVENDER_BLUE_OVER_GREEN = 25;
const REMNANT_LAVENDER_RED_OVER_GREEN = 10;
const REMNANT_SEA_GREEN = 200;
const REMNANT_SEA_GREEN_OVER_RED = 25;
const REMNANT_SAND_CHANNEL = 195;

const isPaintingRemnant = (red: number, green: number, blue: number) =>
  (blue - green >= REMNANT_LAVENDER_BLUE_OVER_GREEN && red - green >= REMNANT_LAVENDER_RED_OVER_GREEN) ||
  (green >= REMNANT_SEA_GREEN && green - red >= REMNANT_SEA_GREEN_OVER_RED) ||
  Math.min(red, green, blue) >= REMNANT_SAND_CHANNEL;

const RIM_TAN_RED_OVER_BLUE = 22;
const RIM_TAN_MIN_RED = 110;
const RIM_PALE_RED_OVER_BLUE = 8;
const RIM_PALE_MIN_CHANNEL = 190;
const RIM_FRINGE_MIN_CHANNEL = 140;
const RIM_FRINGE_BLUE_OVER_RED = 12;
const RIM_DARK_FRINGE_RED_OVER_BLUE = 12;
const RIM_DARK_FRINGE_MIN_RED = 70;

const isTanLeftover = (red: number, green: number, blue: number) =>
  red >= green && green >= blue && red - blue >= RIM_TAN_RED_OVER_BLUE && red >= RIM_TAN_MIN_RED;
const isWarmLeftover = (red: number, green: number, blue: number) =>
  isTanLeftover(red, green, blue) ||
  (red >= green && green >= blue && red - blue >= RIM_PALE_RED_OVER_BLUE && Math.min(red, green, blue) >= RIM_PALE_MIN_CHANNEL);
const isRimFringe = (red: number, green: number, blue: number) =>
  isWarmLeftover(red, green, blue) ||
  (red >= green && green >= blue && red - blue >= RIM_DARK_FRINGE_RED_OVER_BLUE && red >= RIM_DARK_FRINGE_MIN_RED) ||
  (Math.min(red, green, blue) >= RIM_FRINGE_MIN_CHANNEL && blue - red <= RIM_FRINGE_BLUE_OVER_RED);

const RIM_LINE_AREA = { left: 108, right: 930, firstRow: 688, lastRow: 698 };

const RIM_LEFTOVER_RULES: LeftoverRule[] = [
  { box: { left: 84, top: 676, width: 60, height: 18 }, isLeftover: isWarmLeftover },
  { box: { left: 100, top: 689, width: 104, height: 5 }, isLeftover: isRimFringe },
  { box: { left: 250, top: 689, width: 530, height: 5 }, isLeftover: isRimFringe },
];

const SEA_PLACEMENTS: Record<SeaAnimalId, { centerX: number; feetY: number; height: number }> = {
  whale: { centerX: 725, feetY: 365, height: 150 },
  dolphin: { centerX: 290, feetY: 310, height: 115 },
  fish: { centerX: 520, feetY: 460, height: 95 },
  crab: { centerX: 805, feetY: 662, height: 90 },
  starfish: { centerX: 520, feetY: 662, height: 92 },
};

const ANIMAL_ORDER: readonly SeaAnimalId[] = ['whale', 'dolphin', 'fish', 'crab', 'starfish'];

const animalLayerName = (animalId: SeaAnimalId) => SEA_ANIMAL_SOURCE_NAMES[animalId];

const layerNames = [
  'fondale',
  'terreno',
  'valigia',
  TALL_SEAWEED_NAME,
  CORALS_NAME,
  'ancora',
  animalLayerName('whale'),
  animalLayerName('dolphin'),
  animalLayerName('fish'),
  'relitto',
  'forziere',
  animalLayerName('crab'),
  animalLayerName('starfish'),
  SEAWEED_NAME,
];

const layerFile = (name: string) => resolve(OUTPUT_FOLDER, layerFileName(layerNames.indexOf(name) + 1, name));

async function fitOpenSuitcaseToCanvas(openSuitcaseFile: string, folder: string): Promise<string> {
  const fittedFile = join(folder, 'open-suitcase.png');
  const suitcase = await sharp(resolve(openSuitcaseFile)).resize({ width: SUITCASE_ON_CANVAS.width }).png().toBuffer();
  await blankCanvas()
    .composite([{ input: suitcase, left: SUITCASE_ON_CANVAS.left, top: SUITCASE_ON_CANVAS.top }])
    .png()
    .toFile(fittedFile);
  return fittedFile;
}

async function stoneOverlay({ source, pebble }: StoneOverPebble): Promise<sharp.OverlayOptions> {
  const cutOut = await cutFromSheet(DETAILS_SHEET, source, true);
  const { width, height } = await sharp(cutOut).metadata();
  if (!width || !height) throw new Error(`Empty stone at ${JSON.stringify(source)}`);
  const coverScale = Math.max(
    (pebble.width + 2 * STONE_COVER_MARGIN) / width,
    (pebble.height + 2 * STONE_COVER_MARGIN) / height,
  );
  const stoneHeight = Math.ceil(height * coverScale);
  const stone = await scaled(cutOut, stoneHeight);
  return {
    input: stone.data,
    left: Math.round(pebble.left + pebble.width / 2 - stone.width / 2),
    top: pebble.top + pebble.height + STONE_COVER_MARGIN - stoneHeight,
  };
}

const openSuitcaseFile = openSuitcaseArgument('Usage: npm run scene:mare -- --suitcase <painted open suitcase png>');
const scratchFolder = await mkdtemp(join(tmpdir(), 'mare-layers-'));

await removeLayerFiles(OUTPUT_FOLDER);
const windows = await writePaintedSuitcaseLayers(
  await fitOpenSuitcaseToCanvas(openSuitcaseFile, scratchFolder),
  {
    lidSample: { left: 165, top: 165, width: 710, height: 365 },
    baseSample: { left: 140, top: 595, width: 760, height: 80 },
    limits: { colourBitsDropped: 3, minColourCount: 20, bridgeRadius: 3 },
    overscanFactor: 1.06,
    edgeRemnants: { boxes: EDGE_REMNANT_BOXES, isRemnant: isPaintingRemnant, closeRadius: EDGE_REMNANT_CLOSE_RADIUS },
  },
  {
    backdropFile: layerFile('fondale'),
    groundFile: layerFile('terreno'),
    suitcaseFile: layerFile('valigia'),
    maskFolder: resolve('public/assets/scene/mare'),
    windowsFile: resolve('src/scene/windows-mare.json'),
  },
);
await rm(scratchFolder, { recursive: true });
await cleanWindowEdgeFiles(layerFile('valigia'), resolve('public/assets/scene/mare/window-base.png'), RIM_LEFTOVER_RULES, RIM_LINE_AREA);

const ground = await sharp(layerFile('terreno'))
  .composite(await Promise.all(STONES.map(stoneOverlay)))
  .png()
  .toBuffer();
await writeImage(sharp(ground), layerFile('terreno'));

for (const prop of PROPS) {
  const { data } = await scaled(await cutFromSheet(prop.sheet, prop.source, true), prop.height, prop.flip);
  await placeOnCanvas(data, prop.left, prop.top, layerFile(prop.name));
}

for (const [layerName, placements] of Object.entries(DETAIL_LAYERS)) {
  const overlays = await Promise.all(
    placements.map(async ({ detail, left, bottom, height, flip }): Promise<sharp.OverlayOptions> => {
      const { data } = await scaled(await cutFromSheet(DETAILS_SHEET, DETAIL_BOXES[detail], true), height, flip);
      return { input: data, left, top: bottom - height };
    }),
  );
  await writeImage(blankCanvas().composite(overlays).png(), layerFile(layerName));
}

for (const animalId of ANIMAL_ORDER) {
  const placement = SEA_PLACEMENTS[animalId];
  const animal = await cutOutAnimal(animalId, placement.height);
  await placeOnCanvas(
    animal.data,
    Math.round(placement.centerX - animal.width / 2),
    placement.feetY - placement.height,
    layerFile(animalLayerName(animalId)),
  );
}

const seaweedCutOuts = await Promise.all(SEAWEED_SOURCES.map((source) => cutFromSheet(DETAILS_SHEET, source, true)));
const seaweed = await scatterTufts(
  seaweedCutOuts,
  SEAWEED_VARIATIONS,
  windows.base.left,
  windows.base.left + windows.base.width,
  windows.base.top + windows.base.height + SEAWEED_BLEED,
);
await writeImage(blankCanvas().composite(seaweed).png(), layerFile(SEAWEED_NAME));
console.log(`Wrote ${layerNames.length} layers to ${OUTPUT_FOLDER} on a ${CANVAS_SIZE}px canvas`);
