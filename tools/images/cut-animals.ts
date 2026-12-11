import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { ANIMAL_IDS, ANIMAL_SOURCE_NAMES, type AnimalId } from '../../src/content/animals';
import { FOREST_ANIMAL_IDS, FOREST_ANIMAL_SOURCE_FILES, FOREST_ANIMAL_SOURCE_NAMES } from '../../src/content/forest-animals';
import { SEA_ANIMAL_IDS, SEA_ANIMAL_SOURCE_FILES, SEA_ANIMAL_SOURCE_NAMES } from '../../src/content/sea-animals';
import type { Box } from '../../src/scene/box';
import { blendRgbaByMask, featheredBoxMask, unionMasks, type FeatheredBox } from './compose-pose';
import { alphaBounds, estimateBackground, expandBox, keyMagenta, unionBox } from './keying';
import { fromRgba, kokiPath, readRgba, writeImage, type RawImage } from './sharp-io';

const CROP_MARGIN_PX = 8;
const LONG_SIDE_PX = 512;
const WEBP_QUALITY = 85;

const CAT_REFERENCE_HEIGHT_PX = 512;
const CAT_SING_HEAD_BOXES: FeatheredBox[] = [
  { left: -1000, top: -1000, right: 2000, bottom: 238, feather: 8 },
  { left: 110, top: -1000, right: 340, bottom: 258, feather: 12 },
];

interface AnimalCrop {
  crop: { width: number; height: number };
  still: Box;
}

async function readKeyed(file: string) {
  const image = await readRgba(file);
  keyMagenta(image.rgba, estimateBackground(image.rgba, image.width, image.height));
  const bounds = alphaBounds(image.rgba, image.width, image.height);
  if (!bounds) throw new Error(`No subject found in ${file}`);
  return { image, bounds };
}

function composeCatSing(still: RawImage, sing: RawImage, crop: Box): Uint8Array {
  const scale = crop.height / CAT_REFERENCE_HEIGHT_PX;
  const masks = CAT_SING_HEAD_BOXES.map((box) =>
    featheredBoxMask(still.width, still.height, {
      left: crop.left + box.left * scale,
      top: crop.top + box.top * scale,
      right: crop.left + box.right * scale,
      bottom: crop.top + box.bottom * scale,
      feather: box.feather * scale,
    }),
  );
  return blendRgbaByMask(still.rgba, sing.rgba, unionMasks(masks));
}

type KeyedPose = Awaited<ReturnType<typeof readKeyed>>;

interface AnimalCutSpec {
  id: string;
  stillFile: string;
  singFile: string;
  cutOutFile: string;
  adjustSing?: (still: KeyedPose, sing: KeyedPose, crop: Box) => void;
}

async function cutAnimal(spec: AnimalCutSpec): Promise<AnimalCrop> {
  const still = await readKeyed(spec.stillFile);
  const sing = await readKeyed(spec.singFile);
  const crop = expandBox(unionBox(still.bounds, sing.bounds), CROP_MARGIN_PX, still.image.width, still.image.height);
  spec.adjustSing?.(still, sing, crop);
  const resize = { width: LONG_SIDE_PX, height: LONG_SIDE_PX, fit: 'inside' as const };

  for (const [pose, keyed] of [['', still], ['-sing', sing]] as const) {
    await writeImage(
      fromRgba(keyed.image).extract(crop).resize(resize).webp({ quality: WEBP_QUALITY }),
      resolve('public/assets/animals', `${spec.id}${pose}.webp`),
    );
  }
  await writeImage(fromRgba(still.image).extract(still.bounds).png(), spec.cutOutFile);
  return {
    crop: { width: crop.width, height: crop.height },
    still: { ...still.bounds, left: still.bounds.left - crop.left, top: still.bounds.top - crop.top },
  };
}

function cutCatSing(still: KeyedPose, sing: KeyedPose, crop: Box): void {
  if (still.image.width !== sing.image.width || still.image.height !== sing.image.height) throw new Error('Cat poses differ in size');
  sing.image.rgba = composeCatSing(still.image, sing.image, crop);
}

function parkSpec(animalId: AnimalId): AnimalCutSpec {
  const sourceName = ANIMAL_SOURCE_NAMES[animalId];
  return {
    id: animalId,
    stillFile: kokiPath('animali', 'parco', animalId === 'cat' ? 'gatto1.jpg' : `${sourceName}.jpg`),
    singFile: kokiPath('animali', 'parco', animalId === 'cat' ? 'gatto2.jpg' : `${sourceName}2.jpg`),
    cutOutFile: kokiPath('animali', 'ritagli', `${sourceName}.png`),
    adjustSing: animalId === 'cat' ? cutCatSing : undefined,
  };
}

interface PoseSourceFiles {
  still: string;
  sing: string;
}

function setSpec(id: string, sourceFolder: string, files: PoseSourceFiles, sourceName: string): AnimalCutSpec {
  return {
    id,
    stillFile: kokiPath('animali', sourceFolder, files.still),
    singFile: kokiPath('animali', sourceFolder, files.sing),
    cutOutFile: kokiPath('animali', sourceFolder, 'ritagli', `${sourceName}.png`),
  };
}

const ANIMAL_SETS = {
  park: {
    cropsFile: 'src/scene/animal-crops.json',
    buildSpecs: () => ANIMAL_IDS.map(parkSpec),
  },
  forest: {
    cropsFile: 'src/scene/forest-animal-crops.json',
    buildSpecs: () =>
      FOREST_ANIMAL_IDS.map((animalId) => setSpec(animalId, 'bosco', FOREST_ANIMAL_SOURCE_FILES[animalId], FOREST_ANIMAL_SOURCE_NAMES[animalId])),
  },
  sea: {
    cropsFile: 'src/scene/sea-animal-crops.json',
    buildSpecs: () =>
      SEA_ANIMAL_IDS.map((animalId) => setSpec(animalId, 'mare', SEA_ANIMAL_SOURCE_FILES[animalId], SEA_ANIMAL_SOURCE_NAMES[animalId])),
  },
};

function isAnimalSetName(value: string): value is keyof typeof ANIMAL_SETS {
  return Object.keys(ANIMAL_SETS).some((name) => name === value);
}

const { values } = parseArgs({ options: { set: { type: 'string', default: 'park' } } });

if (!isAnimalSetName(values.set)) {
  console.error('Usage: cut-animals [--set park|forest|sea]');
  process.exit(1);
}

const { cropsFile, buildSpecs } = ANIMAL_SETS[values.set];
const specs = buildSpecs();

const crops: Record<string, AnimalCrop> = {};
for (const spec of specs) crops[spec.id] = await cutAnimal(spec);

await writeFile(resolve(cropsFile), `${JSON.stringify(crops, null, 2)}\n`);
