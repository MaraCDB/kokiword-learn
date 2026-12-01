import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ANIMAL_IDS, ANIMAL_SOURCE_NAMES, type AnimalId } from '../../src/content/animals';
import type { Box } from '../../src/scene/box';
import { alphaBounds, estimateBackground, expandBox, keyMagenta, unionBox } from './keying';
import { fromRgba, kokiPath, readRgba, writeImage } from './sharp-io';

const CROP_MARGIN_PX = 8;
const LONG_SIDE_PX = 512;
const WEBP_QUALITY = 85;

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

const crops = {} as Record<AnimalId, AnimalCrop>;

for (const animalId of ANIMAL_IDS) {
  const files = sourceFiles(animalId);
  const still = await readKeyed(files.still);
  const sing = await readKeyed(files.sing);
  const crop = expandBox(unionBox(still.bounds, sing.bounds), CROP_MARGIN_PX, still.image.width, still.image.height);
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
