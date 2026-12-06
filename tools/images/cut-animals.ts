import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { ANIMAL_IDS, ANIMAL_SOURCE_NAMES, type AnimalId } from '../../src/content/animals';
import { FOREST_ANIMAL_IDS, FOREST_ANIMAL_SOURCE_FILES, FOREST_ANIMAL_SOURCE_NAMES } from '../../src/content/forest-animals';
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

const { values } = parseArgs({ options: { set: { type: 'string', default: 'park' } } });

if (values.set !== 'park' && values.set !== 'forest') {
  console.error('Usage: cut-animals [--set park|forest]');
  process.exit(1);
}

const specs =
  values.set === 'forest'
    ? FOREST_ANIMAL_IDS.map((animalId): AnimalCutSpec => ({
        id: animalId,
        stillFile: kokiPath('animali', 'bosco', FOREST_ANIMAL_SOURCE_FILES[animalId].still),
        singFile: kokiPath('animali', 'bosco', FOREST_ANIMAL_SOURCE_FILES[animalId].sing),
        cutOutFile: kokiPath('animali', 'bosco', 'ritagli', `${FOREST_ANIMAL_SOURCE_NAMES[animalId]}.png`),
      }))
    : ANIMAL_IDS.map(parkSpec);
const cropsFile = values.set === 'forest' ? 'src/scene/forest-animal-crops.json' : 'src/scene/animal-crops.json';

const crops: Record<string, AnimalCrop> = {};
for (const spec of specs) crops[spec.id] = await cutAnimal(spec);

await writeFile(resolve(cropsFile), `${JSON.stringify(crops, null, 2)}\n`);
