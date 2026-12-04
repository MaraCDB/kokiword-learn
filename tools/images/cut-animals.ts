import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ANIMAL_IDS, ANIMAL_SOURCE_NAMES, type AnimalId } from '../../src/content/animals';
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

function sourceFiles(animalId: AnimalId): { still: string; sing: string } {
  if (animalId === 'cat') {
    return { still: kokiPath('animali', 'gatto1.jpg'), sing: kokiPath('animali', 'gatto2.jpg') };
  }
  const sourceName = ANIMAL_SOURCE_NAMES[animalId];
  return { still: kokiPath('animali', `${sourceName}.jpg`), sing: kokiPath('animali', `${sourceName}2.jpg`) };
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

const crops = {} as Record<AnimalId, AnimalCrop>;

for (const animalId of ANIMAL_IDS) {
  const files = sourceFiles(animalId);
  const still = await readKeyed(files.still);
  const sing = await readKeyed(files.sing);
  const crop = expandBox(unionBox(still.bounds, sing.bounds), CROP_MARGIN_PX, still.image.width, still.image.height);
  if (animalId === 'cat') {
    if (still.image.width !== sing.image.width || still.image.height !== sing.image.height) throw new Error('Cat poses differ in size');
    sing.image.rgba = composeCatSing(still.image, sing.image, crop);
  }
  const resize = { width: LONG_SIDE_PX, height: LONG_SIDE_PX, fit: 'inside' as const };

  for (const [pose, keyed] of [['', still], ['-sing', sing]] as const) {
    await writeImage(
      fromRgba(keyed.image).extract(crop).resize(resize).webp({ quality: WEBP_QUALITY }),
      resolve('public/assets/animals', `${animalId}${pose}.webp`),
    );
  }
  await writeImage(
    fromRgba(still.image).extract(still.bounds).png(),
    kokiPath('animali', 'ritagli', `${ANIMAL_SOURCE_NAMES[animalId]}.png`),
  );
  crops[animalId] = {
    crop: { width: crop.width, height: crop.height },
    still: { ...still.bounds, left: still.bounds.left - crop.left, top: still.bounds.top - crop.top },
  };
}

await writeFile(resolve('src/scene/animal-crops.json'), `${JSON.stringify(crops, null, 2)}\n`);
